// NÚCLEO (copiar igual para outro site)
// Título da miniatura do YouTube em no máximo 2 linhas, puro (sem satori): como as palavras se dividem e o tamanho da letra.

export interface PalavraDaLinha {
  texto: string;
  /** Posição da palavra na lista original (o destaque em verde é por posição). */
  indice: number;
}

/**
 * Divide as palavras em no máximo 2 linhas, equilibrando o comprimento: 1 palavra = 1 linha; 2 palavras = 1 por linha; 3 ou 4
 * = o corte que deixa a linha mais longa a menor possível. Mais de 4 palavras: só as 4 primeiras.
 */
export function linhasDaMiniatura(palavras: string[]): PalavraDaLinha[][] {
  const w = palavras.map((texto, indice) => ({ texto: texto.trim(), indice })).filter((p) => p.texto).slice(0, 4);
  if (w.length <= 1) return w.length ? [w] : [];
  if (w.length === 2) return [[w[0]], [w[1]]];
  const comp = (xs: PalavraDaLinha[]) => xs.reduce((a, p) => a + p.texto.length, 0) + Math.max(0, xs.length - 1);
  let melhor = 1;
  let menor = Infinity;
  for (let k = 1; k < w.length; k++) {
    const m = Math.max(comp(w.slice(0, k)), comp(w.slice(k)));
    if (m < menor - 0.001) {
      menor = m;
      melhor = k;
    }
  }
  return [w.slice(0, melhor), w.slice(melhor)];
}

/** Tamanho da letra (Anton) para a linha mais longa caber em `larguraMax` px: entre `min` e `max`. */
export function tamanhoDoTitulo(linhas: PalavraDaLinha[][], larguraMax = 1080, min = 104, max = 196): number {
  const maior = Math.max(1, ...linhas.map((l) => l.reduce((a, p) => a + p.texto.length, 0) + Math.max(0, l.length - 1) * 0.5));
  return Math.max(min, Math.min(max, Math.floor(larguraMax / (maior * 0.5))));
}
