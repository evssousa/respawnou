// Teste puro da linha do tempo do vídeo horizontal (docs/video-horizontal.md, VH0.2):
// npx tsx --tsconfig tsconfig.json scripts/video/testes/horizontal.teste.ts → "ok".
import assert from "node:assert";
import { readFileSync } from "node:fs";
import type { RoteiroLongo } from "../../../app/video/longo/roteiro-longo";
import { validarRoteiroLongo } from "../../../app/video/longo/roteiro-longo";
import { capitulos, comandoAudioLongo, comandoCorteH, comandoMusicaFaixa, tempoDeTrailer, FPS_H, LONGO, ordemPartes, planoLongo, segmentosTrilho, type DuracoesVoz } from "../horizontal";

const r = JSON.parse(readFileSync("scripts/video/fixtures/resumo-exemplo.json", "utf8")) as RoteiroLongo;
assert.deepEqual(validarRoteiroLongo(r), [], "roteiro de exemplo válido");
const d: DuracoesVoz = { gancho: 7, blocos: r.blocos.map((b) => ({ rotulo: 0.8, gancho: 4, cenas: b.cenas.map(() => 8) })), previas: [3], fechamento: 4 };

for (const respiro of [true, false]) {
  const p = planoLongo(r, d, { respiro });
  // (a) soma das partes = total, e cada parte com duração inteira em quadros
  const soma = p.partes.reduce((a, x) => a + x.dur, 0);
  assert.ok(Math.abs(soma - p.total) < 1 / FPS_H, "soma = total");
  for (const x of p.partes) assert.ok(Math.abs(x.dur * FPS_H - Math.round(x.dur * FPS_H)) < 1e-6, "parte em quadros inteiros");
  for (const x of p.partes) {
    // visuais cobrem a parte sem buraco nem sobreposição; nenhum passa do máximo
    let t = 0;
    for (const v of x.visuais) {
      assert.ok(Math.abs(v.ini - t) < 1e-6, `${x.tipo}: visual sem buraco`);
      if (v.tipo === "trailer" || v.tipo === "imagem") assert.ok(v.dur <= LONGO.visualMaxS + 1e-6, `${x.tipo}: visual de ${v.dur} s`);
      t += v.dur;
    }
    assert.ok(Math.abs(t - x.dur) < 0.04, `${x.tipo}: visuais somam a parte (${t} x ${x.dur})`);
    if (x.tipo === "bloco") {
      // (c) bloco começa com trailer; nunca 2 imagens seguidas; cartões depois do número
      assert.equal(x.visuais[0].tipo, "trailer");
      x.visuais.forEach((v, i) => assert.ok(!(v.tipo === "imagem" && x.visuais[i - 1]?.tipo === "imagem" && x.visuais[i - 1].ordem === v.ordem), "sem a mesma imagem 2 vezes seguidas"));
      for (const c of x.cartoes) assert.ok(c.ini >= LONGO.numeroS - 1e-6, "cartão depois do número");
      assert.ok(x.cartoes.length <= 2);
      assert.ok(x.vozes.find((v) => v.id.endsWith("-gancho"))!.ini >= LONGO.numeroS - 1e-6, "fala começa depois do número");
      assert.equal(!!x.respiro, respiro);
    }
  }
}
// (d) prévias: a do roteiro sai depois do 1º bloco; nenhuma depois do último
const ordem = ordemPartes(r).map((x) => x.tipo);
assert.deepEqual(ordem, ["gancho", "vinheta", "bloco", "previa", "bloco", "bloco", "fechamento", "telaFinal"]);
assert.ok(!ordemPartes({ ...r, previas: [{ depoisDoBloco: 2, fala: "x" }] }).some((x) => x.tipo === "previa"), "sem prévia depois do último bloco");
// (e) capítulos: 1º em 0, cada um com 10 s ou mais, no mínimo 3
const p = planoLongo(r, d, { respiro: true });
const caps = capitulos(r, p);
assert.equal(caps[0].t, 0);
assert.ok(caps.length >= 3);
caps.forEach((c, i) => assert.ok((caps[i + 1]?.t ?? p.total) - c.t >= 10, `capítulo ${c.rotulo} com 10 s ou mais`));
const segs = segmentosTrilho(caps, p.total);
assert.equal(segs.length, caps.length);
assert.ok(segs.every((s) => s.w > 0 && s.x + s.w <= 1920));
// (f) cortes com os mesmos parâmetros (juntam sem recodificar)
const a = comandoCorteH({ arquivo: "t.mp4", ss: 3, dur: 4, saida: "a.mp4", leve: false });
const b = comandoCorteH({ arquivo: "t.mp4", ss: 9, dur: 2, saida: "b.mp4", leve: false });
const sem = (x: string[]) => x.filter((v, i) => !["-ss", "-frames:v"].includes(x[i - 1] ?? "") && !v.endsWith(".mp4") && v !== x[x.indexOf("-ss") + 1]);
assert.deepEqual(sem(a), sem(b));
// (g) teto de trailer: no vídeo inteiro, até 40%
for (const resp of [true, false]) {
  const tt = tempoDeTrailer(planoLongo(r, d, { respiro: resp }));
  assert.ok(tt.fracao <= 0.4, `trailer em ${(tt.fracao * 100).toFixed(0)}% do vídeo`);
}

// Mistura de áudio (música audível e sem estourar): níveis por LUFS, abaixamento leve sem ganho extra, limitador no fim.
{
  const mix = (v: number) => comandoAudioLongo({ voz: "v.wav", musica: "m.wav", efeitos: "e.wav", volumeMusica: v, razao: 5, total: 100, saida: "o.wav" }).join(" ");
  const media = mix(0.6);
  assert.ok(/loudnorm=I=-16:TP=-2/.test(media), "voz a -16 LUFS");
  assert.ok(/\[1:a\]loudnorm=I=-24(\.0)?:TP=-4/.test(media), "música média a -24 LUFS");
  assert.ok(/makeup=1/.test(media) && /ratio=2:/.test(media), "abaixamento leve, sem ganho de compensação extra");
  assert.ok(/\[2:a\]volume=0\.5/.test(media), "efeitos 6 dB abaixo");
  assert.ok(/alimiter=limit=0\.89/.test(media), "limitador no fim");
  assert.ok(/I=-30/.test(mix(0.3)) && /I=-20.5/.test(mix(0.9)), "baixa -30 e alta -20,5 LUFS");
}
// Faixa real do dono: em loop, do começo ao fim do vídeo, com fade.
{
  const a = comandoMusicaFaixa("/m/faixa.mp3", 120, "musica.wav");
  assert.ok(a.includes("-stream_loop") && a[a.indexOf("-stream_loop") + 1] === "-1");
  assert.ok(a.includes("/m/faixa.mp3") && a.includes("120.000") || a.includes("120"));
  assert.ok(a.join(" ").includes("afade=t=out:st=117"));
}
console.log("ok");
