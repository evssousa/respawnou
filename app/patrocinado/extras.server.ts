// Extras pagos com agenda (destaque principal e Log da home, card na lateral, botão de ação). Núcleo, igual nos 4 sites.
// Reserva só no pagamento (pedido aprovado e não pago não segura vaga). O app roda num processo só: um "cadeado" em
// memória por tipo de extra basta para duas reservas não pegarem a mesma vaga (se um dia houver mais de uma instância,
// trocar por transação). Plano: docs/patrocinado-v2.md (P2-9, P2-10).
import { EXTRAS } from "./config";
import { exec, iso, json, query } from "./db";
import { descreverExtras, extrasValidos, horasDaOpcao, ORDEM_EXTRAS, proximaVaga, type Reserva } from "./extras";
import { cancelarOrder, criarCobrancaExtras } from "./mercadopago.server";
import { evento, sqlData } from "./pedidos.server";
import { carregarPrecos } from "./precos.server";
import { somarExtras, type TabelaPrecos } from "./precos";
import type { ExtraCodigo, ExtraPedido, Pedido } from "./tipos";

const DIA = 86400_000;
type Linha = Record<string, unknown>;

export interface Boost {
  id: number;
  orderId: number;
  paymentId: number | null;
  kind: ExtraCodigo;
  opcao: string;
  priceCents: number;
  startsAt: string; // ISO
  endsAt: string | null;
  status: "agendado" | "cancelado";
  data: { url?: string; label?: string } | null;
  createdAt: string;
}

const paraBoost = (r: Linha): Boost => ({
  id: Number(r.id),
  orderId: Number(r.order_id),
  paymentId: r.payment_id == null ? null : Number(r.payment_id),
  kind: r.kind as ExtraCodigo,
  opcao: String(r.opcao),
  priceCents: Number(r.price_cents),
  startsAt: iso(r.starts_at as string)!,
  endsAt: iso(r.ends_at as string | null) ?? null,
  status: r.status as Boost["status"],
  data: json<Boost["data"]>(r.data, null),
  createdAt: iso(r.created_at as string)!,
});

// ---------------------------------------------------------------- cadeado

const filas = new Map<string, Promise<unknown>>();

/** Roda `fn` depois de tudo o que já está na fila do mesmo tipo de extra (um de cada vez). */
export function comCadeado<T>(kind: string, fn: () => Promise<T>): Promise<T> {
  const antes = filas.get(kind) ?? Promise.resolve();
  const atual = antes.then(fn, fn);
  filas.set(
    kind,
    atual.catch(() => undefined),
  );
  return atual;
}

// ---------------------------------------------------------------- consultas

async function reservasDe(kind: ExtraCodigo, desde: number, ignorarId?: number): Promise<Reserva[]> {
  const rows = await query<Linha>(
    `SELECT id, starts_at, ends_at FROM sponsored_boosts WHERE kind = ? AND status = 'agendado' AND ends_at IS NOT NULL AND ends_at > ?`,
    [kind, sqlData(new Date(desde - EXTRAS[kind].intervaloHoras * 3600_000))],
  );
  return rows
    .filter((r) => Number(r.id) !== ignorarId)
    .map((r) => ({ inicio: Date.parse(iso(r.starts_at as string)!), fim: Date.parse(iso(r.ends_at as string)!) }));
}

const duracaoMs = (kind: ExtraCodigo, opcao: string) => (horasDaOpcao(kind, opcao) ?? 0) * 3600_000;
const cfgVaga = (kind: ExtraCodigo) => ({ capacidade: EXTRAS[kind].capacidade, intervaloMs: EXTRAS[kind].intervaloHoras * 3600_000 });

/** Início estimado da opção mais curta de cada extra com período, a partir de `desde` (loader do link e painel). */
export async function proximasVagas(desde = new Date()): Promise<Partial<Record<ExtraCodigo, string | null>>> {
  const out: Partial<Record<ExtraCodigo, string | null>> = {};
  for (const kind of ORDEM_EXTRAS) {
    if (EXTRAS[kind].capacidade == null) {
      out[kind] = null;
      continue;
    }
    const opcao = Object.keys(EXTRAS[kind].opcoes)[0];
    const reservas = await reservasDe(kind, desde.getTime()).catch(() => [] as Reserva[]);
    out[kind] = new Date(proximaVaga(reservas, cfgVaga(kind), desde.getTime(), duracaoMs(kind, opcao))).toISOString();
  }
  return out;
}

