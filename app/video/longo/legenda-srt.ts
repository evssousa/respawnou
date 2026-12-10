// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Legenda fechada (.srt) do vídeo no estilo TV (docs/video-formato-tv.md): o vídeo sai sem legenda queimada; o dono sobe este
// arquivo no YouTube Studio e o espectador liga se quiser. Puro: recebe as palavras com tempo (segundos, tempo do vídeo).
import type { Palavra } from "../../../scripts/video/ass";

const dois = (n: number) => String(n).padStart(2, "0");
/** "00:01:02,345" */
export function tempoSrt(s: number): string {
  const ms = Math.max(0, Math.round(s * 1000));
  return `${dois(Math.floor(ms / 3_600_000))}:${dois(Math.floor(ms / 60_000) % 60)}:${dois(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`;
}

/**
 * Agrupa as palavras em legendas de até `maxCaracteres` e `maxS`, quebrando também depois de pontuação final e de pausa maior
 * que 0,6 s. Cada legenda fica na tela até a última palavra dela (e no mínimo 0,8 s, sem passar da próxima).
 */
export function srtDasPalavras(palavras: Palavra[], o: { maxCaracteres?: number; maxS?: number } = {}): string {
  const maxC = o.maxCaracteres ?? 42;
  const maxS = o.maxS ?? 4;
  const grupos: Palavra[][] = [];
  let atual: Palavra[] = [];
  const texto = (g: Palavra[]) => g.map((w) => w.texto).join(" ");
  for (const w of [...palavras].sort((a, b) => a.ini - b.ini)) {
    const ult = atual[atual.length - 1];
    const estoura = atual.length && (texto([...atual, w]).length > maxC || w.fim - atual[0].ini > maxS || w.ini - ult.fim > 0.6);
    if (estoura) {
      grupos.push(atual);
      atual = [];
    }
    atual.push(w);
    if (/[.!?…]$/.test(w.texto)) {
      grupos.push(atual);
      atual = [];
    }
  }
  if (atual.length) grupos.push(atual);
  return grupos
    .map((g, i) => {
      const ini = g[0].ini;
      const proximo = grupos[i + 1]?.[0].ini ?? Infinity;
      const fim = Math.min(Math.max(g[g.length - 1].fim, ini + 0.8), proximo - 0.02);
      return `${i + 1}\n${tempoSrt(ini)} --> ${tempoSrt(Math.max(fim, ini + 0.2))}\n${texto(g)}\n`;
    })
    .join("\n");
}
