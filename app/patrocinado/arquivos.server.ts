// Imagens do pedido: PRIVADAS até a publicação (o cliente não está logado e o conteúdo ainda não foi aprovado).
// Ficam em <MEDIA_DIR>/_pedidos/<id>/ e o server-app.js responde 404 para /media/_pedidos (docs/patrocinado.md, PT4).
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { mediaDir } from "../../server-paths.mjs";
import { storeUpload } from "~/lib/robot/media.server";
import { MAX_IMAGEM_BYTES } from "./config";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
export const NOME_ARQUIVO = /^[a-z0-9-]+\.webp$/;

const pasta = (id: number) => join(mediaDir(), "_pedidos", String(id));

type SharpFn = (input: Buffer) => {
  rotate(): ReturnType<SharpFn>;
  resize(o: { width: number; withoutEnlargement: boolean }): ReturnType<SharpFn>;
  webp(o: { quality: number }): ReturnType<SharpFn>;
  toBuffer(o: { resolveWithObject: true }): Promise<{ data: Buffer; info: { width: number; height: number } }>;
};
let sharpP: Promise<SharpFn | null> | undefined;
const loadSharp = () => (sharpP ??= import("sharp").then((m) => (m.default ?? m) as unknown as SharpFn).catch(() => null));

/** Valida e converte para WebP (até 1600 px). Também "limpa" arquivo malicioso: só sai o que o sharp consegue ler. */
export async function guardarImagem(id: number, file: File): Promise<{ file: string; w: number; h: number } | { erro: string }> {
  if (!TIPOS.includes(file.type)) return { erro: `"${file.name}" não é JPG, PNG ou WEBP.` };
  if (file.size > MAX_IMAGEM_BYTES) return { erro: `"${file.name}" passa de 5 MB.` };
  const sharp = await loadSharp();
  if (!sharp) return { erro: "Não foi possível processar imagens agora. Tente de novo em alguns minutos." };
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const out = await sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    const nome = `${randomBytes(6).toString("hex")}.webp`; // o nome sem ".webp" é o id da imagem no texto ([imagem:id])
    await mkdir(pasta(id), { recursive: true });
    await writeFile(join(pasta(id), nome), out.data);
    return { file: nome, w: out.info.width, h: out.info.height };
  } catch {
    return { erro: `Não conseguimos ler "${file.name}". Envie outra imagem.` };
  }
}

export async function lerImagem(id: number, nome: string): Promise<Buffer | null> {
  if (!NOME_ARQUIVO.test(nome)) return null;
  return readFile(join(pasta(id), nome)).catch(() => null);
}

export async function apagarImagem(id: number, nome: string) {
  if (NOME_ARQUIVO.test(nome)) await rm(join(pasta(id), nome), { force: true });
}

export async function apagarPasta(id: number) {
  await rm(pasta(id), { recursive: true, force: true });
}

/** Na publicação: copia para o /media público (nome novo) e devolve o endereço. */
export async function publicarImagem(id: number, nome: string, slug: string) {
  const buf = await lerImagem(id, nome);
  if (!buf) return null;
  return storeUpload(buf, "image/webp", `patrocinado-${slug}`.slice(0, 80));
}

export { urlAdmin, urlCliente } from "./enderecos";
