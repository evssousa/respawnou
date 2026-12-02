// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts e app/video/longo/site.server.ts)
// Seleção das matérias do vídeo longo (docs/video-horizontal.md, VH6), pura: período da semana, ranking das mais lidas e
// itens de um artigo-lista.
import type { Block } from "~/lib/types";

export interface CandidatoSemana {
  postId: number;
  titulo: string;
  /** "AAAA-MM-DD HH:MM:SS" (UTC). */
  publicadoEm: string;
  /** Páginas vistas da matéria no período. */
  views: number;
  gameId: number | null;
  jogo: string | null;
  appid: number | null;
  /** Imagens utilizáveis da própria matéria (capa + corpo). */
  imagens: number;
  /** A matéria tem um vídeo do YouTube incorporado: serve de trailer quando a Steam não tem. */
  temVideo?: boolean;
}

export interface ArtigoParaLista {
  id: number;
  title: string;
  views: number;
  /** Itens que entram no vídeo (até 7) e quantos deles têm o jogo na Steam (trailer). */
  itens: number;
  trailers: number;
}

export const SELECAO = {
  /** Sem trailer (sem appid), a matéria vale 70% das visitas na disputa: o vídeo dela sai só com imagens. */
  pesoSemTrailer: 0.7,
  /** Sem trailer, precisa de pelo menos 2 imagens próprias. */
  minImagensSemTrailer: 2,
  /** Só entram matérias sem trailer se faltar para chegar a este número de blocos (o resto do vídeo tem trailer). */
  minBlocos: 4,
  /** Artigo-lista: só serve se ao menos este número de itens tiver o jogo na Steam (trailer), para o vídeo ficar com trailers. */
  minTrailersLista: 3,
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Chave do jogo para "no máximo 1 por jogo": o jogo ligado, senão o nome, senão a própria matéria. */
export const chaveDoJogo = (c: CandidatoSemana) => (c.gameId ? `g${c.gameId}` : c.jogo && norm(c.jogo) ? `n${norm(c.jogo)}` : `p${c.postId}`);

/** Pontos da matéria na disputa (visitas, com o desconto de quem não tem trailer). */
/** Tem trailer: o da Steam ou o vídeo incorporado na matéria. */
export const temTrailer = (c: Pick<CandidatoSemana, "appid" | "temVideo">) => !!(c.appid || c.temVideo);

export const pontosDaMateria = (c: CandidatoSemana) => c.views * (temTrailer(c) ? 1 : SELECAO.pesoSemTrailer);

/**
 * As `n` mais lidas, no máximo 1 por jogo, preferindo as que têm trailer; sem trailer, só com 2+ imagens. Empate → a mais
 * recente. A ordem devolvida é a do ranking (0 = a número 1 da semana).
 */
export function escolherDaSemana(cands: CandidatoSemana[], n = 7): CandidatoSemana[] {
  const elegiveis = cands.filter((c) => temTrailer(c) || c.imagens >= SELECAO.minImagensSemTrailer);
  const cmp = (a: CandidatoSemana, b: CandidatoSemana) => pontosDaMateria(b) - pontosDaMateria(a) || b.publicadoEm.localeCompare(a.publicadoEm) || b.postId - a.postId;
  const ord = [...elegiveis].sort(cmp);
  const vistos = new Set<string>();
  const out: CandidatoSemana[] = [];
  const pegar = (lista: CandidatoSemana[], ate: number) => {
    for (const c of lista) {
      if (out.length >= ate) break;
      const k = chaveDoJogo(c);
      if (vistos.has(k)) continue;
      vistos.add(k);
      out.push(c);
    }
  };
  // Primeiro só as com trailer (o vídeo fica sempre parecido: trailer em cada bloco); as sem trailer só entram para
  // completar o mínimo de blocos.
  pegar(ord.filter(temTrailer), n);
  pegar(ord.filter((c) => !temTrailer(c)), Math.min(n, SELECAO.minBlocos));
  return out.sort(cmp);
}

const somaDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Os 7 dias que terminam ontem (datas de Brasília): no sábado 29/11 → 22/11 a 28/11. `hoje` = "AAAA-MM-DD" de Brasília. */
export const periodoDaSemana = (hoje: string) => ({ ini: somaDias(hoje, -7), fim: somaDias(hoje, -1) });

export interface ItemLista {
  titulo: string;
  /** Nome provável do jogo (o intertítulo sem numeração nem complemento). */
  jogo: string;
  /** Os parágrafos do item (até 2). */
  texto: string;
}

/** "3. Elden Ring – o chefe mais difícil" → "Elden Ring". Mantém o "Nightreign" de "Elden Ring: Nightreign". */
export function jogoDoIntertitulo(t: string): string {
  return t
    .replace(/^\s*(#?\d{1,2}\s*[.)º°:-]?\s*[-–—]?\s*)/, "")
    .split(/\s+[-–—|]\s+/)[0]
    .replace(/[.!?]+$/, "")
    .trim();
}

/** Itens de um artigo-lista: os intertítulos h2 (ou h3, se não houver h2) e os parágrafos de cada um. Menos de 3 → []. */
export function itensDoCorpo(corpo: Block[], limparTexto: (t: string) => string = (t) => t): ItemLista[] {
  const nivel = corpo.some((b) => b.type === "h2") ? "h2" : "h3";
  const itens: (ItemLista & { ps: string[] })[] = [];
  for (const b of corpo) {
    if (b.type === nivel) {
      const titulo = limparTexto(b.text).trim();
      itens.push({ titulo, jogo: jogoDoIntertitulo(titulo), texto: "", ps: [] });
    } else if ((b.type === "p" || b.type === "quote") && itens.length) itens[itens.length - 1].ps.push(limparTexto(b.text));
  }
  const bons = itens.filter((i) => i.jogo.length >= 2 && i.ps.length);
  return bons.length >= 3 ? bons.map(({ ps, ...i }) => ({ ...i, texto: ps.slice(0, 2).join("\n").slice(0, 1200) })) : [];
}

/** Número no começo do intertítulo ("7. Hades", "#3 - Celeste", "10) Doom"): null se não tiver. */
export function numeroDoIntertitulo(t: string): number | null {
  const m = /^\s*#?(\d{1,2})\s*[.)º°:\-–—]/.exec(t) ?? /^\s*#(\d{1,2})\b/.exec(t);
  return m ? Number(m[1]) : null;
}

/**
 * Formato do Artigo-lista pelo próprio artigo (VH11): intertítulos numerados (todos, ao menos 3) = ranking; os números
 * caindo (7, 6, 5…) = contagem regressiva, subindo = ordem 1..N. Sem números: lista comum (o Gemini aponta o item mais forte).
 */
export function formatoDaLista(intertitulos: string[]): { ranking: boolean; ordem: "crescente" | "decrescente" } {
  const nums = intertitulos.map(numeroDoIntertitulo);
  if (nums.length < 3 || nums.some((x) => x == null)) return { ranking: false, ordem: "crescente" };
  const ns = nums as number[];
  const cai = ns.every((x, i) => i === 0 || x < ns[i - 1]);
  const sobe = ns.every((x, i) => i === 0 || x > ns[i - 1]);
  if (!cai && !sobe) return { ranking: false, ordem: "crescente" };
  return { ranking: true, ordem: cai ? "decrescente" : "crescente" };
}

/**
 * Os itens que entram no vídeo (no máximo `max`), na ordem do artigo. Na contagem regressiva ficam os ÚLTIMOS (de 10 a 1,
 * entram 7 a 1: o nº 1 nunca fica de fora).
 */
export function itensParaOVideo<T>(itens: T[], ordem: "crescente" | "decrescente", max = 7): T[] {
  return ordem === "decrescente" ? itens.slice(-max) : itens.slice(0, max);
}
