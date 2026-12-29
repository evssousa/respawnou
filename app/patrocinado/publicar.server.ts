// Pagamento confirmado → publica (na hora ou agendada); vencimento/estorno → tira do ar; varredura periódica
// (roda junto do "coletar"). O vencimento NÃO depende daqui: a condição PUBLISHED do site já esconde a matéria
// vencida; a varredura só arquiva e fecha o pedido (docs/patrocinado.md, PT9 e PT10).
import { apagarPasta, publicarImagem, urlAdmin } from "./arquivos.server";
import { AUTO, DURACOES } from "./config";
import { formatarReais } from "./precos";
import { exec, query } from "./db";
import { cancelarOrder, consultarOrder, mpConfigurado, type Order } from "./mercadopago.server";
import { lerReferencia, referenciaFora } from "./referencia";
import { aplicarExtras, cancelarExtrasDoPedido, reservarExtras } from "./extras.server";
import { aplicarProrrogacao, cancelarPendente, marcarAvisado, paraAvisarVencimento, pendentesParaConferir, registrarInicial, tipoDoPagamento } from "./prorrogacao.server";
import { sendMail } from "~/lib/mail.server";
import { absoluteUrl } from "~/lib/site";
import { avisarCliente, avisarExtras, avisarProrrogacao, avisarVencimento } from "./avisos.server";
import { evento, naEtapaDoPagamento, pedidoPorId, sqlData } from "./pedidos.server";
import type { Pedido } from "./tipos";

const centavos = (v: string | number | undefined) => Math.round(Number(v ?? 0) * 100);

/** Aviso, volta do checkout, botão do painel e varredura passam por aqui (id da order, "ORD..."). Idempotente. */
export async function processarOrder(orderId: string): Promise<string> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(orderId)) return "id inválido";
  if (!mpConfigurado()) return "Mercado Pago não configurado";
  const r = await consultarOrder(orderId);
  if (!r.ok) {
    await evento(null, "erro", { onde: "consulta", orderId, msg: r.erro });
    // 4xx (order inexistente, ex.: o "Simular" do painel do Mercado Pago): responde 200 para não repetir o aviso.
    if (r.status >= 400 && r.status < 500) return "order não encontrada";
    throw new Error(r.erro);
  }
  return aplicarOrder(r.data);
}

/** Paga = status "processed" (accredited ou partially_refunded) e valor pago cobrindo o pedido. */
const paga = (o: Order) => o.status === "processed" && ["accredited", "partially_refunded"].includes(o.status_detail ?? "accredited");