export async function boostsDoPedido(orderId: number): Promise<Boost[]> {
  return (await query<Linha>("SELECT * FROM sponsored_boosts WHERE order_id = ? ORDER BY starts_at, id", [orderId])).map(paraBoost);
}

export async function boostPorId(id: number): Promise<Boost | null> {
  const [r] = await query<Linha>("SELECT * FROM sponsored_boosts WHERE id = ?", [id]);
  return r ? paraBoost(r) : null;
}

export interface LinhaAgenda extends Boost {
  anunciante: string | null;
  titulo: string | null;
}

/** Agenda do painel: extras ativos ou agendados que começam nas próximas 2 semanas. */
export async function agendaDosExtras(dias = 14): Promise<LinhaAgenda[]> {
  const rows = await query<Linha>(
    `SELECT b.*, o.advertiser, o.title FROM sponsored_boosts b JOIN sponsored_orders o ON o.id = b.order_id
      WHERE b.status = 'agendado' AND b.ends_at IS NOT NULL AND b.ends_at > UTC_TIMESTAMP() AND b.starts_at < UTC_TIMESTAMP() + INTERVAL ${Number(dias)} DAY
      ORDER BY b.starts_at, b.id`,
  );
  return rows.map((r) => ({ ...paraBoost(r), anunciante: (r.advertiser as string) ?? null, titulo: (r.title as string) ?? null }));
}

// ---------------------------------------------------------------- reservar

/** Grava o botão de ação em posts.sponsor_meta (lido e regravado inteiro: portátil entre MySQL e MariaDB). */
async function gravarBotao(p: Pedido, botao: { url: string; label: string } | null) {
  if (!p.postId) return;
  const [r] = await query<{ meta: unknown }>("SELECT sponsor_meta AS meta FROM posts WHERE id = ? AND sponsor_order_id = ?", [p.postId, p.id]);
  const meta = json<Record<string, unknown>>(r?.meta, {});
  if (botao) meta.botao = botao;
  else delete meta.botao;
  await exec("UPDATE posts SET sponsor_meta = ? WHERE id = ? AND sponsor_order_id = ?", [Object.keys(meta).length ? JSON.stringify(meta) : null, p.postId, p.id]);
}

/**
 * Reserva cada extra pago na próxima vaga livre, a partir de `inicio` (entrada no ar ou hora do pagamento). O Log do
 * mesmo pedido espera o fim do destaque principal. Devolve os horários para o aviso ao cliente.
 */
export async function reservarExtras(
  p: Pedido,
  pagamentoId: number | null,
  extras: ExtraPedido[],
  inicio: Date,
  tabela?: TabelaPrecos,
): Promise<{ kind: ExtraCodigo; opcao: string; inicio: string; fim: string | null }[]> {
  const t = tabela ?? (await carregarPrecos());
  const feitos: { kind: ExtraCodigo; opcao: string; inicio: string; fim: string | null }[] = [];
  let fimDoPrincipal = 0;
  for (const kind of ORDEM_EXTRAS) {
    const e = extras.find((x) => x.codigo === kind);
    if (!e) continue;
    const preco = t.extras[kind]?.[e.opcao] ?? EXTRAS[kind].opcoes[e.opcao]?.centavos ?? 0;

    if (kind === "botao") {
      await comCadeado(kind, async () => {
        const [ja] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM sponsored_boosts WHERE order_id = ? AND kind = 'botao' AND status = 'agendado'", [p.id]);
        if (Number(ja?.n ?? 0) > 0) return;
        const dados = { url: e.url ?? "", label: e.label ?? "" };
        await exec("INSERT INTO sponsored_boosts (order_id, payment_id, kind, opcao, price_cents, starts_at, ends_at, data) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)", [
          p.id,
          pagamentoId,
          kind,
          e.opcao,
          preco,
          sqlData(inicio),
          JSON.stringify(dados),
        ]);
        await gravarBotao(p, dados);
        feitos.push({ kind, opcao: e.opcao, inicio: inicio.toISOString(), fim: null });
      });
      continue;
    }

    await comCadeado(kind, async () => {
      const dur = duracaoMs(kind, e.opcao);
      if (!dur) return;
      // Nunca dois do mesmo tipo ao mesmo tempo no mesmo pedido: começa depois do que ele já tem.
      const proprios = (await boostsDoPedido(p.id)).filter((b) => b.kind === kind && b.status === "agendado" && b.endsAt);
      let desde = Math.max(inicio.getTime(), ...proprios.map((b) => Date.parse(b.endsAt!)));
      if (kind === "home_log") desde = Math.max(desde, fimDoPrincipal);
      const reservas = await reservasDe(kind, desde);
      const ini = proximaVaga(reservas, cfgVaga(kind), desde, dur);
      const fim = ini + dur;
      await exec("INSERT INTO sponsored_boosts (order_id, payment_id, kind, opcao, price_cents, starts_at, ends_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
        p.id,
        pagamentoId,
        kind,
        e.opcao,
        preco,
        sqlData(new Date(ini)),
        sqlData(new Date(fim)),
      ]);
      if (kind === "home_principal") fimDoPrincipal = fim;
      feitos.push({ kind, opcao: e.opcao, inicio: new Date(ini).toISOString(), fim: new Date(fim).toISOString() });
    });
  }
  if (feitos.length) await evento(p.id, "extras_reservados", { extras: feitos });
  return feitos;
}

