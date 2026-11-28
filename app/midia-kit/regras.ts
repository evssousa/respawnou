// Mídia kit: tipos e regras puras [COMUM]. Sem banco e sem Intl com fuso (exceto todayInBrazil), testadas em
// midia-kit.teste.ts. Plano: docs/anuncie-midia-kit.md (Parte A).

export type IsoDate = string; // AAAA-MM-DD
export type EstadoNumero = "ok" | "sem-dados" | "vencido";

export interface Numero {
  id: string;
  rotulo: string;
  valor: number;
  sufixo?: string;
  apoio: string;
  auto: boolean;
  destaque?: boolean;
}
export interface ManualItem {
  valor: number | null;
  data: IsoDate | null;
}
export interface ManualKit {
  instagram: ManualItem;
  indexadas: ManualItem;
}
export interface Aparelhos {
  celular: number;
  computador: number;
  tablet: number;
}
export interface DadosKit {
  hoje: IsoDate;
  visitas: { de: IsoDate; ate: IsoDate; dias: number } | null;
  coletaDesde: IsoDate | null;
  numeros: Numero[];
  aparelhos: Aparelhos | null;
  porEditoria: Record<string, number>;
}

export const MIN_DIAS = 7;
export const MAX_DIAS = 30;
export const VALIDADE_MANUAL_DIAS = 90;

export function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
export const daysBetween = (a: IsoDate, b: IsoDate) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400_000);
export const formatDateBR = (d: IsoDate) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
export const mesAnoBR = (d: IsoDate) => `${MESES[Number(d.slice(5, 7)) - 1]}/${d.slice(0, 4)}`;
export const todayInBrazil = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);

/** Dias fechados com coleta (até 30), terminando ontem. null = menos de 7 dias. */
export function periodoVisitas(desde: IsoDate | null, hoje: IsoDate): { de: IsoDate; ate: IsoDate; dias: number } | null {
  if (!desde) return null;
  const ate = addDays(hoje, -1);
  const de = daysBetween(desde, addDays(ate, -(MAX_DIAS - 1))) > 0 ? addDays(ate, -(MAX_DIAS - 1)) : desde;
  const dias = daysBetween(de, ate) + 1;
  return dias >= MIN_DIAS ? { de, ate, dias } : null;
}

export function estadoManual(item: ManualItem, hoje: IsoDate, maxDias = VALIDADE_MANUAL_DIAS): EstadoNumero {
  if (!item.valor || item.valor <= 0 || !item.data) return "sem-dados";
  const idade = daysBetween(item.data, hoje);
  return idade < 0 || idade > maxDias ? "vencido" : "ok";
}

/** Porcentagem inteira (arredonda para baixo); null se o total for pequeno demais para ser honesto. */
export const pct = (parte: number, total: number) => (total >= 100 ? Math.floor((parte / total) * 100) : null);
export const numeroBR = (n: number) => n.toLocaleString("pt-BR");

export function mailtoKit(email: string, assunto: string, linhas: string[]) {
  return `mailto:${email}?subject=${encodeURIComponent(`[${assunto}] `)}&body=${encodeURIComponent(linhas.join("\r\n"))}`;
}

/** Frases que prometem audiência fora dos números (proibidas nos textos do kit). */
const PROIBIDAS = [/milhares/i, /\bmil (visitas|leitores|acessos)/i, /\d[\d.]*\s*(leitores|seguidores|acessos|visitas)/i, /\blíder\b/i, /\bo maior\b/i];
export function validarTextos(obj: unknown): string[] {
  const achados: string[] = [];
  const ver = (v: unknown) => {
    if (typeof v === "string") {
      for (const r of PROIBIDAS) if (r.test(v)) achados.push(v);
    } else if (Array.isArray(v)) v.forEach(ver);
    else if (v && typeof v === "object") Object.values(v).forEach(ver);
  };
  ver(obj);
  return achados;
}
