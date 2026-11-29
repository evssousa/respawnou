// Envio de imagem do editor visual (mesma rota do botão de capa: POST /admin/upload → WebP em /media).
import { MAX_BYTES, ROTA_UPLOAD, TIPOS_IMAGEM } from "./config";

export function checarArquivo(f: File): string | null {
  if (!TIPOS_IMAGEM.includes(f.type)) return `"${f.name}" não é JPG, PNG, WEBP, AVIF ou GIF.`;
  if (f.size > MAX_BYTES) return `"${f.name}" passa de 10 MB.`;
  return null;
}

export async function enviarImagem(arquivo: File, nome: string): Promise<{ src: string; width: number; height: number }> {
  const erro = checarArquivo(arquivo);
  if (erro) throw new Error(erro);
  const fd = new FormData();
  fd.append("file", arquivo);
  fd.append("name", nome || "imagem");
  const r = await fetch(ROTA_UPLOAD, { method: "POST", body: fd });
  const j = (await r.json().catch(() => ({}))) as { src?: string; width?: number; height?: number; error?: string };
  if (!r.ok || !j.src) throw new Error(j.error || `erro ${r.status}`);
  return { src: j.src, width: j.width ?? 0, height: j.height ?? 0 };
}

/** Abre o seletor de arquivos do sistema e devolve os escolhidos. */
export function escolherArquivos(multiplo: boolean): Promise<File[]> {
  return new Promise((ok) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = TIPOS_IMAGEM.join(",");
    input.multiple = multiplo;
    input.onchange = () => ok([...(input.files ?? [])]);
    input.click();
  });
}
