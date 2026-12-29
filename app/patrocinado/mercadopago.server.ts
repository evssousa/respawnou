// Mercado Pago, Checkout Pro pela API de Orders (a de Preferences virou legada), sem SDK: só fetch na API.
// A segurança real é sempre CONSULTAR a order na API (nunca confiar no corpo do aviso). A mesma conta recebe dos 4
// sites: cada order leva o prefixo do site em external_reference e o nome do site na fatura (docs/patrocinado.md, PT9).
// O endereço do aviso NÃO vai na order: é configurado na aplicação do site no painel do Mercado Pago (evento "Order").
import { createHmac, timingSafeEqual } from "node:crypto";
import { absoluteUrl } from "~/lib/site";
import { DURACOES, MARCA_FATURA, PACOTES, PRAZO_PAGAMENTO_DIAS, ROTA_PEDIDO, SITE_NOME } from "./config";
import { descreverExtras } from "./extras";
import { idDaReferencia, referencia, referenciaProrrogacao } from "./referencia";
import type { ExtraPedido, Pedido } from "./tipos";

const API = "https://api.mercadopago.com";
const token = () => process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() || "";
export const mpConfigurado = () => Boolean(token());

export { idDaReferencia, referencia };

const reais = (cents: number) => (cents / 100).toFixed(2);

async function mp<T>(path: string, init: RequestInit = {}): Promise<{ ok: true; data: T } | { ok: false; status: number; erro: string }> {
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token()}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(20_000),
    });
    const body = (await res.json().catch(() => null)) as T & { message?: string; errors?: { code?: string; message?: string }[] };
    if (!res.ok) {
      const det = body?.errors?.map((e) => e.message || e.code).join("; ") || body?.message || "";
      return { ok: false, status: res.status, erro: `Mercado Pago respondeu ${res.status}${det ? `: ${det}` : ""}` };
    }
    return { ok: true, data: body };
  } catch (e) {
    return { ok: false, status: 0, erro: `Mercado Pago fora do ar (${(e as Error).message}).` };
  }
}

/** Cria a order do Checkout Pro. Guardamos o id da order em mp_preference_id e o checkout_url em mp_init_point. */
interface NovaOrder {
  ref: string;
  titulo: string;
  descricao: string;
  centavos: number;
  email: string;
  volta: string;
  /** Validade da cobrança em dias (padrão PRAZO_PAGAMENTO_DIAS). */
  dias?: number;
}

async function criarOrder(o: NovaOrder): Promise<{ id: string; initPoint: string; expira: Date } | { erro: string }> {
  if (!mpConfigurado()) return { erro: "Mercado Pago não configurado (falta a variável MERCADO_PAGO_ACCESS_TOKEN no Coolify)." };
  const dias = o.dias ?? PRAZO_PAGAMENTO_DIAS;
  const expira = new Date(Date.now() + dias * 86400_000);
  const valor = reais(o.centavos);
  const r = await mp<{ id: string; checkout_url?: string }>("/v1/orders", {
    method: "POST",
    headers: { "X-Idempotency-Key": `${o.ref}-${Date.now()}` },
    body: JSON.stringify({
      type: "online",
      processing_mode: "manual",
      total_amount: valor,
      external_reference: o.ref,
      expiration_time: `P${dias}D`,
      description: `Publicidade ${SITE_NOME}`,
      payer: { email: o.email },
      items: [
        {
          external_code: o.ref,
          title: o.titulo,
          description: o.descricao.slice(0, 250),
          // Logo do site no resumo do checkout (a foto e o nome do topo vêm do cadastro da conta no Mercado Pago).
          picture_url: absoluteUrl("/logo-512.png"),
          category_id: "services",
          quantity: 1,
          unit_price: valor,
        },
      ],
      config: {
        statement_descriptor: MARCA_FATURA,
        online: { success_url: o.volta, failure_url: o.volta, pending_url: o.volta, auto_return: "approved" },
        payment_method: { max_installments: 1 },
      },
    }),
  });
  if (!r.ok) return { erro: r.erro };
  if (!r.data.checkout_url) return { erro: "O Mercado Pago não devolveu o link de pagamento (checkout_url)." };
  return { id: r.data.id, initPoint: r.data.checkout_url, expira };
}

