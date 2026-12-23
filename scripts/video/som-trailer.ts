// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Som do trailer no vídeo vertical, do mesmo jeito do horizontal estilo TV: enquanto o trailer está na tela, o som dele toca baixo
// sob a voz e sobe nas pausas do locutor; a música sintetizada sai nesses trechos e volta onde não há trailer (abertura com imagem,
// fechamento). Funções puras: não rodam nada, não leem disco.
import { envelopeTrailer, type PontoGanho, type TrechoAudio } from "./horizontal-tv";

export const SOM_TRAILER = {
  /** Nível do trailer sob a voz (dB abaixo do "cheio"); o mesmo padrão do horizontal. */
  sobVozDb: -18,
  /** Pausas do locutor mais curtas que isso não deixam o trailer subir (não "bombeia" entre palavras). */
  juntarS: 1.3,
  /** Silêncio da música nos trechos com trailer (dB): na prática, sem música. */
  musicaForaDb: -90,
};

/** Intervalos [início, fim] em que o locutor fala; os separados por menos de `juntarS` viram um só. */
export function intervalosDasPalavras(palavras: { ini: number; fim: number }[], juntarS = SOM_TRAILER.juntarS): [number, number][] {
  const out: [number, number][] = [];
  for (const p of [...palavras].sort((a, b) => a.ini - b.ini)) {
    const ult = out[out.length - 1];
    if (ult && p.ini - ult[1] < juntarS) ult[1] = Math.max(ult[1], p.fim);
    else out.push([p.ini, p.fim]);
  }
  return out;
}

/** Trechos do trailer na linha do tempo, juntos quando encostam (cortes seguidos viram uma janela só). */
export function janelasDosTrechos(trechos: Pick<TrechoAudio, "ini" | "dur">[]): [number, number][] {
  const out: [number, number][] = [];
  for (const t of [...trechos].sort((a, b) => a.ini - b.ini)) {
    const ult = out[out.length - 1];
    const fim = t.ini + t.dur;
    if (ult && t.ini <= ult[1] + 0.05) ult[1] = Math.max(ult[1], fim);
    else out.push([t.ini, fim]);
  }
  return out;
}

/** Curvas de ganho: a do trailer (baixo sob a voz, cheio nas pausas) e a da música (some onde há trailer). */
export function curvasSomTrailer(o: { palavras: { ini: number; fim: number }[]; trechos: Pick<TrechoAudio, "ini" | "dur">[]; total: number; sobVozDb?: number }): { trailer: PontoGanho[]; musica: PontoGanho[] } {
  return {
    trailer: envelopeTrailer(intervalosDasPalavras(o.palavras), o.total, o.sobVozDb ?? SOM_TRAILER.sobVozDb),
    musica: envelopeTrailer(janelasDosTrechos(o.trechos), o.total, SOM_TRAILER.musicaForaDb),
  };
}
