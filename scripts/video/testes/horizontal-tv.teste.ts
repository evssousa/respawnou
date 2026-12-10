// Teste puro do estilo TV (docs/video-formato-tv.md, TV2 e TV3):
// npx tsx --tsconfig tsconfig.json scripts/video/testes/horizontal-tv.teste.ts → "ok".
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { falasComId } from "../../../app/video/longo/cortes";
import type { RoteiroLongo } from "../../../app/video/longo/roteiro-longo";
import { srtDasPalavras, tempoSrt } from "../../../app/video/longo/legenda-srt";
import { FPS_H } from "../horizontal";
import { cartaoAutomatico, capitulosTV, comandoAudioTV, comandoTrailerGlobal, cortesContinuos, dataCurta, envelopeTrailer, expressaoGanho, ganhoDoTrailer, ganhoEm, intervalosDeVoz, lerLufs, lerPretos, evitarPreto, fimUtil, planoTV, TV, trailerMudo, type DuracoesVozTV, type TrailerInfo } from "../horizontal-tv";

const r = JSON.parse(readFileSync("scripts/video/fixtures/resumo-tv-exemplo.json", "utf8")) as RoteiroLongo;
const trailers: TrailerInfo[] = [
  { dur: 90, pts: [10, 20, 30, 45, 60, 75], temAudio: true, lufs: -22 },
  { dur: 60, pts: [8, 15, 25, 40, 50], temAudio: true, lufs: -16 },
  { dur: 90, pts: [6, 12, 33, 52, 70], temAudio: true, lufs: -30 },
];
const d: DuracoesVozTV = { gancho: 9, desfile: 8, nomesDesfile: [3.2, 4.8, 6.6], blocos: r.blocos.map(() => ({ gancho: 5, cenas: [6, 7, 6] })), fechamento: 9 };
const opc = { fracaoVozMin: 0.6, pausaMaxS: 10 };
const p = planoTV(r, d, trailers, opc);

// (a) soma das partes = total, em quadros inteiros
assert.ok(Math.abs(p.partes.reduce((a, x) => a + x.dur, 0) - p.total) < 1 / FPS_H, "soma = total");
for (const x of p.partes) assert.ok(Math.abs(x.dur * FPS_H - Math.round(x.dur * FPS_H)) < 1e-6, "parte em quadros inteiros");
// (b) ordem, sem prévia
assert.deepEqual(p.partes.map((x) => x.tipo), ["sting", "gancho", "desfile", "vinheta", "bloco", "bloco", "bloco", "fechamento", "telaFinal"]);
// visuais cobrem cada parte sem buraco
for (const x of p.partes) {
  let t = 0;
  for (const v of x.visuais) {
    assert.ok(Math.abs(v.ini - t) < 1e-6, `${x.tipo}: visual sem buraco`);
    t += v.dur;
  }
  assert.ok(Math.abs(t - x.dur) < 0.04, `${x.tipo}: visuais somam a parte (${t} x ${x.dur})`);
}
// (c) desfile: um visual por bloco, na ordem, cada um com pelo menos 1,2 s
const desfile = p.partes.find((x) => x.tipo === "desfile")!;
assert.deepEqual(desfile.visuais.map((v) => v.bloco), [0, 1, 2]);
for (const v of desfile.visuais) assert.ok(v.dur >= TV.desfileMinS - 1e-6, `desfile: trecho de ${v.dur}`);
// a troca acontece antes de a voz dizer o nome
assert.ok(Math.abs(desfile.visuais[1].ini - (0.2 + 4.8 - TV.desfileAntecipaS)) < 1e-6);
// (d, e, f) blocos: começa e termina só com trailer, sem silêncio longo, voz cobre a fração mínima
const blocos = p.partes.filter((x) => x.tipo === "bloco");
for (const b of blocos) {
  const prim = Math.min(...b.vozes.map((v) => v.ini));
  const fimVoz = Math.max(...b.vozes.map((v) => v.ini + v.dur));
  assert.ok(prim >= 1.2 - 1e-6, `bloco ${b.bloco}: abre com ${prim} s só de trailer`);
  assert.ok(b.dur - fimVoz >= 2.5 - 1e-6, `bloco ${b.bloco}: fecha com ${b.dur - fimVoz} s só de trailer`);
  assert.ok(b.dur - fimVoz <= opc.pausaMaxS + 1e-6);
  const falado = b.vozes.reduce((a, v) => a + v.dur, 0);
  assert.ok(falado / b.dur >= opc.fracaoVozMin - 0.02, `bloco ${b.bloco}: voz ${(falado / b.dur).toFixed(2)}`);
  const ordenadas = [...b.vozes].sort((x, y) => x.ini - y.ini);
  for (let i = 1; i < ordenadas.length; i++) assert.ok(ordenadas[i].ini - (ordenadas[i - 1].ini + ordenadas[i - 1].dur) <= opc.pausaMaxS + 1e-6, "pausa longa demais");
  // sem o rótulo falado, os ids das falas são os mesmos do clássico
  assert.ok(b.vozes.every((v) => /^b\d+-(gancho|c\d+)$/.test(v.id)));
  assert.ok(b.janelas?.faixa && b.janelas.faixa[1] - b.janelas.faixa[0] >= 3.5, "faixa do nome");
}
// (g) todo visual de trailer cabe no arquivo
for (const x of p.partes) for (const v of x.visuais) if (v.tipo === "trailer") assert.ok(v.ss! >= 0 && v.ss! + v.dur <= trailers[v.bloco].dur + 1e-6, `${x.tipo}: ss ${v.ss} + ${v.dur} passa de ${trailers[v.bloco].dur}`);
// (h) bloco sem trailer vira imagens
const sem = planoTV(r, d, [trailers[0], { dur: 0, pts: [], temAudio: false, lufs: null }, trailers[2]], opc);
assert.ok(sem.partes.filter((x) => x.tipo === "bloco")[1].visuais.every((v) => v.tipo === "imagem"), "sem trailer = imagens");
// (i) capítulos sem "#"
const caps = capitulosTV(r, p);
assert.equal(caps[0].t, 0);
assert.ok(caps.every((c) => !c.rotulo.includes("#")));
assert.equal(caps[caps.length - 1].rotulo, "Fechamento");
// blocos curtos demais não esticam: com muita voz o teto não mexe nas pausas
assert.ok(blocos[0].dur > 25);

