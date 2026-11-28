// Preços (etapa 1: constantes do config.ts; etapa 2: configuráveis no painel). Sempre em centavos.
import { DURACOES, PACOTES } from "./config";
import type { Duracao, Pacote } from "./tipos";

export const precoCentavos = (pacote: Pacote, duracao: Duracao) => PACOTES[pacote].centavos + DURACOES[duracao].extraCentavos;

export const formatarReais = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

export const mesesNoAr = (duracao: Duracao) => DURACOES[duracao].meses;

/** "1,00" / "1.00" / "R$ 49,90" → centavos; vazio ou inválido → null. */
export function lerReais(v: string): number | null {
  let s = v.replace(/[^\d,.]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Math.round(Number(s) * 100);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Palavras do texto, sem contar os marcadores [imagem N] nem os símbolos de formatação. */
export function contarPalavras(texto: string) {
  const limpo = texto.replace(/^\s*\[imagem[:\s]\s*[a-z0-9]+\]\s*$/gim, " ");
  return (limpo.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? []).length;
}

/** Data/hora em Brasília, curta: "05/12 às 14:00". */
export function quandoBR(iso: string | null | undefined, comAno = false) {
  if (!iso) return "";
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    ...(comAno ? { year: "numeric" as const } : {}),
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(d);
  const g = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return `${g("day")}/${g("month")}${comAno ? `/${g("year")}` : ""} às ${g("hour")}:${g("minute")}`;
}

/** Só a data em Brasília: "28/05/2027". */
export function diaBR(iso: string | null | undefined) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
}
