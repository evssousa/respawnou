// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Regras puras da fonte Steam do vídeo (docs/video-horizontal.md, VH3): que trailer usar, se o cache vale, crédito.
// Formato visto em 2026-11-30: a appdetails quase não entrega mais MP4 direto, só streaming (hls_h264, dash_h264, dash_av1).

export interface FilmeSteam {
  name?: string;
  highlight?: boolean;
  mp4?: Record<string, string>;
  webm?: Record<string, string>;
  hls_h264?: string;
  dash_h264?: string;
}

export const STEAM_FONTE = {
  /** Dias que os materiais baixados valem antes de baixar de novo (e de a limpeza apagar). */
  cacheDias: 7,
  /** Teto do trailer: segundos (o ffmpeg corta) e bytes. */
  maxSegundos: 150,
  maxBytes: 120 * 1024 * 1024,
  maxScreenshots: 6,
} as const;

/** De onde baixar: arquivo direto (mp4/webm) ou HLS H.264 (o ffmpeg copia sem recodificar). */
export function origemDoFilme(f: FilmeSteam): { tipo: "direto" | "hls"; url: string } | null {
  const direto = f.mp4?.max ?? f.mp4?.["480"] ?? f.webm?.max ?? f.webm?.["480"];
  if (direto) return { tipo: "direto", url: direto };
  if (f.hls_h264) return { tipo: "hls", url: f.hls_h264 };
  return null;
}

/** Trailers que dá para baixar, os em destaque primeiro (ordem estável: o nº serve para "outro trailer"). */
export function ordenarFilmes(filmes: FilmeSteam[] | undefined): FilmeSteam[] {
  const ok = (filmes ?? []).filter((f) => origemDoFilme(f));
  return [...ok.filter((f) => f.highlight), ...ok.filter((f) => !f.highlight)];
}

/** O trailer em destaque (ou o 1º), pulando os que não têm nenhum formato que dê para baixar. */
export const escolherFilme = (filmes: FilmeSteam[] | undefined): FilmeSteam | null => ordenarFilmes(filmes)[0] ?? null;

/** O que foi baixado em `baixadoEm` (ms) ainda vale em `agora`? */
export const cacheValido = (baixadoEm: number | undefined, agora: number) => !!baixadoEm && agora - baixadoEm < STEAM_FONTE.cacheDias * 86400_000;

/** "Trailer: CI Games (Steam)"; sem publisher, só "Trailer: Steam". */
export function creditoTrailer(publishers: string[] | undefined): string {
  const p = (publishers ?? [])
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
  return p ? `Trailer: ${p} (Steam)` : "Trailer: Steam";
}

/** Argumentos do ffmpeg que baixam o HLS (até `maxSegundos`, vídeo + 1º áudio, sem recodificar). */
export const comandoBaixarHls = (url: string, saida: string, ua: string): string[] => [
  "-y",
  "-hide_banner",
  "-loglevel",
  "error",
  "-user_agent",
  ua,
  "-i",
  url,
  "-t",
  String(STEAM_FONTE.maxSegundos),
  "-map",
  "0:v:0",
  "-map",
  "0:a:0?",
  "-c",
  "copy",
  "-bsf:a",
  "aac_adtstoasc",
  saida,
];
