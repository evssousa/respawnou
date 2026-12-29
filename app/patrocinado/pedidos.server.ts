// Núcleo dos pedidos de matéria patrocinada: criar, carregar, salvar o envio do cliente e as decisões do dono.
// Toda mudança de estado usa "WHERE status IN (...)" e confere as linhas afetadas (evita corrida entre o aviso do
// Mercado Pago, a varredura e o painel). Plano: docs/patrocinado.md (PT3).
import { randomBytes } from "node:crypto";
import { absoluteUrl } from "~/lib/site";
import { apagarImagem, apagarPasta } from "./arquivos.server";
import { checar } from "./checagem";
import { extrasValidos } from "./extras";
import { MOTIVOS_AJUSTE, MOTIVOS_RECUSA, PRAZO_LINK_DIAS, PRAZO_PAGAMENTO_DIAS, ROTA_PEDIDO, SECAO_DESTINO, SECAO_VITRINE } from "./config";
import { exec, iso, json, query } from "./db";
import { cancelarOrder, consultarOrder, criarPreferencia, mpConfigurado } from "./mercadopago.server";
import { precoCentavos, somarExtras } from "./precos";
import { carregarPrecos } from "./precos.server";
import { apagarRascunho, montarRascunho } from "./rascunho.server";
import { novoPrazo } from "./referencia";
import type { Duracao, Evento, ExtraPedido, FichaJogo, ImagemPedido, ItemChecagem, LeadPedido, LinkPedido, Origem, Pacote, Pedido, Status } from "./tipos";

interface Linha {
  [k: string]: unknown;
}

const s = (v: unknown) => (v == null ? null : String(v));
const n = (v: unknown) => (v == null ? null : Number(v));

function paraPedido(r: Linha): Pedido {
  return {
    id: Number(r.id),
    token: String(r.token),
    origin: (r.origin as Origem) ?? "painel",
    status: r.status as Status,
    contactName: s(r.contact_name),
    contactEmail: String(r.contact_email),
    emailConfirmedAt: iso(s(r.email_confirmed_at)) ?? null,
    lead: json<LeadPedido | null>(r.lead, null),
    adminNote: s(r.admin_note),
    advertiser: s(r.advertiser),
    package: (r.package as Pacote) ?? null,
    duration: (r.duration as Duracao) ?? null,
    section: s(r.section),
    publishAt: iso(s(r.publish_at)) ?? null,
    title: s(r.title),
    bodyText: s(r.body_text),
    links: json<LinkPedido[]>(r.links, []),
    game: json<FichaJogo | null>(r.game, null),
    videoUrl: s(r.video_url),
    extras: json<ExtraPedido[]>(r.extras, []),
    images: json<ImagemPedido[]>(r.images, []),
    rightsOk: Boolean(Number(r.rights_ok)),
    termsAt: iso(s(r.terms_at)) ?? null,
    submissions: Number(r.submissions ?? 0),
    submittedAt: iso(s(r.submitted_at)) ?? null,
    checkResult: json<ItemChecagem[]>(r.check_result, []),
    decisionReasons: json<string[]>(r.decision_reasons, []),
    decisionNote: s(r.decision_note),
    decidedAt: iso(s(r.decided_at)) ?? null,
    priceCents: n(r.price_cents),
    mpPreferenceId: s(r.mp_preference_id),
    mpInitPoint: s(r.mp_init_point),
    mpPrefExpiresAt: iso(s(r.mp_pref_expires_at)) ?? null,
    mpPaymentId: s(r.mp_payment_id),
    mpStatus: s(r.mp_status),
    paidCents: n(r.paid_cents),
    feeCents: n(r.fee_cents),
    paidAt: iso(s(r.paid_at)) ?? null,
    postId: n(r.post_id),
    liveUntil: iso(s(r.live_until)) ?? null,
    linkExpiresAt: iso(s(r.link_expires_at))!,
    closedAt: iso(s(r.closed_at)) ?? null,
    createdAt: iso(s(r.created_at))!,
    updatedAt: iso(s(r.updated_at))!,
  };
}

/** Data JS → "AAAA-MM-DD HH:MM:SS" (UTC, formato do banco). */
export const sqlData = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

export const linkDoPedido = (token: string) => absoluteUrl(`${ROTA_PEDIDO}/${token}`);

