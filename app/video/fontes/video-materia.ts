// NÚCLEO (copiar igual para outro site)
// Vídeo incorporado na própria matéria (bloco `video` com o id do YouTube), puro: serve de trailer do item quando a Steam não
// tem (docs/video-horizontal.md). O download fica em video-materia.server.ts.
import type { Block } from "~/lib/types";

/** Id (11 caracteres) do primeiro vídeo do YouTube incorporado no corpo da matéria; null se não houver. */
export function youtubeIdDoCorpo(corpo: Block[]): string | null {
  for (const b of corpo) if (b.type === "video" && /^[A-Za-z0-9_-]{11}$/.test(b.youtubeId)) return b.youtubeId;
  return null;
}

/** Limites do trecho baixado (iguais aos do trailer da Steam: até 90 s e 120 MB). */
export const VIDEO_MATERIA = { segundos: 150, maxMB: 120, altura: 720, cacheDias: 7 };

/**
 * Argumentos do yt-dlp: só os primeiros 90 s, até 720p, preferindo H.264 (o ffmpeg do vídeo lê sem conversão), um arquivo mp4.
 * `cookies` (opcional) ajuda quando o YouTube pede login para o IP do servidor.
 */
export function argsYtDlp(o: { id: string; destino: string; ffmpeg: string; cookies?: string }): string[] {
  const { segundos, maxMB, altura } = VIDEO_MATERIA;
  return [
    "--no-playlist",
    "--no-warnings",
    "--no-progress",
    "--socket-timeout",
    "30",
    "--max-filesize",
    `${maxMB}M`,
    "-f",
    `bv*[vcodec^=avc1][height<=${altura}]+ba[ext=m4a]/bv*[height<=${altura}]+ba/b[height<=${altura}]/b`,
    "--merge-output-format",
    "mp4",
    "--download-sections",
    `*0-${segundos}`,
    "--ffmpeg-location",
    o.ffmpeg,
    ...(o.cookies ? ["--cookies", o.cookies] : []),
    "-o",
    o.destino,
    "--",
    `https://www.youtube.com/watch?v=${o.id}`,
  ];
}
