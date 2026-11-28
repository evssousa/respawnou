// E-mails automáticos do patrocinado (docs/patrocinado.md, PT16/PT17): um por mudança de situação, para o cliente,
// e um aviso para a caixa do site quando chega um envio novo. Nunca lança; sem SMTP configurado só registra no
// histórico e o botão "Copiar" do painel continua valendo.
import { mailConfigured, sendMail } from "~/lib/mail.server";
import { absoluteUrl } from "~/lib/site";
import { DURACOES, PACOTES, SITE_NOME } from "./config";
import { query } from "./db";
import { evento, linkDoPedido, pedidoPorId } from "./pedidos.server";
import { diaBR, formatarReais, quandoBR } from "./precos";
import { textoDaSituacao } from "./textos";
import type { Pedido, Status } from "./tipos";

const ASSUNTO: Partial<Record<Status, (p: Pedido) => string>> = {
  aguardando_envio: () => `Seu link para publicar no ${SITE_NOME}`,
  em_analise: (p) => `Recebemos sua matéria (pedido #${p.id})`,
  ajuste: (p) => `Precisamos de um ajuste na sua matéria (pedido #${p.id})`,
  aguardando_pagamento: (p) => `Matéria aprovada: pagamento liberado (pedido #${p.id})`,
  pago: (p) => `Pagamento confirmado (pedido #${p.id})`,
  no_ar: (p) => `Sua matéria está no ar (pedido #${p.id})`,
  recusado: (p) => `Sobre o seu pedido de publicidade #${p.id}`,
  encerrado: (p) => `Sua publicação no ${SITE_NOME} terminou (pedido #${p.id})`,
  expirado: (p) => `O link do seu pedido expirou (pedido #${p.id})`,
};

async function urlDaMateria(p: Pedido) {
  if (!p.postId) return null;
  const [post] = await query<{ section: string; slug: string }>("SELECT section, slug FROM posts WHERE id = ?", [p.postId]);
  return post ? absoluteUrl(`/${post.section}/${post.slug}`) : null;
}

function recibo(p: Pedido) {
  if (p.paidCents == null) return "";
  return [
    "",
    "— Recibo —",
    `Pedido: #${p.id}`,
    `Valor pago: ${formatarReais(p.paidCents)}`,
    `Data do pagamento: ${quandoBR(p.paidAt, true)}`,
    p.package ? `Pacote: ${PACOTES[p.package].nome}` : "",
    p.duration ? `Tempo no ar: ${DURACOES[p.duration].nome}${p.liveUntil ? ` (até ${diaBR(p.liveUntil)})` : ""}` : "",
    "Recibo simples, sem valor fiscal.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** E-mail da situação atual para o cliente. */
export async function avisarCliente(id: number): Promise<void> {
  try {
    const p = await pedidoPorId(id);
    const assunto = p && ASSUNTO[p.status]?.(p);
    if (!p || !assunto) return;
    if (!mailConfigured()) {
      await evento(id, "email", { status: p.status, enviado: false, motivo: "SMTP não configurado" });
      return;
    }
    const corpo = [
      textoDaSituacao(p, linkDoPedido(p.token), await urlDaMateria(p)),
      ["pago", "no_ar"].includes(p.status) ? recibo(p) : "",
      "",
      `Acompanhe o pedido por este link: ${linkDoPedido(p.token)}`,
      "Responda este e-mail se precisar de ajuda.",
      `— ${SITE_NOME}`,
    ]
      .filter((x) => x !== undefined)
      .join("\n");
    const ok = await sendMail({ to: p.contactEmail, subject: assunto, text: corpo });
    await evento(id, "email", { status: p.status, enviado: ok });
  } catch (e) {
    console.error("[patrocinado] e-mail:", e);
  }
}

/** Aviso para a caixa do site: envio novo esperando análise. */
export async function avisarDono(id: number): Promise<void> {
  try {
    const p = await pedidoPorId(id);
    if (!p || !mailConfigured()) return;
    const bloqueios = p.checkResult.filter((c) => c.level !== "ok").map((c) => `- ${c.msg}`);
    await sendMail({
      subject: `[Patrocinado] Pedido #${p.id} para analisar: ${p.title ?? ""}`,
      replyTo: p.contactEmail,
      text: [
        `${p.advertiser ?? p.contactEmail} enviou ${p.submissions > 1 ? `o ajuste (envio ${p.submissions})` : "uma matéria"} para análise.`,
        p.package && p.duration ? `${PACOTES[p.package].nome} · ${DURACOES[p.duration].nome}` : "",
        bloqueios.length ? `Checagem:\n${bloqueios.join("\n")}` : "Checagem: dentro do pacote.",
        "",
        `Analisar: ${absoluteUrl(`/admin/patrocinado/${p.id}`)}`,
      ].join("\n"),
    });
  } catch (e) {
    console.error("[patrocinado] e-mail do dono:", e);
  }
}
