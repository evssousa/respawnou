// Prorrogação de matéria patrocinada pelo próprio link do cliente (docs/patrocinado.md, PT19) e registro de todo
// pagamento em sponsored_payments (base da tela Receita). Vale nos últimos 30 dias antes de vencer e até 30 dias depois
// de vencer (matéria que saiu do ar por vencimento volta ao ar com o mesmo endereço).
import { DURACOES } from "./config";
import { exec, iso, json, query } from "./db";
import { cancelarOrder, criarCobrancaProrrogacao } from "./mercadopago.server";
import { evento, sqlData } from "./pedidos.server";
import type { TabelaPrecos } from "./precos";
import type { Duracao, ExtraPedido, Pedido } from "./tipos";

export const JANELA_DIAS = 30;

export interface PagamentoLinha {
  id: number;
  orderId: number;
  kind: "inicial" | "prorrogacao" | "extra";
  opcao: Duracao | null;
  /** Extras comprados (kind = extra). */
  itens: ExtraPedido[];
  priceCents: number;
  mpOrderId: string | null;
  checkoutUrl: string | null;
  expiresAt: string | null;
  status: "pendente" | "pago" | "cancelado";
  paidCents: number | null;
  paidAt: string | null;
  createdAt: string;
}

type Linha = Record<string, unknown>;
const paraPagamento = (r: Linha): PagamentoLinha => ({
  id: Number(r.id),
  orderId: Number(r.order_id),
  kind: r.kind as PagamentoLinha["kind"],
  opcao: (r.opcao as Duracao) ?? null,
  itens: json<ExtraPedido[]>(r.itens, []),
  priceCents: Number(r.price_cents),
  mpOrderId: (r.mp_order_id as string) ?? null,
  checkoutUrl: (r.checkout_url as string) ?? null,
  expiresAt: iso(r.expires_at as string) ?? null,
  status: r.status as PagamentoLinha["status"],
  paidCents: r.paid_cents == null ? null : Number(r.paid_cents),
  paidAt: iso(r.paid_at as string) ?? null,
  createdAt: iso(r.created_at as string)!,
});

export async function pagamentosDoPedido(id: number): Promise<PagamentoLinha[]> {
  return (await query<Linha>("SELECT * FROM sponsored_payments WHERE order_id = ? ORDER BY id DESC", [id])).map(paraPagamento);
}

/** Registra a cobrança inicial paga (chamado por marcarPago). */
export async function registrarInicial(p: Pedido, mpOrderId: string, valor: number): Promise<number | null> {
  const r = await exec(
    `INSERT IGNORE INTO sponsored_payments (order_id, kind, price_cents, mp_order_id, status, paid_cents, paid_at)
     VALUES (?, 'inicial', ?, ?, 'pago', ?, UTC_TIMESTAMP())`,
    [p.id, p.priceCents ?? valor, mpOrderId, valor],
  ).catch((e) => {
    console.error("[patrocinado] registrar pagamento:", e);
    return null;
  });
  if (r?.insertId) return r.insertId;
  // INSERT IGNORE não devolve o id quando já existia: procura.
  const [x] = await query<{ id: number }>("SELECT id FROM sponsored_payments WHERE order_id = ? AND kind = 'inicial' ORDER BY id LIMIT 1", [p.id]);
  return x ? Number(x.id) : null;
}

/** Tipo do pagamento avulso (prorrogação ou extras) pelo id, para o aviso do Mercado Pago saber o que aplicar. */
export async function tipoDoPagamento(pagamentoId: number, pedidoId: number): Promise<"prorrogacao" | "extra" | null> {
  const [r] = await query<{ kind: string }>("SELECT kind FROM sponsored_payments WHERE id = ? AND order_id = ?", [pagamentoId, pedidoId]);
  return r?.kind === "prorrogacao" || r?.kind === "extra" ? r.kind : null;
}

/** A matéria pode ser prorrogada agora? (no ar perto de vencer, ou vencida há pouco). */
export async function podeProrrogar(p: Pedido): Promise<boolean> {
  if (!p.postId || !p.liveUntil) return false; // permanente ou sem matéria
  const ate = Date.parse(p.liveUntil);
  const janela = JANELA_DIAS * 86400_000;
  if (p.status === "no_ar") return ate - Date.now() <= janela;
  if (p.status !== "encerrado" || Date.now() - ate > janela) return false;
  // Só volta ao ar o que saiu por vencimento (não por estorno nem retirada manual).
  const [ult] = await query<{ kind: string }>(
    "SELECT kind FROM sponsored_events WHERE order_id = ? AND kind IN ('vencido','estorno','manual') ORDER BY id DESC LIMIT 1",
    [p.id],
  );
  return ult?.kind === "vencido";
}