export async function evento(orderId: number | null, kind: string, detail?: Record<string, unknown>) {
  await exec("INSERT INTO sponsored_events (order_id, kind, detail) VALUES (?, ?, ?)", [orderId, kind, detail ? JSON.stringify(detail) : null]).catch((e) =>
    console.error("[patrocinado] evento:", e),
  );
}

export async function eventosDo(id: number): Promise<Evento[]> {
  const rows = await query<Linha>("SELECT id, kind, detail, created_at FROM sponsored_events WHERE order_id = ? ORDER BY id DESC LIMIT 200", [id]);
  return rows.map((r) => ({ id: Number(r.id), kind: String(r.kind), detail: json<Record<string, unknown> | null>(r.detail, null), createdAt: iso(s(r.created_at))! }));
}

export async function pedidoPorId(id: number): Promise<Pedido | null> {
  const [r] = await query<Linha>("SELECT * FROM sponsored_orders WHERE id = ?", [id]);
  return r ? paraPedido(r) : null;
}

export async function pedidoPorToken(token: string): Promise<Pedido | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [r] = await query<Linha>("SELECT * FROM sponsored_orders WHERE token = ?", [token]);
  if (!r) return null;
  const p = paraPedido(r);
  // Fechado há mais de 90 dias: o link deixa de existir.
  if (p.closedAt && Date.now() - Date.parse(p.closedAt) > 90 * 86400_000) return null;
  return p;
}

/** Pedido feito pelo site cujo link ainda não foi aberto: some das listas do painel (cancela sozinho em 48 h). */
export const SITE_NAO_ABERTO = "(origin = 'site' AND email_confirmed_at IS NULL AND status = 'aguardando_envio')";

export async function listarPedidos(statuses: Status[], limite = 50): Promise<Pedido[]> {
  if (!statuses.length) return [];
  const rows = await query<Linha>(`SELECT * FROM sponsored_orders WHERE status IN (${statuses.map(() => "?").join(",")}) AND NOT ${SITE_NAO_ABERTO} ORDER BY updated_at DESC LIMIT ?`, [
    ...statuses,
    limite,
  ]);
  return rows.map(paraPedido);
}

export async function contagens(): Promise<Record<Status, number>> {
  const rows = await query<{ status: Status; n: number }>(`SELECT status, COUNT(*) AS n FROM sponsored_orders WHERE NOT ${SITE_NAO_ABERTO} GROUP BY status`);
  const out = {} as Record<Status, number>;
  for (const r of rows) out[r.status] = Number(r.n);
  return out;
}