async function aplicarOrder(o: Order): Promise<string> {
  const ref = lerReferencia(o.external_reference);
  if (ref == null) return "não é deste site"; // outro site da mesma conta: ignora
  const id = ref.pedido;
  const p = await pedidoPorId(id);
  if (!p) {
    await evento(null, "erro", { onde: "pagamento", msg: "pedido não encontrado", ref: o.external_reference, orderId: o.id });
    return "pedido não encontrado";
  }
  const valor = centavos(o.total_paid_amount ?? o.total_amount);
  const metodo = o.transactions?.payments?.[0]?.payment_method?.type ?? o.transactions?.payments?.[0]?.payment_method?.id;
  await evento(id, "mp_aviso", { orderId: o.id, status: o.status, detalhe: o.status_detail, valor, metodo });
  if (ref.pagamento != null) {
    // Prorrogação ou extras: só o pagamento aprovado importa (estorno fica no histórico para o dono resolver).
    const tipo = (await tipoDoPagamento(ref.pagamento, id)) ?? "prorrogacao";
    if (!paga(o)) return `${tipo}: ${o.status}/${o.status_detail ?? ""}`;
    if (o.currency && o.currency !== "BRL") return erro(id, "moeda diferente de BRL");
    if (tipo === "extra") {
      const r = await aplicarExtras(p, ref.pagamento, o.id, valor);
      if (r === "extras") await avisarExtras(id);
      return r;
    }
    const r = await aplicarProrrogacao(p, ref.pagamento, o.id, valor);
    if (r === "prorrogado") await avisarProrrogacao(id);
    return r;
  }
  await exec("UPDATE sponsored_orders SET mp_status = ? WHERE id = ?", [`${o.status}/${o.status_detail ?? ""}`.slice(0, 30), id]);

  const estorno = o.status === "refunded" || (o.transactions?.chargebacks?.length ?? 0) > 0;
  if (estorno) {
    if (["pago", "no_ar"].includes(p.status) && p.mpPaymentId === o.id) {
      await retirar(id, "estorno");
      return "retirado (estorno)";
    }
    return `registrado (${o.status})`;
  }
  if (paga(o)) {
    if (o.currency && o.currency !== "BRL") return erro(id, "moeda diferente de BRL");
    if (!p.priceCents || valor < p.priceCents - 1) return erro(id, `valor diferente (pago ${valor}, esperado ${p.priceCents})`);
    if (["cancelado", "recusado", "encerrado"].includes(p.status) && p.mpPaymentId !== o.id) {
      // Pagou algo que não vai ao ar: o dono precisa estornar pelo app do Mercado Pago.
      await erro(id, `pagamento recebido com o pedido ${p.status}: estornar pelo app do Mercado Pago (order ${o.id})`);
      await sendMail({
        subject: `[Patrocinado] ESTORNAR: pagamento no pedido #${id} (${p.status})`,
        text: `Chegou um pagamento de ${formatarReais(valor)} no pedido #${id}, que está ${p.status}. A matéria não será publicada.
Estorne pelo app do Mercado Pago (order ${o.id}).

${absoluteUrl(`/admin/patrocinado/${id}`)}`,
      });
      return "pago em pedido fechado: estornar";
    }
    return marcarPago(p, o, valor);
  }
  return `registrado (${o.status}/${o.status_detail ?? ""})`;
}

async function erro(id: number, msg: string) {
  await evento(id, "erro", { onde: "pagamento", msg });
  return msg;
}

/** Publica a matéria paga. Só age se o pedido estiver esperando pagamento (ou expirou, mas o cliente pagou no limite). */
export async function marcarPago(p: Pedido, o: Pick<Order, "id">, valor: number): Promise<string> {
  // A API de Orders não traz a tarifa por pagamento: fee_cents fica vazio (a tela Receita da etapa 2 resolve).
  const claim = await exec(
    `UPDATE sponsored_orders SET status = 'pago', mp_payment_id = ?, paid_cents = ?, paid_at = UTC_TIMESTAMP(), closed_at = NULL
     WHERE id = ? AND status IN ('aguardando_pagamento','expirado') AND mp_payment_id IS NULL`,
    [o.id, valor, p.id],
  ).catch((e) => {
    if (String(e?.code) === "ER_DUP_ENTRY") return { affected: 0, insertId: 0 };
    throw e;
  });
  if (!claim.affected) return "já processado";
  await evento(p.id, "pago", { orderId: o.id, valor });
  const pagamentoId = await registrarInicial(p, o.id, valor);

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
  // Extras escolhidos no envio: reservados na agenda a partir da entrada no ar (erro aqui não derruba a publicação).
  if (p.extras.length) await reservarExtras(p, pagamentoId, p.extras, momento).catch((e) => evento(p.id, "erro", { onde: "extras", msg: String(e?.message ?? e) }));
  const agora = momento.getTime() <= Date.now() + 1000;
  await exec(
    `UPDATE sponsored_orders o JOIN posts ps ON ps.id = o.post_id SET o.status = ?, o.live_until = ps.sponsored_until WHERE o.id = ?`,
    [agora ? "no_ar" : "pago", p.id],
  );
  await evento(p.id, agora ? "publicado" : "agendado", { em: momento.toISOString() });
  await avisarCliente(p.id);
  return agora ? "publicado" : "agendado";
}

