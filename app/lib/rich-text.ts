// Regras do texto rico das matérias, usadas pelo site (BodyBlock) e pelo editor visual do painel (app/editor).
// Mudar aqui muda os dois. As regexes têm a flag "g": usar com matchAll (ou recriar com new RegExp) para não herdar lastIndex.

/** Link no formato [texto](url). */
export const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** **negrito** (grupo 1) ou *itálico* (grupo 2), só no texto fora dos links. */
export const ESTILO = /\*\*([^*\n]+?)\*\*|(?<![\w*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\w*])/g;

/** Parágrafo "Leia também: ..." (vira o bloco destacado do site). */
export const LEIA_TAMBEM = /^Leia também:\s*(.+)$/;
