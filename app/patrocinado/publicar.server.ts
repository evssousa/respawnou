// Pagamento confirmado → publica (na hora ou agendada); vencimento/estorno → tira do ar; varredura periódica
// (roda junto do "coletar"). O vencimento NÃO depende daqui: a condição PUBLISHED do site já esconde a matéria
// vencida; a varredura só arquiva e fecha o pedido (docs/patrocinado.md, PT9 e PT10).
import { apagarPasta, publicarImagem, urlAdmin } from "./arquivos.server";
import { DURACOES } from "./config";
import { exec, query } from "./db";
import { consultarPagamento, idDaReferencia, mpConfigurado, pagamentosDoPedido, type Pagamento } from "./mercadopago.server";
import { evento, pedidoPorId, sqlData } from "./pedidos.server";
import type { Pedido } from "./tipos";

const centavos = (v: number | undefined) => Math.round(Number(v ?? 0) * 100);

/** Aviso, volta do checkout, botão do painel e varredura passam por aqui. Idempotente. */
export async function processarPagamento(paymentId: string): Promise<string> {
  if (!/^\d{1,30}$/.test(paymentId)) return "id inválido";
  if (!mpConfigurado()) return "Mercado Pago não configurado";
  const r = await consultarPagamento(paymentId);
  if (!r.ok) {
    await evento(null, "erro", { onde: "consulta", paymentId, msg: r.erro });
    // 4xx (pagamento inexistente, ex.: o "Simular" do painel do Mercado Pago): responde 200 para não repetir o aviso.
    if (/respondeu 4\d\d/.test(r.erro)) return "pagamento não encontrado";
    throw new Error(r.erro);
  }
  return aplicarPagamento(r.data);
}

async function aplicarPagamento(pg: Pagamento): Promise<string> {
  const id = idDaReferencia(pg.external_reference);
  if (id == null) return "não é deste site"; // outro site da mesma conta: ignora
  const p = await pedidoPorId(id);
  if (!p) {
    await evento(null, "erro", { onde: "pagamento", msg: "pedido não encontrado", ref: pg.external_reference, paymentId: String(pg.id) });
    return "pedido não encontrado";
  }
  const valor = centavos(pg.transaction_amount);
  await evento(id, "mp_aviso", { paymentId: String(pg.id), status: pg.status, detalhe: pg.status_detail, valor });
  await exec("UPDATE sponsored_orders SET mp_status = ? WHERE id = ?", [pg.status, id]);

  if (pg.status === "approved") {
    if (pg.currency_id && pg.currency_id !== "BRL") return erro(id, "moeda diferente de BRL");
    if (!p.priceCents || valor < p.priceCents - 1) return erro(id, `valor diferente (pago ${valor}, esperado ${p.priceCents})`);
    return marcarPago(p, pg);
  }
  if ((pg.status === "refunded" || pg.status === "charged_back") && ["pago", "no_ar"].includes(p.status) && p.mpPaymentId === String(pg.id)) {
    await retirar(id, "estorno");
    return "retirado (estorno)";
  }
  return `registrado (${pg.status})`;
}

async function erro(id: number, msg: string) {
  await evento(id, "erro", { onde: "pagamento", msg });
  return msg;
}

/** Publica a matéria paga. Só age se o pedido estiver esperando pagamento (ou expirou, mas o cliente pagou no limite). */
export async function marcarPago(p: Pedido, pg: Pagamento): Promise<string> {
  const fee = (pg.fee_details ?? []).reduce((s, f) => s + centavos(f.amount), 0);
  const claim = await exec(
    `UPDATE sponsored_orders SET status = 'pago', mp_payment_id = ?, paid_cents = ?, fee_cents = ?, paid_at = UTC_TIMESTAMP(), closed_at = NULL
     WHERE id = ? AND status IN ('aguardando_pagamento','expirado') AND mp_payment_id IS NULL`,
    [String(pg.id), centavos(pg.transaction_amount), fee || null, p.id],
  ).catch((e) => {
    if (String(e?.code) === "ER_DUP_ENTRY") return { affected: 0, insertId: 0 };
    throw e;
  });
  if (!claim.affected) return "já processado";
  await evento(p.id, "pago", { paymentId: String(pg.id), valor: centavos(pg.transaction_amount), tarifa: fee });

  if (!p.postId) {
    await evento(p.id, "erro", { onde: "publicar", msg: "pedido pago sem rascunho: publicar à mão" });
    return "pago, sem rascunho";
  }

  // Imagens: do armazenamento privado para o /media público, trocando os endereços no corpo e na capa.
  const [post] = await query<{ slug: string; body: unknown; image_url: string | null }>("SELECT slug, CAST(body AS CHAR) AS body, image_url FROM posts WHERE id = ?", [p.postId]);
  let body = String(post?.body ?? "[]");
  let capa = post?.image_url ?? null;
  for (const img of p.images) {
    const pub = await publicarImagem(p.id, img.file, post?.slug ?? `pedido-${p.id}`);
    if (!pub) continue;
    const antigo = urlAdmin(p.id, img.file);
    body = body.split(antigo).join(pub.src);
    if (capa === antigo) capa = pub.src;
  }

  const momento = new Date(Math.max(Date.now(), p.publishAt ? Date.parse(p.publishAt) : 0));
  const meses = p.duration ? DURACOES[p.duration].meses : 6;
  const ate = meses == null ? null : `DATE_ADD(?, INTERVAL ${Number(meses)} MONTH)`;
  await exec(
    `UPDATE posts SET status = 'published', published_at = ?, sponsored_until = ${ate ?? "NULL"}, body = ?, image_url = ?, featured = 0, updated_at = NULL
     WHERE id = ? AND sponsor_order_id = ?`,
    [sqlData(momento), ...(ate ? [sqlData(momento)] : []), body, capa, p.postId, p.id],
  );
  const agora = momento.getTime() <= Date.now() + 1000;
  await exec(
    `UPDATE sponsored_orders o JOIN posts ps ON ps.id = o.post_id SET o.status = ?, o.live_until = ps.sponsored_until WHERE o.id = ?`,
    [agora ? "no_ar" : "pago", p.id],
  );
  await evento(p.id, agora ? "publicado" : "agendado", { em: momento.toISOString() });
  return agora ? "publicado" : "agendado";
}

