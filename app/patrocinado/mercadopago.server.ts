// Mercado Pago (Checkout Pro), sem SDK: só fetch na API. A segurança real é sempre CONSULTAR o pagamento na API
// (nunca confiar no corpo do aviso). A mesma conta recebe dos 4 sites: cada cobrança leva o prefixo do site em
// external_reference, o nome do site na fatura e o endereço de aviso do site (docs/patrocinado.md, PT9).
import { createHmac, timingSafeEqual } from "node:crypto";
import { absoluteUrl } from "~/lib/site";
import { DURACOES, MARCA_FATURA, PACOTES, PRAZO_PAGAMENTO_DIAS, PREFIXO, ROTA_AVISO, ROTA_PEDIDO, SITE_NOME } from "./config";
import { idDaReferencia, referencia } from "./referencia";
import type { Pedido } from "./tipos";

const API = "https://api.mercadopago.com";
const token = () => process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() || "";
export const mpConfigurado = () => Boolean(token());

/** "2026-12-05T14:00:00.000-03:00" (o Mercado Pago pede data com fuso). */
const isoBR = (d: Date) => `${new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 23)}-03:00`;

export { idDaReferencia, referencia };

async function mp<T>(path: string, init: RequestInit = {}): Promise<{ ok: true; data: T } | { ok: false; erro: string }> {
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(20_000),
    });
    const body = (await res.json().catch(() => null)) as T & { message?: string };
    if (!res.ok) return { ok: false, erro: `Mercado Pago respondeu ${res.status}${body?.message ? `: ${body.message}` : ""}` };
    return { ok: true, data: body };
  } catch (e) {
    return { ok: false, erro: `Mercado Pago fora do ar (${(e as Error).message}).` };
  }
}

export async function criarPreferencia(p: Pedido): Promise<{ id: string; initPoint: string; expira: Date } | { erro: string }> {
  if (!mpConfigurado()) return { erro: "Mercado Pago não configurado (falta a variável MERCADO_PAGO_ACCESS_TOKEN no Coolify)." };
  if (!p.priceCents || !p.package || !p.duration) return { erro: "Pedido sem valor ou pacote." };
  const agora = new Date();
  const expira = new Date(agora.getTime() + PRAZO_PAGAMENTO_DIAS * 86400_000);
  const link = absoluteUrl(`${ROTA_PEDIDO}/${p.token}`);
  const ref = referencia(p.id);
  const r = await mp<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    headers: { "X-Idempotency-Key": `${ref}-${p.submissions}-${p.priceCents}-${agora.getTime()}` },
    body: JSON.stringify({
      items: [
        {
          id: ref,
          title: `Publicidade ${SITE_NOME}: ${PACOTES[p.package].nome} (${DURACOES[p.duration].nome})`,
          quantity: 1,
          unit_price: p.priceCents / 100,
          currency_id: "BRL",
          category_id: "services",
        },
      ],
      payer: { email: p.contactEmail },
      external_reference: ref,
      notification_url: absoluteUrl(`${ROTA_AVISO}?src=${PREFIXO}`),
      back_urls: { success: link, pending: link, failure: link },
      auto_return: "approved",
      statement_descriptor: MARCA_FATURA,
      payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }], installments: 1 },
      expires: true,
      expiration_date_from: isoBR(agora),
      expiration_date_to: isoBR(expira),
      metadata: { site: PREFIXO, order_id: p.id },
    }),
  });
  if (!r.ok) return { erro: r.erro };
  if (!r.data.init_point) return { erro: "O Mercado Pago não devolveu o link de pagamento." };
  return { id: r.data.id, initPoint: r.data.init_point, expira };
}

export interface Pagamento {
  id: number | string;
  status: string;
  status_detail?: string;
  external_reference?: string | null;
  transaction_amount?: number;
  currency_id?: string;
  fee_details?: { amount: number }[];
  date_approved?: string | null;
}

export const consultarPagamento = (id: string) => mp<Pagamento>(`/v1/payments/${encodeURIComponent(id)}`);

/** Pagamentos de um pedido, mais novo primeiro (conciliação: cobre aviso perdido). */
export async function pagamentosDoPedido(id: number): Promise<Pagamento[]> {
  if (!mpConfigurado()) return [];
  const r = await mp<{ results: Pagamento[] }>(`/v1/payments/search?external_reference=${referencia(id)}&sort=date_created&criteria=desc`);
  return r.ok ? (r.data.results ?? []) : [];
}

/** Assinatura do aviso (cabeçalhos x-signature "ts=...,v1=..." e x-request-id). Sem segredo configurado: aceita. */
export function assinaturaValida(request: Request, dataId: string): boolean {
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  if (!secret) return true;
  const sig = request.headers.get("x-signature") ?? "";
  const requestId = request.headers.get("x-request-id");
  const parts = Object.fromEntries(
    sig.split(",").map((p) => {
      const [k, ...v] = p.trim().split("=");
      return [k, v.join("=")];
    }),
  );
  if (!parts.ts || !parts.v1) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifest = `id:${id};` + (requestId ? `request-id:${requestId};` : "") + `ts:${parts.ts};`;
  const a = Buffer.from(createHmac("sha256", secret).update(manifest).digest("hex"));
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