/** Pagamento recebido fora do Mercado Pago, confirmado pelo dono: publica como qualquer pedido pago. */
export async function confirmarPorFora(id: number, valor: number | null): Promise<string | null> {
  if (!valor) return "Informe o valor recebido em reais (por exemplo, 75,50).";
  const p = await pedidoPorId(id);
  if (!p || !naEtapaDoPagamento(p)) return "Só dá para confirmar o pagamento de um pedido aprovado que ainda não foi pago.";
  if (p.mpPreferenceId) return 'Este pedido ainda tem cobrança no Mercado Pago. Antes, estenda o prazo com "Pagamento por fora" marcado.';
  const r = await marcarPago(p, { id: referenciaFora(id) }, valor);
  return r === "publicado" || r === "agendado" ? null : `Pagamento registrado, mas confira a matéria: ${r}.`;
}

/** Tira do ar: post arquivado, pedido encerrado. */
export async function retirar(id: number, motivo: "vencido" | "estorno" | "manual") {
  const p = await pedidoPorId(id);
  if (!p) return;
  if (p.postId) await exec("UPDATE posts SET status = 'archived' WHERE id = ? AND sponsor_order_id = ?", [p.postId, id]);
  await exec("UPDATE sponsored_orders SET status = 'encerrado', closed_at = UTC_TIMESTAMP() WHERE id = ? AND status IN ('pago','no_ar')", [id]);
  await cancelarExtrasDoPedido(id, p).catch((e) => console.error("[patrocinado] cancelar extras:", e));
  await evento(id, motivo);
  if (motivo !== "manual") await avisarCliente(id);
}

/**
 * Esconde a matéria, ou a devolve, sem mexer no pedido (volta atrás, ao contrário de `retirar`). "Despublicada" é o
 * post arquivado com o pedido ainda pago ou no ar. O prazo contratado continua correndo.
 */
export async function despublicar(id: number, esconder: boolean): Promise<string | null> {
  const p = await pedidoPorId(id);
  if (!p?.postId || !["pago", "no_ar"].includes(p.status)) return "Só dá para despublicar ou republicar um pedido pago ou no ar.";
  const r = await exec("UPDATE posts SET status = ? WHERE id = ? AND sponsor_order_id = ? AND status = ?", [
    esconder ? "archived" : "published",
    p.postId,
    id,
    esconder ? "published" : "archived",
  ]);
  if (!r.affected) return esconder ? "A matéria já está fora do ar." : "A matéria já está publicada.";
  await evento(id, esconder ? "despublicado" : "republicado");
  return null;
}

/**
 * Antecipa o fim da publicação para agora (teste do vencimento ou fim combinado). Não arquiva nada à mão: a matéria
 * some na hora pela condição de "publicada" e a varredura fecha o pedido e avisa o cliente, como num vencimento normal.
 */
export async function anteciparFim(id: number): Promise<string | null> {
  const p = await pedidoPorId(id);
  if (!p || !p.postId || !["pago", "no_ar"].includes(p.status)) return "Só dá para antecipar o fim de um pedido pago ou no ar.";
  await exec("UPDATE posts SET sponsored_until = UTC_TIMESTAMP() - INTERVAL 1 SECOND WHERE id = ? AND sponsor_order_id = ?", [p.postId, id]);
  await exec("UPDATE sponsored_orders SET live_until = UTC_TIMESTAMP() - INTERVAL 1 SECOND WHERE id = ?", [id]);
  await evento(id, "fim_antecipado");
  return null;
}

/** Confere a order do pedido direto na API (volta do checkout, botão do painel e varredura: cobre aviso perdido). */
export async function conciliar(id: number): Promise<string> {
  if (!mpConfigurado()) return "Mercado Pago não configurado.";
  const p = await pedidoPorId(id);
  if (!p?.mpPreferenceId) return "pedido sem order no Mercado Pago";
  return processarOrder(p.mpPreferenceId);
}

/** Volta do checkout de uma prorrogação ou de extras: confere as cobranças avulsas em aberto do pedido. */
export async function conciliarPagamentosAvulsos(id: number): Promise<void> {
  if (!mpConfigurado()) return;
  const rows = await query<{ mp_order_id: string }>(
    "SELECT mp_order_id FROM sponsored_payments WHERE order_id = ? AND kind IN ('prorrogacao','extra') AND status = 'pendente' AND mp_order_id IS NOT NULL",
    [id],
  );
  for (const r of rows) await processarOrder(r.mp_order_id).catch((e) => console.error("[patrocinado] pagamento avulso:", e));
}

