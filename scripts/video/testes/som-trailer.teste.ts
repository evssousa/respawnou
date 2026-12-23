// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste puro do som do trailer no vertical: npx tsx scripts/video/testes/som-trailer.teste.ts
import assert from "node:assert";
import { montar, type PlanoMontagem } from "../ffmpeg";
import { ganhoEm } from "../horizontal-tv";
import { curvasSomTrailer, intervalosDasPalavras, janelasDosTrechos } from "../som-trailer";

// Pausas curtas entre palavras não separam a fala; uma pausa de 2 s separa.
assert.deepEqual(intervalosDasPalavras([{ ini: 0.5, fim: 1 }, { ini: 1.2, fim: 2 }, { ini: 4, fim: 5 }]), [[0.5, 2], [4, 5]]);
// Cortes seguidos do trailer viram uma janela só.
assert.deepEqual(janelasDosTrechos([{ ini: 0, dur: 3 }, { ini: 3, dur: 2 }, { ini: 8, dur: 1 }]), [[0, 5], [8, 9]]);

const c = curvasSomTrailer({ palavras: [{ ini: 1, fim: 6 }, { ini: 9, fim: 12 }], trechos: [{ ini: 0, dur: 13 }], total: 16 });
const baixo = Math.pow(10, -18 / 20);
assert.ok(Math.abs(ganhoEm(c.trailer, 3) - baixo) < 0.01, "trailer baixo enquanto o locutor fala");
assert.ok(ganhoEm(c.trailer, 7.8) > 0.9, "trailer sobe na pausa de 3 s");
assert.ok(ganhoEm(c.musica, 5) < 0.01, "sem música onde há trailer");
assert.ok(ganhoEm(c.musica, 15) > 0.99, "música volta no fechamento (sem trailer)");

// A mistura da montagem ganha a entrada do trailer e soma 4 faixas (voz, música, efeitos, trailer).
const plano: PlanoMontagem = {
  clips: [],
  fechamento: { ini: 13, dur: 3 },
  total: 16,
  fimAbertura: 2,
  etapa: 2,
  arq: { molduraTopo: "t.png", molduraBase: "b.png", abertura: "a.png", fechamento: "f.png", audio: "voz.mp3", legenda: "l.ass", saida: "s.mp4" },
  trilha: { arquivo: "trilha.wav", bpm: 100 },
  efeitos: { arquivo: "efeitos.wav", volume: 0.45 },
  somTrailer: { arquivo: "trailer-som.wav", pontos: c.trailer, musica: c.musica },
};
const m = montar(plano);
assert.ok(m.args.includes("trailer-som.wav"), "entrada do som do trailer");
assert.ok(/amix=inputs=4/.test(m.filtro), "voz + música + efeitos + trailer");
assert.ok(/\[trl\]/.test(m.filtro) && /eval=frame,apad=pad_dur=3\[mus\]/.test(m.filtro), "curvas do trailer e da música");
// Sem trailer, a mistura fica como antes.
const sem = montar({ ...plano, somTrailer: undefined });
assert.ok(/amix=inputs=3/.test(sem.filtro) && !sem.args.includes("trailer-som.wav"));

console.log("som-trailer ok");