/** Tira do ar: post arquivado, pedido encerrado. */
export async function retirar(id: number, motivo: "vencido" | "estorno" | "manual") {
  const p = await pedidoPorId(id);
  if (!p) return;
  if (p.postId) await exec("UPDATE posts SET status = 'archived' WHERE id = ? AND sponsor_order_id = ?", [p.postId, id]);
  await exec("UPDATE sponsored_orders SET status = 'encerrado', closed_at = UTC_TIMESTAMP() WHERE id = ? AND status IN ('pago','no_ar')", [id]);
  await evento(id, motivo);
}

/** Procura pagamento aprovado do pedido direto na API (botão do painel e varredura). */
export async function conciliar(id: number): Promise<string> {
  if (!mpConfigurado()) return "Mercado Pago não configurado.";
  const lista = await pagamentosDoPedido(id);
  const aprovado = lista.find((x) => x.status === "approved");
  if (aprovado) return aplicarPagamento(aprovado);
  return lista.length ? `nenhum aprovado (${lista.map((x) => x.status).join(", ")})` : "nenhum pagamento encontrado";
}

let rodando = false;

/** Varredura: prazos, conciliação, agendadas que entraram no ar, vencidas e limpeza. */
export async function varrer() {
  if (rodando) return;
  rodando = true;
  try {
    // 1. Link de envio vencido.
    const r1 = await exec(
      "UPDATE sponsored_orders SET status = 'expirado', closed_at = UTC_TIMESTAMP() WHERE status IN ('aguardando_envio','ajuste') AND link_expires_at < UTC_TIMESTAMP()",
    );
    if (r1.affected) console.log(`[patrocinado] ${r1.affected} link(s) expirado(s)`);

    // 2 e 3. Esperando pagamento: confere na API (aviso perdido) e expira a cobrança vencida.
    const esperando = await query<{ id: number; vencida: number }>(
      `SELECT id, (mp_pref_expires_at < UTC_TIMESTAMP()) AS vencida FROM sponsored_orders
        WHERE status = 'aguardando_pagamento' AND decided_at < UTC_TIMESTAMP() - INTERVAL 10 MINUTE ORDER BY vencida DESC, updated_at LIMIT 10`,
    );
    for (const o of esperando) {
      const res = await conciliar(o.id).catch((e) => String(e?.message ?? e));
      if (Number(o.vencida) && !/publicado|agendado|já processado/.test(res)) {
        const r = await exec("UPDATE sponsored_orders SET status = 'expirado', closed_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'aguardando_pagamento'", [o.id]);
        if (r.affected) await evento(o.id, "expirado", { onde: "pagamento" });
      }
    }

    // 4. Agendadas que chegaram na hora.
    const agendadas = await query<{ id: number }>(
      "SELECT o.id FROM sponsored_orders o JOIN posts p ON p.id = o.post_id WHERE o.status = 'pago' AND p.status = 'published' AND p.published_at <= UTC_TIMESTAMP()",
    );
    for (const o of agendadas) {
      const r = await exec("UPDATE sponsored_orders SET status = 'no_ar' WHERE id = ? AND status = 'pago'", [o.id]);
      if (r.affected) await evento(o.id, "publicado", { onde: "agendada" });
    }

    // 5. Vencidas (a página já saiu do ar pela condição SQL; aqui arquiva e fecha).
    const vencidas = await query<{ id: number }>("SELECT id FROM sponsored_orders WHERE status IN ('no_ar','pago') AND live_until IS NOT NULL AND live_until < UTC_TIMESTAMP()");
    for (const o of vencidas) await retirar(o.id, "vencido");

    // 6. Limpeza: imagens privadas de pedidos fechados há mais de 90 dias.
    const velhos = await query<{ id: number }>(
      "SELECT id FROM sponsored_orders WHERE closed_at IS NOT NULL AND closed_at < UTC_TIMESTAMP() - INTERVAL 90 DAY AND status IN ('encerrado','recusado','expirado','cancelado') LIMIT 50",
    );
    for (const o of velhos) await apagarPasta(o.id).catch(() => undefined);
  } finally {
    rodando = false;
  }
}
