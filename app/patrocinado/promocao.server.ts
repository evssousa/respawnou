// Promoção de ano novo: quem recebe, aplicar a tabela e enviar. Tudo recusa antes de PROMO_INICIO (promocao.ts).
import { mailConfigured } from "~/lib/mail.server";
import { enviarAoCliente, primeiroNome } from "./avisos.server";
import { exec, query } from "./db";
import { html, type Email } from "./email-modelo";
import { estender, evento, linkDoPedido, naEtapaDoPagamento, pedidoPorId, SITE_NAO_ABERTO, sqlData } from "./pedidos.server";
import { precoCentavos, quandoBR } from "./precos";
import { carregarPrecos, salvarPrecos } from "./precos.server";
import { emailPromocao, emailPromocaoAprovado, promoAplicada, PROMO_DIAS, PROMO_FIM_CARTAO, PROMO_INICIO, promoLiberada, TABELA_PROMO } from "./promocao";
import type { Pedido } from "./tipos";

const TIPO = "promo_ano_novo";
const CEDO = "A promoção só pode começar em 02/01/2027.";
let enviando = false;

type Situacao = "pendente" | "enviado" | "falhou";
interface Destinatario {
  id: number;
  nome: string;
  email: string;
  aberto: boolean;
  situacao: Situacao;
}

async function envios(): Promise<Map<number, Situacao>> {
  const rows = await query<{ order_id: number; ok: number }>(
    `SELECT order_id, MAX(JSON_VALUE(detail, '$.enviado') IN ('1', 'true')) AS ok FROM sponsored_events
      WHERE kind = 'email' AND JSON_VALUE(detail, '$.tipo') = ? GROUP BY order_id`,
    [TIPO],
  );
  return new Map(rows.map((r) => [Number(r.order_id), Number(r.ok) ? "enviado" : "falhou"]));
}

/** Pedidos criados antes da promoção que nunca enviaram a matéria: um por endereço (o mais recente). */
async function destinatarios(): Promise<Destinatario[]> {
  const [rows, feitos] = await Promise.all([
    query<{ id: number; contact_name: string | null; contact_email: string; status: string }>(
      `SELECT id, contact_name, contact_email, status FROM sponsored_orders
        WHERE status IN ('expirado','aguardando_envio') AND submissions = 0 AND created_at < ? AND NOT ${SITE_NAO_ABERTO} ORDER BY id DESC`,
      [sqlData(new Date(PROMO_INICIO))],
    ),
    envios(),
  ]);
  const vistos = new Map<string, Destinatario>();
  for (const r of rows) {
    const chave = r.contact_email.trim().toLowerCase();
    const situacao = feitos.get(Number(r.id)) ?? "pendente";
    const antes = vistos.get(chave);
    if (antes) {
      if (situacao === "enviado") antes.situacao = "enviado"; // o mesmo endereço já recebeu por outro pedido
      continue;
    }
    vistos.set(chave, { id: Number(r.id), nome: r.contact_name ?? "", email: r.contact_email, aberto: r.status === "aguardando_envio", situacao });
  }
  return [...vistos.values()].reverse();
}

const precoPromo = (p: Pedido) => precoCentavos(p.package!, p.duration!, { ...TABELA_PROMO, extrasAtivos: {} as never }, p.extras);

/** Aprovados pelo preço antigo e ainda não pagos. */
async function aprovados() {
  const [rows, feitos] = await Promise.all([
    query<{ id: number }>(
      `SELECT id FROM sponsored_orders WHERE status IN ('expirado','aguardando_pagamento') AND price_cents IS NOT NULL AND paid_at IS NULL AND created_at < ? ORDER BY id`,
      [sqlData(new Date(PROMO_INICIO))],
    ),
    envios(),
  ]);
  const out: { pedido: Pedido; de: number; por: number; situacao: Situacao }[] = [];
  for (const r of rows) {
    const p = await pedidoPorId(Number(r.id));
    if (!p || !naEtapaDoPagamento(p) || !p.package || !p.duration || !p.priceCents) continue;
    const por = precoPromo(p);
    const situacao = feitos.get(p.id) ?? "pendente";
    if (por < p.priceCents || situacao !== "pendente") out.push({ pedido: p, de: p.priceCents, por, situacao });
  }
  return out;
}

const montarAprovado = (p: Pedido, de: number, por: number, ate: string, porFora: boolean): Email =>
  emailPromocaoAprovado({ id: p.id, nome: primeiroNome(p), titulo: p.title, link: linkDoPedido(p.token), ate, de, por, porFora });