/** Nome antigo, mantido para quem ainda importa. */
export const conciliarProrrogacoes = conciliarPagamentosAvulsos;

let rodando = false;

/** Varredura: prazos, conciliação, agendadas que entraram no ar, vencidas e limpeza. */
export async function varrer() {
  if (rodando) return;
  rodando = true;
  try {
    // 0. Pedido feito pelo site cujo link não foi aberto em 48 h: cancela em silêncio (sem e-mail).
    const naoAbertos = await query<{ id: number }>(
      `SELECT id FROM sponsored_orders WHERE origin = 'site' AND email_confirmed_at IS NULL AND status = 'aguardando_envio'
          AND created_at < UTC_TIMESTAMP() - INTERVAL ${Number(AUTO.horasParaAbrir)} HOUR LIMIT 100`,
    );
    for (const o of naoAbertos) {
      const r = await exec(
        "UPDATE sponsored_orders SET status = 'cancelado', closed_at = UTC_TIMESTAMP() WHERE id = ? AND origin = 'site' AND email_confirmed_at IS NULL AND status = 'aguardando_envio'",
        [o.id],
      );
      if (r.affected) await evento(o.id, "nao_aberto");
    }

    // 1. Link de envio vencido.
    const vencidosLink = await query<{ id: number }>(
      "SELECT id FROM sponsored_orders WHERE status IN ('aguardando_envio','ajuste') AND link_expires_at < UTC_TIMESTAMP() LIMIT 50",
    );
    for (const o of vencidosLink) {
      const r = await exec("UPDATE sponsored_orders SET status = 'expirado', closed_at = UTC_TIMESTAMP() WHERE id = ? AND status IN ('aguardando_envio','ajuste')", [o.id]);
      if (r.affected) {
        await evento(o.id, "expirado", { onde: "link" });
        await avisarCliente(o.id);
      }
    }

    // 2 e 3. Esperando pagamento: confere na API (aviso perdido) e expira a cobrança vencida.
    const esperando = await query<{ id: number; vencida: number }>(
      `SELECT id, (mp_pref_expires_at < UTC_TIMESTAMP()) AS vencida FROM sponsored_orders
        WHERE status = 'aguardando_pagamento' AND decided_at < UTC_TIMESTAMP() - INTERVAL 10 MINUTE ORDER BY vencida DESC, updated_at LIMIT 10`,
    );
    for (const o of esperando) {
      const res = await conciliar(o.id).catch((e) => String(e?.message ?? e));
      if (Number(o.vencida) && !/publicado|agendado|já processado/.test(res)) {
        const r = await exec("UPDATE sponsored_orders SET status = 'expirado', closed_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'aguardando_pagamento'", [o.id]);
        if (r.affected) {
          await evento(o.id, "expirado", { onde: "pagamento" });
          await avisarCliente(o.id);
        }
      }
    }

    // 3b. Prorrogações em aberto: confere na API e encerra as cobranças vencidas.
    for (const x of await pendentesParaConferir()) {
      const res = await processarOrder(x.mpOrderId).catch((e) => String(e?.message ?? e));
      if (x.vencida && res !== "prorrogado") {
        await cancelarOrder(x.mpOrderId);
        await cancelarPendente(x.id);
      }
    }

    // 3c. Vence em até 15 dias: e-mail oferecendo prorrogar (uma vez por período).
    for (const id of await paraAvisarVencimento()) {
      const r = await marcarAvisado(id);
      if (r.affected) await avisarVencimento(id);
    }

    // 4. Agendadas que chegaram na hora.
    const agendadas = await query<{ id: number }>(
      "SELECT o.id FROM sponsored_orders o JOIN posts p ON p.id = o.post_id WHERE o.status = 'pago' AND p.status = 'published' AND p.published_at <= UTC_TIMESTAMP()",
    );
    for (const o of agendadas) {
      const r = await exec("UPDATE sponsored_orders SET status = 'no_ar' WHERE id = ? AND status = 'pago'", [o.id]);
      if (r.affected) {
        await evento(o.id, "publicado", { onde: "agendada" });
        await avisarCliente(o.id);
      }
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
