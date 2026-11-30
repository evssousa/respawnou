// Peças do login com o TikTok (TT8): state anti-CSRF no cookie tt_state e mensagens de volta para o painel. Genérico.
import { randomBytes, timingSafeEqual } from "node:crypto";

export const COOKIE_STATE = "tt_state";
const ATRIBUTOS = "HttpOnly; Secure; SameSite=Lax; Path=/admin/tiktok";

export const novoState = () => randomBytes(32).toString("hex");
export const cookieState = (state: string) => `${COOKIE_STATE}=${state}; ${ATRIBUTOS}; Max-Age=600`;
export const cookieApagar = () => `${COOKIE_STATE}=; ${ATRIBUTOS}; Max-Age=0`;

/** Lê o tt_state do cabeçalho Cookie. */
export function lerCookieState(cabecalho: string | null): string | null {
  for (const parte of (cabecalho ?? "").split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === COOKIE_STATE) return v.join("=") || null;
  }
  return null;
}

/** Compara o state da volta com o do cookie em tempo constante. */
export function estadoConfere(daQuery: string | null, doCookie: string | null): boolean {
  if (!daQuery || !doCookie) return false;
  const a = Buffer.from(daQuery);
  const b = Buffer.from(doCookie);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Endereço de volta para o painel com ?ok= ou ?erro=. */
export const voltar = (tipo: "ok" | "erro", msg: string) => `/admin/tiktok?${tipo}=${encodeURIComponent(msg.slice(0, 200))}`;
