// external_reference do Mercado Pago: "<prefixo do site>-<id do pedido>" (cobrança inicial) ou
// "<prefixo>-<id do pedido>-p<id do pagamento>" (prorrogação). A mesma conta recebe dos 4 sites.
import { PREFIXO } from "./config";

export const referencia = (id: number) => `${PREFIXO}-${id}`;
export const referenciaProrrogacao = (id: number, pagamento: number) => `${PREFIXO}-${id}-p${pagamento}`;

/** "rsp-12" → 12; prorrogação, outro site ou formato estranho → null. */
export function idDaReferencia(ref: unknown): number | null {
  const m = String(ref ?? "").match(new RegExp(`^${PREFIXO}-(\\d+)$`));
  return m ? Number(m[1]) : null;
}

/** Lê os dois formatos deste site; outro site → null. */
export function lerReferencia(ref: unknown): { pedido: number; pagamento: number | null } | null {
  const m = String(ref ?? "").match(new RegExp(`^${PREFIXO}-(\\d+)(?:-p(\\d+))?$`));
  return m ? { pedido: Number(m[1]), pagamento: m[2] ? Number(m[2]) : null } : null;
}

/** Pagamento combinado fora do Mercado Pago (Pix direto, PayPal...), confirmado à mão no painel. */
export const referenciaFora = (pedido: number) => `fora-${pedido}`;
export const pagoPorFora = (p: { mpPaymentId: string | null }) => Boolean(p.mpPaymentId?.startsWith("fora-"));

/** Novo prazo ao estender: soma os dias ao prazo atual ou, se ele já passou, a partir de agora. */
export const novoPrazo = (atual: string | null, dias: number, agora = Date.now()) =>
  new Date(Math.max(agora, atual ? Date.parse(atual) || 0 : 0) + dias * 86400_000);