// ---------------------------------------------------------------- compra depois

/** Faltam mais de 3 dias para vencer (ou é permanente)? Só então vale a pena comprar período. */
export const aceitaExtras = (p: Pedido) =>
  ["pago", "no_ar"].includes(p.status) && !!p.postId && (!p.liveUntil || Date.parse(p.liveUntil) - Date.now() > 3 * DIA);

/** Cria a cobrança dos extras e devolve o endereço do checkout (ou o erro). */
export async function iniciarExtras(p: Pedido, itens: ExtraPedido[], tabela: TabelaPrecos): Promise<{ url: string } | { erro: string }> {
  if (!aceitaExtras(p)) return { erro: "Esta matéria não aceita extras agora." };
  const ja = (await boostsDoPedido(p.id)).some((b) => b.kind === "botao" && b.status === "agendado");
  const validos = extrasValidos(itens, p.package, tabela).filter((x) => !(x.codigo === "botao" && ja));
  if (!validos.length) return { erro: "Escolha pelo menos um extra." };
  const total = somarExtras(validos, tabela);
  const chave = JSON.stringify(validos);

  const abertas = (await query<Linha>("SELECT * FROM sponsored_payments WHERE order_id = ? AND kind = 'extra' AND status = 'pendente'", [p.id])).map((r) => ({
    id: Number(r.id),
    mpOrderId: (r.mp_order_id as string) ?? null,
    checkoutUrl: (r.checkout_url as string) ?? null,
    expiresAt: iso(r.expires_at as string | null) ?? null,
    itens: JSON.stringify(json<ExtraPedido[]>(r.itens, [])),
  }));
  const igual = abertas.find((x) => x.itens === chave && x.checkoutUrl && x.expiresAt && Date.parse(x.expiresAt) > Date.now() + 3600_000);
  if (igual) return { url: igual.checkoutUrl! };
  for (const x of abertas) {
    if (x.mpOrderId) await cancelarOrder(x.mpOrderId);
    await exec("UPDATE sponsored_payments SET status = 'cancelado' WHERE id = ? AND status = 'pendente'", [x.id]);
  }

  const { insertId } = await exec("INSERT INTO sponsored_payments (order_id, kind, itens, price_cents) VALUES (?, 'extra', ?, ?)", [p.id, chave, total]);
  const c = await criarCobrancaExtras(p, insertId, validos, total);
  if ("erro" in c) {
    await exec("UPDATE sponsored_payments SET status = 'cancelado' WHERE id = ?", [insertId]);
    return { erro: c.erro };
  }
  await exec("UPDATE sponsored_payments SET mp_order_id = ?, checkout_url = ?, expires_at = ? WHERE id = ?", [c.id, c.initPoint, sqlData(c.expira), insertId]);
  await evento(p.id, "extras_criados", { extras: descreverExtras(validos), preco: total });
  return { url: c.initPoint };
}

