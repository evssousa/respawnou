// Formatação do texto do cliente (serve no navegador, para a prévia, e no servidor, para o rascunho).
// O mesmo estilo do editor do painel (app/lib/admin/body-text.ts):
//   **negrito**  *itálico*  ## Intertítulo  ### Subtítulo  - item de lista  > citação
//   [imagem:ID] sozinho numa linha = aquela imagem enviada naquele ponto (ID = nome do arquivo sem ".webp"; o botão
//   "Colocar no texto" escreve isso). O formato antigo [imagem N] (N = posição) ainda vale.
// O título da matéria já é o H1 da página: "# " no texto vira intertítulo. Links e imagens só pelos campos próprios
// (para valer o limite do pacote): [texto](url) e ![..](..) colados no texto viram texto simples.
import { textToBlocks } from "~/lib/admin/body-text";
import type { Block } from "~/lib/types";

const MARCA = /^\[imagem[:\s]\s*([a-z0-9]+)\]$/i;
export const idDaImagem = (file: string) => file.replace(/\.webp$/, "");
export const marcaImagem = (file: string) => `[imagem:${idDaImagem(file)}]`;

/** Limpa o que o cliente não pode usar e padroniza os títulos. */
export function limparTexto(texto: string): string {
  return texto
    .replace(/\r/g, "")
    .replace(/^\s*#\s+/gm, "## ")
    .replace(/^\s*#{4,}\s+/gm, "### ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]\n]+)\]\((?:https?:)?[^)\s]*\)/g, "$1")
    .replace(/^@video\(.*$/gm, "")
    .trim();
}

/** Tira do texto as marcas de uma imagem (quando ela é removida). */
export const tirarMarca = (texto: string, file: string) =>
  texto.replace(new RegExp(`\\n*^[ \\t]*\\[imagem:${idDaImagem(file)}\\][ \\t]*$`, "gim"), "").replace(/^\n+/, "");

/**
 * Texto → blocos. ids = imagens na ordem do pedido (a 1ª é a capa); imagem(id) devolve o bloco ou null.
 * As imagens que o texto não posicionou (fora a capa) entram depois dos parágrafos 2, 4, 6...; o resto vai para o fim.
 */
export function textoParaBlocos(texto: string, ids: string[], imagem: (id: string) => Block | null): Block[] {
  const base = textToBlocks(limparTexto(texto));
  const usadas = new Set<string>();
  const corpo: Block[] = [];
  for (const b of base) {
    if (b.type === "h2" || b.type === "h3") b.text = b.text.replace(/\*+/g, ""); // título não leva negrito/itálico
    const m = b.type === "p" ? b.text.trim().match(MARCA) : null;
    if (m) {
      const chave = m[1].toLowerCase();
      const id = /^\d{1,2}$/.test(chave) ? ids[Number(chave) - 1] : ids.find((x) => x.toLowerCase() === chave);
      const img = id && !usadas.has(id) ? imagem(id) : null;
      if (img && id) {
        corpo.push(img);
        usadas.add(id);
      }
      continue;
    }
    corpo.push(b);
  }
  const restantes = ids.slice(1).filter((id) => !usadas.has(id));
  if (!restantes.length) return corpo;
  const final: Block[] = [];
  let paragrafos = 0;
  for (const b of corpo) {
    final.push(b);
    if (b.type === "p" && ++paragrafos % 2 === 0 && restantes.length) {
      const img = imagem(restantes.shift()!);
      if (img) final.push(img);
    }
  }
  for (const id of restantes) {
    const img = imagem(id);
    if (img) final.push(img);
  }
  return final;
}

/** Imagens que o texto posiciona (para mostrar "no texto" na grade). */
export function idsNoTexto(texto: string, ids: string[]): Set<string> {
  const out = new Set<string>();
  for (const m of texto.matchAll(/^\s*\[imagem[:\s]\s*([a-z0-9]+)\]\s*$/gim)) {
    const chave = m[1].toLowerCase();
    const id = /^\d{1,2}$/.test(chave) ? ids[Number(chave) - 1] : ids.find((x) => x.toLowerCase() === chave);
    if (id) out.add(id);
  }
  return out;
}
