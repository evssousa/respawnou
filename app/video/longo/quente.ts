// NÚCLEO (copiar igual para outro site; números e dias em MARCA.video.quente)
// Notícia quente (docs/video-horizontal.md, VH13), puro: em que dia pode sair e a validação mais rígida do roteiro que sai SEM
// revisão do dono (nenhum número que a matéria não tenha; rumor nunca vira confirmado).
import { diaDaSemana, ehSemanaA, type CalendarioLongo } from "./calendario";

export interface RegraQuente {
  ligado: boolean;
  /** Visitas mínimas da matéria nas primeiras `horas` horas de publicada. */
  visitas: number;
  horas: number;
  /** No máximo por semana (domingo a sábado), contando as automáticas e as do botão. */
  maxSemana: number;
  /** Dias da semana em que a automática pode sair (0 = domingo) e se só na semana B (a sem Lista). */
  dias: number[];
  soSemanaB: boolean;
  /** Janela do dia (Brasília) para criar. */
  inicioHora: number;
  fimHora: number;
}

/** A notícia quente automática pode sair neste dia e hora? */
export function podeSairQuente(agora: { dia: string; hora: number }, q: RegraQuente, cal: Pick<CalendarioLongo, "semanasA">): boolean {
  if (!q.ligado || agora.hora < q.inicioHora || agora.hora >= q.fimHora) return false;
  if (!q.dias.includes(diaDaSemana(agora.dia))) return false;
  return !q.soSemanaB || !ehSemanaA(agora.dia, cal);
}

/** Números do texto normalizados ("105.000" → "105000"; "74,97" fica; "75%" → "75"). */
export function numerosDe(t: string): string[] {
  return [...t.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)].map((m) => m[0].replace(/\.(?=\d{3}\b)/g, ""));
}

const PALAVRA_RUMOR = /\b(rumor|rumores|vazamento|vazou|vazad[oa]s?|suposto|suposta|segundo fontes|n[ãa]o (foi |est[áa] )?confirmad[oa]|ainda n[ãa]o [ée] oficial|sem confirma[çc][ãa]o)\b/i;
const CONFIRMA = /\b(confirmou|confirmado|confirmada|oficializou|[ée] oficial|anunciou oficialmente)\b/gi;

/**
 * Problemas do roteiro da notícia quente (lista vazia = pode sair sem revisão). `fonte` = o texto da matéria (título, linha
 * fina, corpo) e os dados dela. Números de 0 a 12 passam (contagens comuns: "2 jogos", "3 modos").
 */
export function validarQuente(falas: string[], fonte: string, rumor: boolean): string[] {
  const erros: string[] = [];
  const naFonte = new Set(numerosDe(fonte));
  const todos = falas.join(" ");
  for (const n of numerosDe(todos)) {
    const v = Number(n.replace(",", "."));
    if (Number.isFinite(v) && v >= 0 && v <= 12 && !n.includes(",")) continue;
    if (!naFonte.has(n)) erros.push(`o número ${n} não está na matéria`);
  }
  if (rumor) {
    if (!PALAVRA_RUMOR.test(todos)) erros.push("a matéria é rumor e o roteiro não diz que é rumor");
    for (const m of todos.matchAll(CONFIRMA)) {
      const antes = todos.slice(Math.max(0, (m.index ?? 0) - 16), m.index ?? 0);
      if (!/n[ãa]o\s+(foi\s+|est[áa]\s+|[ée]\s+)?$/i.test(antes) && !/n[ãa]o\s/i.test(antes)) erros.push(`a matéria é rumor e o roteiro diz "${m[0]}"`);
    }
  }
  return [...new Set(erros)];
}