/** Pedidos pelo site com o link ainda não aberto (aparecem só no contador). */
export async function contarSiteNaoAbertos(): Promise<number> {
  const [r] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM sponsored_orders WHERE ${SITE_NAO_ABERTO}`);
  return Number(r?.n ?? 0);
}

/** Pedidos do site já abertos pelo cliente e ainda sem envio (aviso na home do painel). */
export async function contarSiteAbertos(): Promise<number> {
  const [r] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM sponsored_orders WHERE origin = 'site' AND email_confirmed_at IS NOT NULL AND status = 'aguardando_envio'");
  return Number(r?.n ?? 0);
}

/** Recebido no mês corrente (horário de Brasília): bruto e líquido, em centavos. */
export async function recebidoNoMes(): Promise<{ bruto: number; liquido: number }> {
  const [r] = await query<{ bruto: number | null; tarifa: number | null }>(
    `SELECT SUM(paid_cents) AS bruto, 0 AS tarifa FROM sponsored_payments
      WHERE status = 'pago' AND DATE_FORMAT(CONVERT_TZ(paid_at, '+00:00', '-03:00'), '%Y-%m') = DATE_FORMAT(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '-03:00'), '%Y-%m')`,
  );
  const bruto = Number(r?.bruto ?? 0);
  return { bruto, liquido: bruto - Number(r?.tarifa ?? 0) };
}

export async function criarPedido(dados: { contactEmail: string; contactName?: string; adminNote?: string; origin?: Origem; ipHash?: string; lead?: LeadPedido }) {
  const token = randomBytes(32).toString("base64url");
  const origin = dados.origin ?? "painel";
  const { insertId } = await exec(
    `INSERT INTO sponsored_orders (token, origin, contact_email, ip_hash, lead, contact_name, admin_note, link_expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP() + INTERVAL ${PRAZO_LINK_DIAS} DAY)`,
    [token, origin, dados.contactEmail, dados.ipHash ?? null, dados.lead ? JSON.stringify(dados.lead) : null, dados.contactName || null, dados.adminNote || null],
  );
  await evento(insertId, "criado", origin === "site" ? { origem: "site" } : undefined);
  return { id: insertId, url: linkDoPedido(token) };
}

export interface Envio {
  advertiser: string;
  contactEmail: string;
  pacote: Pacote;
  duracao: Duracao;
  secao: string;
  publishAt: Date | null;
  titulo: string;
  texto: string;
  links: LinkPedido[];
  /** Vitrine: ficha do jogo. */
  game: FichaJogo | null;
  videoUrl: string | null;
  extras: ExtraPedido[];
  /** Imagens já guardadas, na ordem final (a 1ª vira a capa). */
  imagens: ImagemPedido[];
  rightsOk: boolean;
}

/** Grava o envio do cliente (só em aguardando_envio/ajuste e com o link no prazo). */
export async function salvarEnvio(p: Pedido, e: Envio): Promise<boolean> {
  if (!["aguardando_envio", "ajuste"].includes(p.status) || Date.parse(p.linkExpiresAt) < Date.now()) return false;
  const check = checar({
    pacote: e.pacote,
    titulo: e.titulo,
    texto: e.texto,
    links: e.links,
    imagens: e.imagens.length,
    ficha: e.game,
    videoUrl: e.videoUrl,
    extras: e.extras,
    capaLargura: e.imagens[0]?.w ?? null,
  });
  // Vitrine só na editoria Vitrine, e a Vitrine nunca para os outros pacotes.
  const secao = e.pacote === "vitrine" ? SECAO_VITRINE : e.secao === SECAO_VITRINE ? SECAO_DESTINO : e.secao;
  const r = await exec(
    `UPDATE sponsored_orders SET advertiser = ?, contact_email = ?, package = ?, duration = ?, section = ?, publish_at = ?, title = ?, body_text = ?,
       links = ?, game = ?, video_url = ?, extras = ?, images = ?, rights_ok = ?, terms_at = UTC_TIMESTAMP(), submissions = submissions + 1, submitted_at = UTC_TIMESTAMP(),
       check_result = ?, status = 'em_analise'
     WHERE id = ? AND status IN ('aguardando_envio','ajuste') AND link_expires_at > UTC_TIMESTAMP()`,
    [
      e.advertiser,
      e.contactEmail,
      e.pacote,
      e.duracao,
      secao,
      e.publishAt ? sqlData(e.publishAt) : null,
      e.titulo,
      e.texto,
      JSON.stringify(e.links),
      e.pacote === "vitrine" && e.game ? JSON.stringify(e.game) : null,
      e.videoUrl || null,
      e.extras.length ? JSON.stringify(e.extras) : null,
      JSON.stringify(e.imagens),
      e.rightsOk ? 1 : 0,
      JSON.stringify(check),
      p.id,
    ],
  );
  if (!r.affected) return false;
  // Imagens que estavam no pedido e não foram mantidas: apaga.
  for (const img of p.images) if (!e.imagens.some((x) => x.file === img.file)) await apagarImagem(p.id, img.file);
  const atualizado = (await pedidoPorId(p.id))!;
  await montarRascunho(atualizado).catch((err) => evento(p.id, "erro", { onde: "rascunho", msg: String(err?.message ?? err) }));
  await evento(p.id, "enviado", { envio: atualizado.submissions, bloqueios: check.filter((c) => c.level === "bloqueio").length });
  return true;
}

/** Máximo de imagens guardadas no pedido enquanto o cliente monta a matéria (o pacote é conferido no envio). */
export const MAX_IMAGENS_GUARDADAS = 8;
const EDITAVEL = "status IN ('aguardando_envio','ajuste') AND link_expires_at > UTC_TIMESTAMP()";

/** Imagem enviada na hora pelo cliente: entra no fim da lista do pedido. */
export async function adicionarImagem(p: Pedido, img: ImagemPedido): Promise<string | null> {
  const atual = (await pedidoPorId(p.id))?.images ?? [];
  if (atual.length >= MAX_IMAGENS_GUARDADAS) return `Limite de ${MAX_IMAGENS_GUARDADAS} imagens: remova alguma antes de enviar outra.`;
  const r = await exec(`UPDATE sponsored_orders SET images = ? WHERE id = ? AND ${EDITAVEL}`, [JSON.stringify([...atual, img]), p.id]);
  return r.affected ? null : "Este pedido não aceita mais imagens.";
}

/** Remove uma imagem do pedido (e o arquivo). */
export async function removerImagem(p: Pedido, file: string): Promise<string | null> {
  const atual = (await pedidoPorId(p.id))?.images ?? [];
  if (!atual.some((i) => i.file === file)) return null;
  const r = await exec(`UPDATE sponsored_orders SET images = ? WHERE id = ? AND ${EDITAVEL}`, [JSON.stringify(atual.filter((i) => i.file !== file)), p.id]);
  if (!r.affected) return "Este pedido não aceita mais mudanças.";
  await apagarImagem(p.id, file);
  return null;
}

export type Acao = "aprovar" | "ajuste" | "recusar";

/** Decisão do dono. Devolve uma mensagem de erro (ou null quando deu certo). */
export async function decidir(
  id: number,
  acao: Acao,
  o: { motivos: string[]; nota: string; valorCentavos: number | null; /** Códigos dos extras mantidos ao aprovar; undefined = todos. */ extrasMantidos?: string[] },
): Promise<string | null> {
  const p = await pedidoPorId(id);
  if (!p) return "Pedido não encontrado.";
  const nota = o.nota.trim().slice(0, 1000) || null;

  if (acao === "aprovar") {
    if (p.status !== "em_analise") return "Só dá para aprovar um pedido em análise.";
    if (!p.package || !p.duration) return "O pedido não tem pacote.";
    const tabela = await carregarPrecos();
    const extras = extrasValidos(p.extras, p.package, tabela).filter((x) => !o.extrasMantidos || o.extrasMantidos.includes(x.codigo));
    const preco = o.valorCentavos ?? precoCentavos(p.package, p.duration, tabela, extras);
    const pref = await criarPreferencia({ ...p, extras, priceCents: preco });
    if ("erro" in pref) return pref.erro;
    const r = await exec(
      `UPDATE sponsored_orders SET status = 'aguardando_pagamento', price_cents = ?, extras = ?, mp_preference_id = ?, mp_init_point = ?, mp_pref_expires_at = ?,
         decision_reasons = NULL, decision_note = ?, decided_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'em_analise'`,
      [preco, extras.length ? JSON.stringify(extras) : null, pref.id, pref.initPoint, sqlData(pref.expira), nota, id],
    );
    if (!r.affected) return "O pedido mudou de situação enquanto você decidia. Recarregue a página.";
    await evento(id, "aprovado", { preco, combinado: o.valorCentavos != null, extras: extras.map((x) => `${x.codigo}/${x.opcao}`), extrasCentavos: somarExtras(extras, tabela) });
    return null;
  }

  const validos = (acao === "ajuste" ? MOTIVOS_AJUSTE : MOTIVOS_RECUSA).map((m) => m.code);
  const motivos = o.motivos.filter((m) => validos.includes(m));
  if (!motivos.length) return "Escolha pelo menos um motivo.";

  if (acao === "ajuste") {
    const r = await exec(
      `UPDATE sponsored_orders SET status = 'ajuste', decision_reasons = ?, decision_note = ?, decided_at = UTC_TIMESTAMP(),
         link_expires_at = UTC_TIMESTAMP() + INTERVAL ${PRAZO_LINK_DIAS} DAY WHERE id = ? AND status = 'em_analise'`,
      [JSON.stringify(motivos), nota, id],
    );
    if (!r.affected) return "Só dá para pedir ajuste de um pedido em análise.";
    await evento(id, "ajuste", { motivos });
    return null;
  }

  const r = await exec(
    `UPDATE sponsored_orders SET status = 'recusado', decision_reasons = ?, decision_note = ?, decided_at = UTC_TIMESTAMP(), closed_at = UTC_TIMESTAMP()
     WHERE id = ? AND status IN ('em_analise','ajuste')`,
    [JSON.stringify(motivos), nota, id],
  );
  if (!r.affected) return "Só dá para recusar um pedido em análise ou em ajuste.";
  await evento(id, "recusado", { motivos });
  await limpar(p);
  return null;
}

async function limpar(p: Pedido) {
  await apagarRascunho(p).catch(() => undefined);
  await apagarPasta(p.id).catch(() => undefined);
}

export async function cancelar(id: number): Promise<string | null> {
  const p = await pedidoPorId(id);
  if (!p) return "Pedido não encontrado.";
  const r = await exec(
    `UPDATE sponsored_orders SET status = 'cancelado', closed_at = UTC_TIMESTAMP()
     WHERE id = ? AND status IN ('aguardando_envio','em_analise','ajuste','aguardando_pagamento','expirado')`,
    [id],
  );
  if (!r.affected) return "Pedido pago ou já encerrado não pode ser cancelado (use \"Encerrar de vez\").";
  // A cobrança aberta no Mercado Pago também é cancelada (senão o cliente ainda conseguiria pagar).
  const mpCancelado = p.mpPreferenceId ? await cancelarOrder(p.mpPreferenceId) : null;
  await evento(id, "cancelado", { cobranca_cancelada: mpCancelado });
  await limpar(p);
  return null;
}

/** Aprovado esperando pagamento, ou que expirou nessa etapa. */
export const naEtapaDoPagamento = (p: Pedido) =>
  p.status === "aguardando_pagamento" || (p.status === "expirado" && Boolean(p.priceCents && p.decidedAt && !p.decisionReasons.length));

/**
 * Estende o prazo (ou reabre um pedido expirado). Envio e ajuste: muda só a validade do link. Pagamento: a cobrança do
 * Mercado Pago tem validade própria, então é refeita com o mesmo valor; com `porFora`, fica sem cobrança e o dono
 * confirma o pagamento no painel.
 */
export async function estender(id: number, dias: number, porFora: boolean): Promise<string | null> {
  if (!Number.isInteger(dias) || dias < 1 || dias > 60) return "Escolha quantos dias a mais.";
  const p = await pedidoPorId(id);
  if (!p || !["aguardando_envio", "ajuste", "aguardando_pagamento", "expirado"].includes(p.status)) return "Este pedido não tem prazo para estender.";
  const mudou = "O pedido mudou de situação enquanto você decidia. Recarregue a página.";

  if (!naEtapaDoPagamento(p)) {
    const status = p.status !== "expirado" ? p.status : p.submissions > 0 ? "ajuste" : "aguardando_envio";
    const ate = novoPrazo(p.linkExpiresAt, dias);
    const r = await exec("UPDATE sponsored_orders SET status = ?, link_expires_at = ?, closed_at = NULL WHERE id = ? AND status = ?", [status, sqlData(ate), id, p.status]);
    if (!r.affected) return mudou;
    await evento(id, "prazo", { dias, ate: ate.toISOString(), reaberto: p.status === "expirado" });
    return null;
  }

  // O cliente pode ter acabado de pagar a cobrança antiga: nesse caso não se cria outra.
  if (p.mpPreferenceId) {
    const antiga = await consultarOrder(p.mpPreferenceId);
    if (antiga.ok && ["processed", "processing"].includes(antiga.data.status)) return "Há um pagamento feito ou em andamento nesta cobrança. Use \"Conferir pagamento agora\".";
    if (!antiga.ok && mpConfigurado() && antiga.status !== 404) return `Não deu para conferir a cobrança atual, nada foi mudado. ${antiga.erro}`;
  }
  let ate = novoPrazo(p.mpPrefExpiresAt, dias);
  let nova: { id: string; initPoint: string } | null = null;
  if (!porFora) {
    const pref = await criarPreferencia(p, Math.ceil((ate.getTime() - Date.now()) / 86400_000));
    if ("erro" in pref) return pref.erro;
    nova = pref;
    ate = pref.expira;
  }
  const r = await exec(
    `UPDATE sponsored_orders SET status = 'aguardando_pagamento', mp_preference_id = ?, mp_init_point = ?, mp_pref_expires_at = ?, closed_at = NULL
     WHERE id = ? AND status = ? AND mp_payment_id IS NULL`,
    [nova?.id ?? null, nova?.initPoint ?? null, sqlData(ate), id, p.status],
  );
  if (!r.affected) {
    if (nova) await cancelarOrder(nova.id);
    return mudou;
  }
  // Só depois de gravar a nova: a antiga é cancelada para o cliente não pagar duas vezes.
  const antigaCancelada = p.mpPreferenceId ? await cancelarOrder(p.mpPreferenceId) : null;
  await evento(id, "prazo", { dias, ate: ate.toISOString(), porFora, reaberto: p.status === "expirado", antiga: p.mpPreferenceId, antiga_cancelada: antigaCancelada });
  return null;
}

export const PRAZO_PAGAMENTO_MS = PRAZO_PAGAMENTO_DIAS * 86400_000;
