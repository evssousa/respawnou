// NÚCLEO (copiar igual para outro site)
// Baixa o vídeo incorporado numa matéria (YouTube) para servir de trailer do item quando a Steam não tem (docs/video-horizontal.md).
// Usa o yt-dlp do servidor (Dockerfile). Cache de 7 dias em MEDIA_DIR/video/fontes/yt-<id>/; falha lembrada por 6 h (o painel e
// a montagem chamam várias vezes). Nunca lança erro: sem vídeo = null e o item segue só com as imagens.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { MARCA } from "~/marca";
import { lerEntrada } from "~/social/site.server";
import { caminhoFfmpeg } from "../gerador.server";
import { dirFontes } from "./steam.server";
import { argsYtDlp, VIDEO_MATERIA, youtubeIdDoCorpo } from "./video-materia";

export interface VideoDaMateria {
  youtubeId: string;
  /** Arquivo mp4 no disco. */
  arquivo: string;
  canal: string | null;
  titulo: string | null;
  /** "Trailer: Canal X" (mesmo formato do crédito da Steam). */
  credito: string;
}

interface Info {
  youtubeId: string;
  canal: string | null;
  titulo: string | null;
  baixadoEm: number;
  /** Só na falha: não tentar de novo antes de `ate` (ms). */
  falhouAte?: number;
}

const pasta = (id: string) => join(dirFontes(), `yt-${id}`);
const ligado = () => MARCA.video.longo.videoDaMateria !== false;

// Um download por vez (o servidor tem 1 núcleo).
let fila: Promise<unknown> = Promise.resolve();
function umPorVez<T>(f: () => Promise<T>): Promise<T> {
  const p = fila.then(f, f);
  fila = p.catch(() => undefined);
  return p;
}

/** Id do vídeo do YouTube da matéria, sem baixar nada (lê o corpo). */
export async function youtubeIdDaMateria(postId: number): Promise<string | null> {
  if (!ligado()) return null;
  const e = await lerEntrada(postId).catch(() => null);
  return e ? youtubeIdDoCorpo(e.corpo) : null;
}

async function lerInfo(id: string): Promise<Info | null> {
  try {
    return JSON.parse(await readFile(join(pasta(id), "info.json"), "utf8")) as Info;
  } catch {
    return null;
  }
}

/** Canal e título pelo oEmbed do YouTube (sem chave); falhou = null. */
async function oembed(id: string): Promise<{ canal: string | null; titulo: string | null }> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok) return { canal: null, titulo: null };
    const j = (await r.json()) as { author_name?: string; title?: string };
    return { canal: j.author_name?.trim() || null, titulo: j.title?.trim() || null };
  } catch {
    return { canal: null, titulo: null };
  }
}

function rodarYtDlp(args: string[]): Promise<boolean> {
  return new Promise((ok) => {
    execFile(process.env.YTDLP_PATH || "yt-dlp", args, { timeout: 4 * 60_000, maxBuffer: 4 * 1024 * 1024 }, (erro, _out, err) => {
      if (erro) console.warn(`[video] yt-dlp: ${String(err || erro.message).replace(/\s+/g, " ").slice(0, 200)}`);
      ok(!erro);
    });
  });
}

/**
 * O vídeo da matéria baixado (ou do cache). null: a matéria não tem vídeo do YouTube, o recurso está desligado, o yt-dlp não
 * existe neste servidor, o YouTube recusou (vídeo privado, bloqueio do IP) ou passou do limite de tamanho.
 */
export async function videoDaMateria(postId: number): Promise<VideoDaMateria | null> {
  try {
    const id = await youtubeIdDaMateria(postId);
    if (!id) return null;
    const dir = pasta(id);
    const arquivo = join(dir, "trailer.mp4");
    const mudo = (i: Info): VideoDaMateria => ({ youtubeId: id, arquivo, canal: i.canal, titulo: i.titulo, credito: `Trailer: ${i.canal ?? "YouTube"}` });
    const c = await lerInfo(id);
    const dias = VIDEO_MATERIA.cacheDias * 86_400_000;
    if (c && Date.now() - c.baixadoEm < dias && existsSync(arquivo) && !c.falhouAte) return mudo(c);
    if (c?.falhouAte && Date.now() < c.falhouAte) return null;
    return await umPorVez(async () => {
      const de = await lerInfo(id);
      if (de && Date.now() - de.baixadoEm < dias && existsSync(arquivo) && !de.falhouAte) return mudo(de);
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir, { recursive: true });
      const meta = await oembed(id);
      const ok = await rodarYtDlp(argsYtDlp({ id, destino: arquivo, ffmpeg: await caminhoFfmpeg(), cookies: process.env.YTDLP_COOKIES || undefined }));
      const tam = ok && existsSync(arquivo) ? (await stat(arquivo)).size : 0;
      if (!tam || tam < 20_000 || tam > VIDEO_MATERIA.maxMB * 1024 * 1024) {
        await rm(arquivo, { force: true });
        await writeFile(join(dir, "info.json"), JSON.stringify({ youtubeId: id, ...meta, baixadoEm: Date.now(), falhouAte: Date.now() + 6 * 3600_000 } satisfies Info));
        return null;
      }
      const info: Info = { youtubeId: id, ...meta, baixadoEm: Date.now() };
      await writeFile(join(dir, "info.json"), JSON.stringify(info));
      console.log(`[video] vídeo da matéria ${postId}: ${id} baixado (${(tam / 1048576).toFixed(1)} MB, canal ${meta.canal ?? "?"})`);
      return mudo(info);
    });
  } catch (e) {
    console.warn(`[video] vídeo da matéria ${postId}: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return null;
  }
}