// cortes contínuos: trailer curto recomeça num ponto depois do começo, sem passar do arquivo
const cc = cortesContinuos({ dur: 20, pts: [5, 9], temAudio: true, lufs: -20 }, 50, 8);
assert.ok(cc.length >= 2 && Math.abs(cc.reduce((a, c) => a + c.dur, 0) - 50) < 1e-6);
for (const c of cc) assert.ok(c.ss + c.dur <= 20 + 1e-6);

// fechamento: o trailer não sobe antes do fim da parte (nenhuma troca de visual com o som alto)
const fech = p.partes.find((x) => x.tipo === "fechamento")!;
const ivs = intervalosDeVoz(p);
assert.ok(ivs.some(([, b]) => Math.abs(b - (fech.ini + fech.dur)) < 1e-6), "voz do fechamento vai até o fim da parte");
const envF = envelopeTrailer(ivs, p.total, -18);
for (let t = fech.ini + 0.5; t < fech.ini + fech.dur - 0.01; t += 0.5) assert.ok(ganhoEm(envF, t) < 0.2, `fechamento com som alto em t=${t}`);
assert.ok(fech.dur - Math.max(...fech.vozes.map((v) => v.ini + v.dur)) <= 0.31, "fechamento termina logo depois da fala");
// sem repetir cena no fim: os trechos do fechamento e da tela final não se sobrepõem entre si nem aos do mesmo trailer já usados antes
{
  const usadosAntes: Record<number, [number, number][]> = {};
  for (const x of p.partes) {
    if (x.tipo === "fechamento" || x.tipo === "telaFinal") {
      for (const v of x.visuais) {
        if (v.tipo !== "trailer") continue;
        const a = v.ss!;
        const b = v.ss! + v.dur;
        const sobrepoe = (usadosAntes[v.bloco] ?? []).some(([c, e]) => Math.min(b, e) - Math.max(a, c) > 0.2);
        assert.ok(!sobrepoe, `${x.tipo}: repete cena do trailer ${v.bloco} (${a.toFixed(1)}–${b.toFixed(1)})`);
      }
      // fechamento: cada jogo no máximo uma vez
      if (x.tipo === "fechamento") assert.equal(new Set(x.visuais.map((v) => v.bloco)).size, x.visuais.length, "fechamento repete jogo");
    }
    for (const v of x.visuais) if ((v.tipo === "trailer" || v.tipo === "dividido") && v.ss !== undefined) (usadosAntes[v.bloco] ??= []).push([v.ss, v.ss + v.dur]);
  }
}
// tela dividida: uma por bloco, dentro de uma fala que não é a última, com o cartão certo; o trailer continua do mesmo ponto
for (const b of blocos) {
  const dv = b.visuais.filter((v) => v.tipo === "dividido");
  assert.equal(dv.length, 1, `bloco ${b.bloco}: uma tela dividida`);
  assert.equal(b.cartoes.length, 1);
  assert.ok(dv[0].dur >= TV.divididoMinS - 1e-6 && dv[0].dur <= TV.divididoMaxS + 1e-6);
  const ultima = b.vozes[b.vozes.length - 1];
  assert.ok(dv[0].ini + dv[0].dur <= ultima.ini + 1e-6, "dividido antes da última fala (nela entram os selos)");
  const f = b.vozes.find((v) => v.ini <= dv[0].ini + 1e-6 && v.ini + v.dur >= dv[0].ini + dv[0].dur - 1e-6);
  assert.ok(f, "dividido dentro de uma fala");
  // continuidade do trailer: o visual seguinte retoma de onde o dividido parou
  const k = b.visuais.indexOf(dv[0]);
  const seg = b.visuais[k + 1];
  if (seg && seg.tipo === "trailer" && seg.bloco === dv[0].bloco && Math.abs(seg.ss! - (dv[0].ss! + dv[0].dur)) > 1e-6) assert.ok(seg.ss! < dv[0].ss!, "retoma de onde parou");
}
assert.ok(planoTV(r, d, trailers, { ...opc, dividido: false }).partes.every((x) => x.visuais.every((v) => v.tipo !== "dividido")), "dividido desligável");
assert.equal(cartaoAutomatico({ fatos: { status: { valor: "confirmado", fonte: "x" } } }), "status");
assert.equal(cartaoAutomatico({ fatos: { jogo: "x" } }), null);
// (TV3 a) intervalos a menos de juntarS viram um só
const v = intervalosDeVoz({ total: 30, partes: [{ tipo: "bloco", ini: 0, dur: 30, vozes: [{ id: "a", texto: "", ini: 2, dur: 3 }, { id: "b", texto: "", ini: 5.8, dur: 2 }, { id: "c", texto: "", ini: 12, dur: 3 }], visuais: [], cartoes: [] }] });
assert.deepEqual(v, [[2, 7.8], [12, 15]]);
// (b) ganho 1 longe da voz, baixo no meio da fala, rampas de 0,5–0,6 s
const env = envelopeTrailer(v, 30, -18);
const baixo = Math.pow(10, -18 / 20);
assert.equal(ganhoEm(env, 0.5), 1);
assert.ok(Math.abs(ganhoEm(env, 5) - baixo) < 1e-3);
assert.equal(ganhoEm(env, 10), 1);
assert.ok(ganhoEm(env, 1.7) < 1 && ganhoEm(env, 1.7) > baixo, "rampa de descida");
assert.ok(Math.abs(ganhoEm(env, 8.2) - (baixo + (1 - baixo) * (8.2 - 7.9) / 0.6)) < 0.01, "rampa de subida");
for (let i = 1; i < env.length; i++) assert.ok(env[i].t > env[i - 1].t, "pontos crescentes");
// (c) a expressão do ffmpeg avaliada em JS bate com a curva
const expr = expressaoGanho(env);
const aval = new Function("t", "gte", "lt", `return ${expr}`) as (t: number, g: (a: number, b: number) => number, l: (a: number, b: number) => number) => number;
for (const t of [0, 0.5, 1.5, 1.7, 1.96, 2.5, 5, 7.85, 8.2, 8.5, 10, 11.6, 12.5, 14, 15.3, 29.9]) {
  assert.ok(Math.abs(aval(t, (a, b) => (a >= b ? 1 : 0), (a, b) => (a < b ? 1 : 0)) - ganhoEm(env, t)) < 0.01, `expressão em t=${t}`);
}
// ganho por trailer: leva ao nível cheio, limitado a ±12 dB, "baixo" tira mais 6 dB
assert.equal(ganhoDoTrailer(-22, "normal"), 4);
assert.equal(ganhoDoTrailer(-40, undefined), 12);
assert.equal(ganhoDoTrailer(-22, "baixo"), -2);
assert.ok(trailerMudo({ dur: 10, pts: [], temAudio: false, lufs: null }) && trailerMudo({ dur: 10, pts: [], temAudio: true, lufs: -60 }) && !trailerMudo(trailers[0]));
// (d) trecho de áudio e corte da imagem usam o mesmo -ss antes do -i
const tg = comandoTrailerGlobal({ trechos: [{ arquivo: "t.mp4", ss: 12.5, dur: 4, ini: 3, ganhoDb: 4 }], total: 20, saida: "trailer.wav" });
assert.deepEqual(tg.args.slice(tg.args.indexOf("-ss"), tg.args.indexOf("-ss") + 5), ["-ss", "12.500", "-t", "4.000", "-i"]);
assert.ok(tg.script.includes("adelay=3000|3000") && tg.script.includes("afade=t=in:d=0.015"));
// (e) mistura final: sem loudnorm depois do amix, sem sidechain; a curva vai no arquivo de script
const au = comandoAudioTV({ voz: "voz.wav", trailer: "trailer.wav", efeitos: "efeitos.wav", pontos: env, total: 30, saida: "audio.wav" });
assert.ok(!au.script.includes("sidechaincompress"));
assert.ok(au.script.indexOf("loudnorm") < au.script.indexOf("amix"), "loudnorm só na voz, antes da soma");
assert.equal(au.script.match(/loudnorm/g)!.length, 1);
assert.ok(au.script.includes("eval=frame") && au.script.includes("alimiter"));
assert.ok(!au.args.join(" ").includes("gte("), "expressão fora da linha de comando");
// falas do TV: sem rótulo nem prévias, com desfile; ids dos blocos iguais aos do clássico
const ids = falasComId(r, "Obrigado.").map((f) => f.id);
assert.deepEqual(ids.slice(0, 3), ["gancho", "desfile", "b0-gancho"]);
assert.ok(!ids.some((i) => i.includes("rotulo") || i.startsWith("previa")));
const classico = falasComId({ ...r, estilo: undefined }).map((f) => f.id).filter((i) => /^b\d+-(gancho|c\d+)$/.test(i));
assert.deepEqual(ids.filter((i) => /^b\d+-(gancho|c\d+)$/.test(i)), classico);
assert.ok(falasComId(r, "Obrigado.").at(-1)!.texto.endsWith("Obrigado."));
// datas e medição de loudness
assert.equal(dataCurta("12/12", 2026), "12 DEZ");
assert.equal(dataCurta("05/11", 2026), "5 NOV");
assert.equal(dataCurta("05/11/2027", 2026), "5 NOV 2027");
assert.equal(dataCurta("2026-12-12", 2026), "12 DEZ");
assert.equal(dataCurta("sem data", 2026), null);
assert.deepEqual(lerLufs("noise\n  Summary:\n\n  Integrated loudness:\n    I:         -23.4 LUFS\n    Threshold: -33.6 LUFS\n\n  True peak:\n    Peak:       -1.2 dBFS\n"), { lufs: -23.4, pico: -1.2 });
assert.equal(lerLufs("Stream #0:0: Video: h264"), null);
// telas pretas: leitura, começo do corte fora do preto, fim útil antes do cartão final preto
assert.deepEqual(lerPretos("[blackdetect @ 0x1] black_start:12.4 black_end:14.2 black_duration:1.8\n[blackdetect @ 0x1] black_start:88.6", 90), [[12.4, 14.2], [88.6, 90]]);
const tp: TrailerInfo = { dur: 90, pts: [10, 20], temAudio: true, lufs: -20, pretos: [[12.4, 14.2], [86, 90]] };
assert.ok(evitarPreto(tp, 12) >= 14.2 && evitarPreto(tp, 30) === 30);
assert.ok(fimUtil(tp) < 86 && fimUtil({ ...tp, pretos: [] }) === 89.7);
for (const c of cortesContinuos(tp, 40, 60)) assert.ok(c.ss + c.dur <= 86 && !(c.ss < 14.2 && c.ss + 1.5 > 12.4), "corte fora dos pretos");
// legenda .srt
assert.equal(tempoSrt(62.345), "00:01:02,345");
const srt = srtDasPalavras([{ texto: "Olá", ini: 0.2, fim: 0.5 }, { texto: "mundo.", ini: 0.5, fim: 1.1 }, { texto: "Segunda", ini: 1.5, fim: 2 }, { texto: "frase", ini: 2, fim: 2.4 }]);
assert.ok(srt.startsWith("1\n00:00:00,200 --> 00:00:01,100\nOlá mundo.\n") && srt.includes("2\n00:00:01,500 --> 00:00:02,400\nSegunda frase"), srt);
console.log("ok");
