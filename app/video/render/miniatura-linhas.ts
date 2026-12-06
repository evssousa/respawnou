// NÚCLEO (copiar igual para outro site)
// Título da miniatura do YouTube em no máximo 2 linhas, puro (sem satori): como as palavras se dividem e o tamanho da letra.

export interface PalavraDaLinha {
  texto: string;
  /** Posição da palavra na lista original (o destaque em verde é por posição). */
  indice: number;
}

/**
 * Divide as palavras em linhas equilibradas: 1 palavra = 1 linha; 2 = 1 por linha; 3 ou 4 = 2 linhas; 5 a 8 = 3 linhas
 * (sempre o corte que deixa a linha mais longa a menor possível). Mais de 8 palavras: só as 8 primeiras.
 */
/** `maximo` = força esse número de linhas (ou uma por palavra, se houver menos): a miniatura B, mais estreita, usa 3. */
export function linhasDaMiniatura(palavras: string[], maximo?: number): PalavraDaLinha[][] {
  const w = palavras.map((texto, indice) => ({ texto: texto.trim(), indice })).filter((p) => p.texto).slice(0, 8);
  if (w.length <= 1) return w.length ? [w] : [];
  if (w.length === 2) return [[w[0]], [w[1]]];
  const comp = (xs: PalavraDaLinha[]) => xs.reduce((a, p) => a + p.texto.length, 0) + Math.max(0, xs.length - 1);
  const dividir = (xs: PalavraDaLinha[], n: number): PalavraDaLinha[][] => {
    if (n === 1) return [xs];
    let melhor: PalavraDaLinha[][] = [];
    let menor = Infinity;
    for (let k = 1; k <= xs.length - n + 1; k++) {
      const linhas = [xs.slice(0, k), ...dividir(xs.slice(k), n - 1)];
      const m = Math.max(...linhas.map(comp));
      if (m < menor - 0.001) {
        menor = m;
        melhor = linhas;
      }
    }
    return melhor;
  };
  return dividir(w, maximo ? Math.min(maximo, w.length) : w.length <= 4 ? 2 : 3);
}

/** Largura aproximada de um texto em "letras comuns": M e W são bem mais largas; I, 1 e pontuação, estreitas. */
const largura = (t: string) => [...t.toUpperCase()].reduce((a, c) => a + (c === "W" ? 1.5 : c === "M" ? 1.3 : /[I1.,:;!'|]/.test(c) ? 0.6 : 1), 0);

/** Tamanho da letra (Anton) para a linha mais longa caber em `larguraMax` px e as linhas na altura: entre `min` e `max`. */
export function tamanhoDoTitulo(linhas: PalavraDaLinha[][], larguraMax = 1150, min = 80, max = 240): number {
  const maior = Math.max(1, ...linhas.map((l) => l.reduce((a, p) => a + largura(p.texto), 0) + Math.max(0, l.length - 1) * 0.5));
  const naAltura = Math.floor(540 / Math.max(1, linhas.length));
  return Math.max(min, Math.min(max, naAltura, Math.floor(larguraMax / (maior * 0.5))));
}