/** Cobrança inicial do pedido aprovado. Guardamos o id da order em mp_preference_id e o checkout_url em mp_init_point. */
export async function criarPreferencia(p: Pedido, dias?: number): Promise<{ id: string; initPoint: string; expira: Date } | { erro: string }> {
  if (!p.priceCents || !p.package || !p.duration) return { erro: "Pedido sem valor ou pacote." };
  return criarOrder({
    ref: referencia(p.id),
    titulo: `${SITE_NOME} · ${PACOTES[p.package].nome} patrocinada (${DURACOES[p.duration].nome} no ar)${p.extras.length ? ` + ${p.extras.length} extra${p.extras.length > 1 ? "s" : ""}` : ""}`.slice(0, 120),
    descricao: `Pedido #${p.id}: ${p.title ?? "matéria patrocinada"}`,
    centavos: p.priceCents,
    dias,
    email: p.contactEmail,
    volta: absoluteUrl(`${ROTA_PEDIDO}/${p.token}`),
  });
}

/** Cobrança de prorrogação (pagamento já criado em sponsored_payments). */
export async function criarCobrancaProrrogacao(p: Pedido, pagamento: number, opcao: "6m" | "12m" | "perm", centavos: number) {
  return criarOrder({
    ref: referenciaProrrogacao(p.id, pagamento),
    titulo: `${SITE_NOME} · Prorrogação da matéria patrocinada (${opcao === "perm" ? "permanente" : `+${DURACOES[opcao].nome}`})`,
    descricao: `Pedido #${p.id}: ${p.title ?? "matéria patrocinada"}`,
    centavos,
    email: p.contactEmail,
    volta: absoluteUrl(`${ROTA_PEDIDO}/${p.token}`),
  });
}

/** Cobrança de extras comprados depois (pagamento já criado em sponsored_payments). */
export async function criarCobrancaExtras(p: Pedido, pagamento: number, itens: Pick<ExtraPedido, "codigo" | "opcao">[], centavos: number) {
  return criarOrder({
    ref: referenciaProrrogacao(p.id, pagamento),
    titulo: `${SITE_NOME} · Extras da matéria patrocinada: ${descreverExtras(itens)}`.slice(0, 120),
    descricao: `Pedido #${p.id}: ${p.title ?? "matéria patrocinada"}`,
    centavos,
    email: p.contactEmail,
    volta: absoluteUrl(`${ROTA_PEDIDO}/${p.token}`),
  });
}

export interface Order {
  id: string;
  status: string; // created | processing | action_required | processed | refunded | canceled | failed
  status_detail?: string; // accredited | partially_refunded | refunded | canceled | in_process ...
  external_reference?: string | null;
  total_amount?: string;
  total_paid_amount?: string;
  currency?: string;
  transactions?: {
    payments?: { id: string; status?: string; status_detail?: string; amount?: string; paid_amount?: string; payment_method?: { id?: string; type?: string } }[];
    refunds?: { id: string; status?: string; amount?: string }[];
    chargebacks?: { id: string; status?: string }[];
  };
}

/** Cancela a order que ainda não foi paga (pedido cancelado ou cobrança refeita). Falha não trava nada. */
export async function cancelarOrder(id: string): Promise<boolean> {
  if (!mpConfigurado() || !id) return false;
  const r = await mp<Order>(`/v1/orders/${encodeURIComponent(id)}/cancel`, { method: "POST", headers: { "X-Idempotency-Key": `cancel-${id}` } });
  return r.ok;
}

export const consultarOrder = (id: string) => mp<Order>(`/v1/orders/${encodeURIComponent(id)}`);

/**
 * Assinatura do aviso (cabeçalhos x-signature "ts=...,v1=..." e x-request-id; manifesto do Mercado Pago
 * "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"). Sem segredo configurado: null (não dá para conferir).
 */
export function assinaturaValida(request: Request, dataId: string): boolean | null {
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
  if (!secret) return null;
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