/** Dados do cartão no painel (null = fora de época). */
export async function painelPromocao() {
  if (Date.now() >= PROMO_FIM_CARTAO) return null;
  const [tabela, lista, comPreco] = await Promise.all([carregarPrecos(), destinatarios(), aprovados()]);
  const ate = quandoBR(new Date(Math.max(Date.now(), PROMO_INICIO) + PROMO_DIAS * 86400_000).toISOString(), true);
  const previa = emailPromocao({ nome: "[nome]", link: "https://respawnou.com.br/pedido-patrocinado/exemplo", ate, reaberto: true });
  return {
    liberada: promoLiberada(),
    aplicada: promoAplicada(tabela),
    enviando,
    tabela: TABELA_PROMO,
    lista,
    previa: { assunto: previa.assunto, html: html(previa) },
    aprovados: comPreco.map(({ pedido: p, de, por, situacao }) => {
      const e = montarAprovado(p, de, por, ate, true);
      return { id: p.id, nome: p.contactName ?? "", de, por, situacao, assunto: e.assunto, html: html(e) };
    }),
  };
}

export async function aplicarTabelaPromo(): Promise<string | null> {
  if (!promoLiberada()) return CEDO;
  const atual = await carregarPrecos();
  await salvarPrecos({ ...TABELA_PROMO, extrasAtivos: atual.extrasAtivos });
  return null;
}

async function pronta(): Promise<string | null> {
  if (!promoLiberada()) return CEDO;
  if (!promoAplicada(await carregarPrecos())) return "Aplique a tabela da promoção antes de enviar: o e-mail cita os preços novos.";
  if (!mailConfigured()) return "O envio de e-mail não está configurado.";
  if (enviando) return "Já há um envio em andamento. Recarregue a página em um minuto.";
  return null;
}

/** Começa o envio em segundo plano (um e-mail por pessoa, com pausa). Devolve o erro ou quantos vão sair. */
export async function enviarPromocao(ids: number[]): Promise<string | number> {
  const erro = await pronta();
  if (erro) return erro;
  const alvo = (await destinatarios()).filter((d) => d.situacao !== "enviado" && ids.includes(d.id));
  if (!alvo.length) return "Ninguém para receber: todos os escolhidos já receberam.";
  if (enviando) return "Já há um envio em andamento. Recarregue a página em um minuto.";
  enviando = true;
  void (async () => {
    try {
      for (const d of alvo) {
        await enviarUm(d.id).catch((e) => console.error("[patrocinado] promoção:", d.id, e));
        await new Promise((r) => setTimeout(r, 2000));
      }
    } finally {
      enviando = false;
    }
  })();
  return alvo.length;
}

async function enviarUm(id: number) {
  const p = await pedidoPorId(id);
  if (!p || p.submissions > 0) return;
  const ate = new Date(Math.max(Date.parse(p.linkExpiresAt), Date.now() + PROMO_DIAS * 86400_000));
  // Confere a situação de novo: a pessoa pode ter enviado a matéria neste meio-tempo.
  const r = await exec(
    "UPDATE sponsored_orders SET status = 'aguardando_envio', link_expires_at = ?, closed_at = NULL WHERE id = ? AND status IN ('expirado','aguardando_envio') AND submissions = 0",
    [sqlData(ate), id],
  );
  if (!r.affected) return;
  const reaberto = p.status === "expirado";
  await evento(id, "prazo", { dias: PROMO_DIAS, ate: ate.toISOString(), reaberto, promocao: true });
  await enviarAoCliente(p, emailPromocao({ nome: primeiroNome(p), link: linkDoPedido(p.token), ate: quandoBR(ate.toISOString(), true), reaberto }), TIPO);
}

/** Pedido já aprovado: baixa o preço, reabre com prazo novo e avisa. */
export async function promocaoNoAprovado(id: number, porFora: boolean): Promise<string | null> {
  const erro = await pronta();
  if (erro) return erro;
  const item = (await aprovados()).find((a) => a.pedido.id === id);
  if (!item) return "Este pedido não está esperando pagamento pelo preço antigo.";
  if (item.situacao === "enviado") return "Este cliente já recebeu a promoção.";
  // Na segunda tentativa (e-mail falhou) o preço já é o novo: o valor original está no evento.
  const [ant] = await query<{ de: string | null }>(
    "SELECT JSON_VALUE(detail, '$.de') AS de FROM sponsored_events WHERE order_id = ? AND kind = 'preco' ORDER BY id DESC LIMIT 1",
    [id],
  );
  const { por } = item;
  const de = item.de > por ? item.de : Number(ant?.de) || item.de;
  if (item.de !== por) {
    const r = await exec("UPDATE sponsored_orders SET price_cents = ? WHERE id = ? AND status = ? AND mp_payment_id IS NULL", [por, id, item.pedido.status]);
    if (!r.affected) return "O pedido mudou de situação. Recarregue a página.";
    const falha = await estender(id, PROMO_DIAS, porFora);
    if (falha) {
      await exec("UPDATE sponsored_orders SET price_cents = ? WHERE id = ? AND mp_payment_id IS NULL", [item.de, id]);
      return falha;
    }
    await evento(id, "preco", { de, por, promocao: true });
  }
  const p = (await pedidoPorId(id))!;
  const ok = await enviarAoCliente(p, montarAprovado(p, de, por, quandoBR(p.mpPrefExpiresAt, true), !p.mpInitPoint), TIPO);
  return ok ? null : "O preço e o prazo já mudaram, mas o e-mail não saiu. Tente de novo.";
}
