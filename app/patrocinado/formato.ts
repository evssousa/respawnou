// Formatação do texto do cliente (serve no navegador, para a prévia, e no servidor, para o rascunho).
// O mesmo estilo do editor do painel (app/lib/admin/body-text.ts):
//   **negrito**  *itálico*  ## Intertítulo  ### Subtítulo  - item de lista  > citação
//   [imagem 2] sozinho numa linha = a 2ª imagem enviada naquele ponto (a 1ª é sempre a capa).
// O título da matéria já é o H1 da página: "# " no texto vira intertítulo. Links e imagens só pelos campos próprios
// (para valer o limite do pacote): [texto](url) e ![..](..) colados no texto viram texto simples.
import { textToBlocks } from "~/lib/admin/body-text";
import type { Block } from "~/lib/types";

export const MARCA_IMAGEM = /^\[imagem (\d+)\]$/i;
export const marcaImagem = (n: number) => `[imagem ${n}]`;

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

/** Números das imagens citadas no texto com [imagem N]. */
export function imagensCitadas(texto: string): number[] {
  return [...texto.matchAll(/^\s*\[imagem (\d+)\]\s*$/gim)].map((m) => Number(m[1]));
}

/**
 * Texto → blocos. imagem(n) devolve o bloco da n-ésima imagem (2, 3...) ou null. As imagens extras que o texto não
 * citou entram depois dos parágrafos 2, 4, 6...; o que sobrar vai para o fim.
 */
export function textoParaBlocos(texto: string, totalImagens: number, imagem: (n: number) => Block | null): Block[] {
  const base = textToBlocks(limparTexto(texto));
  const citadas = new Set<number>();
  const corpo: Block[] = [];
  for (const b of base) {
    if (b.type === "h2" || b.type === "h3") b.text = b.text.replace(/\*+/g, ""); // título não leva negrito/itálico
    const m =b.type === "p" ? b.text.trim().match(MARCA_IMAGEM) : null;
    if (m) {
      const n = Number(m[1]);
      const img = n >= 2 && n <= totalImagens && !citadas.has(n) ? imagem(n) : null;
      if (img) {
        corpo.push(img);
        citadas.add(n);
      }
      continue;
    }
    corpo.push(b);
  }
  const restantes = Array.from({ length: Math.max(0, totalImagens - 1) }, (_, i) => i + 2).filter((n) => !citadas.has(n));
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
  for (const n of restantes) {
    const img = imagem(n);
    if (img) final.push(img);
  }
  return final;
}
