// external_reference do Mercado Pago: "<prefixo do site>-<id do pedido>". A mesma conta recebe dos 4 sites.
import { PREFIXO } from "./config";

export const referencia = (id: number) => `${PREFIXO}-${id}`;

/** "rsp-12" → 12; referência de outro site (ou formato estranho) → null. */
export function idDaReferencia(ref: unknown): number | null {
  const m = String(ref ?? "").match(new RegExp(`^${PREFIXO}-(\\d+)$`));
  return m ? Number(m[1]) : null;
}