/** Pagamento de extras aprovado: reserva na agenda. Idempotente (mesmo "claim" da prorrogação). */
export async function aplicarExtras(p: Pedido, pagamentoId: number, mpOrderId: string, valor: number): Promise<string> {
  const [pg] = await query<Linha>("SELECT * FROM sponsored_payments WHERE id = ? AND order_id = ? AND kind = 'extra'", [pagamentoId, p.id]);
  if (!pg) return "compra de extras não encontrada";
  const esperado = Number(pg.price_cents);
  if (valor < esperado - 1) {
    await evento(p.id, "erro", { onde: "extras", msg: `valor diferente (pago ${valor}, esperado ${esperado})` });
    return "valor diferente";
  }
  const claim = await exec(
    "UPDATE sponsored_payments SET status = 'pago', paid_cents = ?, paid_at = UTC_TIMESTAMP(), mp_order_id = ? WHERE id = ? AND status IN ('pendente','cancelado')",
    [valor, mpOrderId, pagamentoId],
  );
  if (!claim.affected) return "já processado";
  const itens = json<ExtraPedido[]>(pg.itens, []);
  await reservarExtras(p, pagamentoId, itens, new Date());
  await evento(p.id, "extras_comprados", { extras: descreverExtras(itens), valor });
  return "extras";
}

// ---------------------------------------------------------------- painel

/** Cancela todos os extras ainda não encerrados do pedido (matéria retirada ou estornada: libera a agenda). */
export async function cancelarExtrasDoPedido(orderId: number, p?: Pedido) {
  await exec(
    "UPDATE sponsored_boosts SET status = 'cancelado' WHERE order_id = ? AND status = 'agendado' AND (ends_at IS NULL OR ends_at > UTC_TIMESTAMP())",
    [orderId],
  );
  if (p) await gravarBotao(p, null).catch(() => undefined);
}

/** Cancela um extra (o estorno, se houver, é feito pelo app do Mercado Pago). */
export async function cancelarExtra(id: number, p: Pedido): Promise<string | null> {
  const b = await boostPorId(id);
  if (!b || b.orderId !== p.id) return "Extra não encontrado.";
  const r = await exec("UPDATE sponsored_boosts SET status = 'cancelado' WHERE id = ? AND status = 'agendado'", [id]);
  if (!r.affected) return "Este extra já foi cancelado.";
  if (b.kind === "botao") await gravarBotao(p, null).catch(() => undefined);
  await evento(p.id, "extra_cancelado", { extra: b.kind, opcao: b.opcao });
  return null;
}

/** Adia um extra com período para a próxima vaga livre, 24 h a partir de agora (mesma duração). */
export async function adiarExtra(id: number, p: Pedido): Promise<string | null> {
  const b = await boostPorId(id);
  if (!b || b.orderId !== p.id) return "Extra não encontrado.";
  if (b.status !== "agendado" || !b.endsAt) return "Só dá para adiar um extra agendado com período.";
  return comCadeado(b.kind, async () => {
    const dur = Date.parse(b.endsAt!) - Date.parse(b.startsAt);
    const desde = Date.now() + DIA;
    const reservas = await reservasDe(b.kind, desde, id);
    const ini = proximaVaga(reservas, cfgVaga(b.kind), desde, dur);
    await exec("UPDATE sponsored_boosts SET starts_at = ?, ends_at = ? WHERE id = ? AND status = 'agendado'", [sqlData(new Date(ini)), sqlData(new Date(ini + dur)), id]);
    await evento(p.id, "extra_adiado", { extra: b.kind, opcao: b.opcao, novoInicio: new Date(ini).toISOString() });
    return null;
  });
}

/** Estado de um extra para mostrar ao cliente e no painel. */
export function estadoDoBoost(b: Pick<Boost, "status" | "startsAt" | "endsAt">, agora = Date.now()): "cancelado" | "agendado" | "ativo" | "encerrado" {
  if (b.status === "cancelado") return "cancelado";
  if (Date.parse(b.startsAt) > agora) return "agendado";
  if (b.endsAt && Date.parse(b.endsAt) <= agora) return "encerrado";
  return "ativo";
}