/** Cria a cobrança de prorrogação e devolve o endereço do checkout (ou erro). */
export async function iniciarProrrogacao(p: Pedido, opcao: Duracao, tabela: TabelaPrecos): Promise<{ url: string } | { erro: string }> {
  if (!(await podeProrrogar(p))) return { erro: "Esta matéria não pode ser prorrogada agora." };
  // Cobrança aberta da mesma opção ainda válida: reaproveita.
  const abertas = (await pagamentosDoPedido(p.id)).filter((x) => x.kind === "prorrogacao" && x.status === "pendente");
  const mesma = abertas.find((x) => x.opcao === opcao && x.checkoutUrl && x.expiresAt && Date.parse(x.expiresAt) > Date.now() + 3600_000);
  if (mesma) return { url: mesma.checkoutUrl! };
  for (const x of abertas) {
    if (x.mpOrderId) await cancelarOrder(x.mpOrderId);
    await exec("UPDATE sponsored_payments SET status = 'cancelado' WHERE id = ? AND status = 'pendente'", [x.id]);
  }
  const preco = tabela.prorrogacao[opcao];
  const { insertId } = await exec("INSERT INTO sponsored_payments (order_id, kind, opcao, price_cents) VALUES (?, 'prorrogacao', ?, ?)", [p.id, opcao, preco]);
  const c = await criarCobrancaProrrogacao(p, insertId, opcao, preco);
  if ("erro" in c) {
    await exec("UPDATE sponsored_payments SET status = 'cancelado' WHERE id = ?", [insertId]);
    return { erro: c.erro };
  }
  await exec("UPDATE sponsored_payments SET mp_order_id = ?, checkout_url = ?, expires_at = ? WHERE id = ?", [c.id, c.initPoint, sqlData(c.expira), insertId]);
  await evento(p.id, "prorrogacao_criada", { opcao, preco });
  return { url: c.initPoint };
}

/** Pagamento de prorrogação aprovado: soma o tempo e põe a matéria de volta no ar se tinha vencido. Idempotente. */
export async function aplicarProrrogacao(p: Pedido, pagamentoId: number, mpOrderId: string, valor: number): Promise<string> {
  const [pg] = await query<Linha>("SELECT * FROM sponsored_payments WHERE id = ? AND order_id = ?", [pagamentoId, p.id]);
  if (!pg) return "prorrogação não encontrada";
  const pag = paraPagamento(pg);
  if (valor < pag.priceCents - 1) {
    await evento(p.id, "erro", { onde: "prorrogação", msg: `valor diferente (pago ${valor}, esperado ${pag.priceCents})` });
    return "valor diferente";
  }
  const claim = await exec(
    "UPDATE sponsored_payments SET status = 'pago', paid_cents = ?, paid_at = UTC_TIMESTAMP(), mp_order_id = ? WHERE id = ? AND status IN ('pendente','cancelado')",
    [valor, mpOrderId, pagamentoId],
  );
  if (!claim.affected) return "já processado";

  const meses = pag.opcao ? DURACOES[pag.opcao].meses : 6;
  const base = new Date(Math.max(Date.now(), p.liveUntil ? Date.parse(p.liveUntil) : 0));
  const ate = meses == null ? null : sqlData(new Date(base.getTime()));
  await exec(
    `UPDATE posts SET sponsored_until = ${ate ? `DATE_ADD(?, INTERVAL ${Number(meses)} MONTH)` : "NULL"},
       status = IF(status = 'archived' AND (SELECT o.status FROM sponsored_orders o WHERE o.id = ?) IN ('pago','no_ar'), 'archived', 'published')
     WHERE id = ? AND sponsor_order_id = ?`,
    [...(ate ? [ate] : []), p.id, p.postId, p.id],
  );
  await exec(
    `UPDATE sponsored_orders o JOIN posts ps ON ps.id = o.post_id
        SET o.status = 'no_ar', o.live_until = ps.sponsored_until, o.reminded_at = NULL, o.closed_at = NULL WHERE o.id = ?`,
    [p.id],
  );
  await evento(p.id, "prorrogado", { opcao: pag.opcao, valor });
  return "prorrogado";
}

/** Varredura: confere prorrogações em aberto (aviso perdido) e encerra as cobranças vencidas. */
export async function pendentesParaConferir(): Promise<{ id: number; mpOrderId: string; vencida: boolean }[]> {
  const rows = await query<{ id: number; mp_order_id: string; vencida: number }>(
    `SELECT id, mp_order_id, (expires_at < UTC_TIMESTAMP()) AS vencida FROM sponsored_payments
      WHERE status = 'pendente' AND mp_order_id IS NOT NULL AND created_at < UTC_TIMESTAMP() - INTERVAL 10 MINUTE ORDER BY id LIMIT 10`,
  );
  return rows.map((r) => ({ id: Number(r.id), mpOrderId: r.mp_order_id, vencida: Boolean(Number(r.vencida)) }));
}

export const cancelarPendente = (id: number) => exec("UPDATE sponsored_payments SET status = 'cancelado' WHERE id = ? AND status = 'pendente'", [id]);

/** Pedidos no ar que vencem em até 15 dias e ainda não receberam o aviso. */
export async function paraAvisarVencimento(): Promise<number[]> {
  const rows = await query<{ id: number }>(
    `SELECT id FROM sponsored_orders WHERE status = 'no_ar' AND live_until IS NOT NULL AND reminded_at IS NULL
        AND live_until > UTC_TIMESTAMP() AND live_until <= UTC_TIMESTAMP() + INTERVAL 15 DAY LIMIT 20`,
  );
  return rows.map((r) => Number(r.id));
}

export const marcarAvisado = (id: number) => exec("UPDATE sponsored_orders SET reminded_at = UTC_TIMESTAMP() WHERE id = ? AND reminded_at IS NULL", [id]);

/** Receita: pagamentos recebidos (mais novos primeiro). */
export async function pagamentosRecebidos(limite = 500) {
  return (
    await query<Linha & { title: string | null; advertiser: string | null }>(
      `SELECT sp.*, o.title, o.advertiser FROM sponsored_payments sp JOIN sponsored_orders o ON o.id = sp.order_id
        WHERE sp.status = 'pago' ORDER BY sp.paid_at DESC LIMIT ?`,
      [limite],
    )
  ).map((r) => ({ ...paraPagamento(r), titulo: (r.title as string) ?? null, anunciante: (r.advertiser as string) ?? null }));
}
