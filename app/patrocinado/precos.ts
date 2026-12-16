// Preços, sempre em centavos. O padrão está no config.ts; o dono muda pelo painel (/admin/patrocinado → Preços), gravado
// em settings.sponsored_prices e lido por precos.server.ts. As telas recebem a tabela do loader.
import { DURACOES, EXTRAS, PACOTES } from "./config";
import type { Duracao, ExtraCodigo, ExtraPedido, Pacote } from "./tipos";

export const CODIGOS_EXTRA = Object.keys(EXTRAS) as ExtraCodigo[];

export interface TabelaPrecos {
  pacotes: Record<Pacote, number>;
  /** Acréscimo de cada tempo no ar (6 meses costuma ser 0 = incluído). */
  duracoes: Record<Duracao, number>;
  /** Prorrogação de matéria no ar: +6 meses, +12 meses ou tornar permanente. */
  prorrogacao: Record<Duracao, number>;
  /** Preço de cada opção de cada extra (centavos). */
  extras: Record<ExtraCodigo, Record<string, number>>;
  /** Extras oferecidos (o dono liga/desliga no painel). */
  extrasAtivos: Record<ExtraCodigo, boolean>;
}

export const TABELA_PADRAO: TabelaPrecos = {
  pacotes: { pequena: PACOTES.pequena.centavos, maior: PACOTES.maior.centavos, vitrine: PACOTES.vitrine.centavos },
  duracoes: { "6m": DURACOES["6m"].extraCentavos, "12m": DURACOES["12m"].extraCentavos, perm: DURACOES.perm.extraCentavos },
  prorrogacao: { "6m": 790, "12m": 1290, perm: 1490 },
  extras: Object.fromEntries(
    CODIGOS_EXTRA.map((c) => [c, Object.fromEntries(Object.entries(EXTRAS[c].opcoes).map(([k, o]) => [k, o.centavos]))]),
  ) as TabelaPrecos["extras"],
  extrasAtivos: Object.fromEntries(CODIGOS_EXTRA.map((c) => [c, true])) as Record<ExtraCodigo, boolean>,
};

type ItemExtra = Pick<ExtraPedido, "codigo" | "opcao">;

/** Soma dos extras (opção desconhecida conta 0). */
export const somarExtras = (extras: ItemExtra[], t: TabelaPrecos = TABELA_PADRAO) =>
  extras.reduce((soma, e) => soma + (t.extras[e.codigo]?.[e.opcao] ?? 0), 0);

export const precoCentavos = (pacote: Pacote, duracao: Duracao, t: TabelaPrecos = TABELA_PADRAO, extras: ItemExtra[] = []) =>
  t.pacotes[pacote] + t.duracoes[duracao] + somarExtras(extras, t);

/** Menor preço possível ("a partir de"). */
export const aPartirDe = (t: TabelaPrecos = TABELA_PADRAO) => Math.min(...Object.values(t.pacotes)) + Math.min(...Object.values(t.duracoes));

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
  // Marcas de imagem e de vídeo não são palavras; de um link conta só o texto, não o endereço.
  const limpo = texto
    .replace(/^\s*(\[imagem[:\s]\s*[a-z0-9]+(?:\|[a-z]+)?\]|\[video\])\s*$/gim, " ")
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1");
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
