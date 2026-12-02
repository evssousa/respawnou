// NÚCLEO (copiar igual para outro site)
// Faixas de música de fundo REAIS do dono (opcional): arquivos em `assets/musica/` (vão no repositório e na imagem) e em
// `MEDIA_DIR/video/musica/` (no volume do servidor). Sem nenhuma, o vídeo usa a trilha sintetizada por código.
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { mediaDir } from "../../../server-paths.mjs";

const EXT = /\.(mp3|wav|m4a|ogg|flac)$/i;

export async function faixasDeMusica(): Promise<string[]> {
  const out: string[] = [];
  for (const pasta of [join(process.cwd(), "assets", "musica"), join(mediaDir(), "video", "musica")]) {
    const nomes = await readdir(pasta).catch(() => [] as string[]);
    for (const n of nomes) if (EXT.test(n)) out.push(join(pasta, n));
  }
  return out.sort();
}

/** Faixa da edição: rodízio estável pelo número da edição (cada vídeo usa uma música; a ordem não muda de uma vez para outra). */
export async function faixaDaEdicao(edicao: number): Promise<string | null> {
  const f = await faixasDeMusica();
  return f.length ? f[Math.abs(Math.trunc(edicao)) % f.length] : null;
}
