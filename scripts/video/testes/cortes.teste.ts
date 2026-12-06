// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste dos cortes verticais do longo (VH10): npx tsx --tsconfig tsconfig.json scripts/video/testes/cortes.teste.ts
// O principal: o texto falado (e a chave do cache) de cada parte do bloco no longo é IGUAL ao do corte vertical, então a voz do
// corte sai do cache do longo (0 crédito; só o fechamento do corte é novo).
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { MARCA } from "../../../app/marca";
import { VIDEO } from "../../../app/video/config";
import { chaveDaVoz, textoDaFala, type PacoteVideo } from "../../../app/video/gerador.server";
import { chaveVozLonga } from "../../../app/video/longo/gerador-longo.server";
import { blocosDoCorte, chipDoCorte, ehSerieDeCorte, faladosPorGrupo, falasComId, fatosDoCorte, roteiroDoCorte, serieDoCorte } from "../../../app/video/longo/cortes";
import type { RoteiroLongo } from "../../../app/video/longo/roteiro-longo";
import { fechamentoFinal, partesDoRoteiro } from "../../../app/video/roteiro";

const r = JSON.parse(readFileSync("scripts/video/fixtures/resumo-exemplo.json", "utf8")) as RoteiroLongo;
const dic = MARCA.video.pronunciaBase;
const pausa = 0.25; // o site desliga a pausa (a voz engasgava); o teste cobre a regra com ela ligada
// Números em vários blocos (pausas antes de número) para pegar o teto de pausas por grupo.
r.blocos.forEach((b, i) => (b.cenas[0].fala = `${b.cenas[0].fala} Custa R$ ${49 + i},90 desde 12/03 e tem nota ${80 + i}.`));
r.blocos[0].fatos = { ...(r.blocos[0].fatos ?? {}), preco: "R$ 49,90", status: { valor: "rumor", fonte: "X" } };
r.blocos[0].cenas[0].cartao = "preco";
r.blocos[0].cenas[1].cartao = "status";

const falas = falasComId(r);
const faladosLongo = faladosPorGrupo(falas, dic, pausa);
const voz = { voz: "abc123", modelo: "eleven_multilingual_v2", velocidade: 1.05, estabilidade: 0.4, estilo: 0.3 };
const fechamento = MARCA.video.longo.fechamentoCorte;

for (const idx of blocosDoCorte(r, 3)) {
  const b = r.blocos[idx];
  const corte = roteiroDoCorte(b, 4, fechamento);
  // O corte fala gancho + cenas + fechamento do corte (o número do bloco não é falado).
  assert.deepEqual(partesDoRoteiro(corte), [b.gancho, ...b.cenas.map((c) => c.fala), fechamento]);
  assert.equal(fechamentoFinal(corte), fechamento);
  const pacote = { ...voz, roteiro: corte, pronuncia: dic, pausa, fechamento, falado: "" } as unknown as PacoteVideo;
  const { fala } = textoDaFala(pacote);
  const doCorte = fala!.falados;
  const ids = [`b${idx}-gancho`, ...b.cenas.map((_, k) => `b${idx}-c${k}`)];
  const doLongo = ids.map((id) => faladosLongo[falas.findIndex((f) => f.id === id)]);
  assert.deepEqual(doCorte.slice(0, -1), doLongo, `bloco ${idx}: o texto falado do corte é o mesmo do longo`);
  for (const [k, falado] of doLongo.entries()) {
    assert.equal(chaveDaVoz(pacote, doCorte[k]), chaveVozLonga(falado, { ...voz, chave: "", dic, pausa, cacheDir: "" }), "mesma chave de cache");
  }
}
// Sem o agrupamento por bloco (tudo num montarFala só), o teto de 4 pausas do vídeo inteiro mudaria os blocos do fim: a
// garantia acima depende do agrupamento. Conferência: o bloco do fim tem pausa no longo.
assert.ok(faladosLongo[falas.findIndex((f) => f.id === `b${r.blocos.length - 1}-c0`)].includes("<break"), "pausa antes de número no último bloco");

// Escolha dos blocos: os 3 primeiros do ranking (#1, #2, #3), na ordem de exibição do Resumo (#3, #2, #1).
assert.deepEqual(blocosDoCorte(r, 3).map((i) => r.blocos[i].posicao), [1, 2, 3]);
assert.deepEqual(blocosDoCorte(r, 2).map((i) => r.blocos[i].posicao), [1, 2]);
assert.deepEqual(blocosDoCorte(r, 0), []);
assert.equal(chipDoCorte(r, r.blocos[0]), `#${r.blocos[0].posicao} DA SEMANA`);
assert.equal(chipDoCorte({ tipo: "lista" }, { posicao: 2 }), "#2 DA LISTA");
assert.equal(serieDoCorte(12, 2), "corte-l12-2");
assert.ok(serieDoCorte(9999, 6).length <= 30, "cabe em video_jobs.serie (30)");
assert.ok(ehSerieDeCorte("corte-l12-2") && !ehSerieDeCorte("top5") && !ehSerieDeCorte(""));

// Roteiro vertical: imagens em rodízio, cartão só com dados (status/citação são só do horizontal), destaques que estão na fala.
const c0 = roteiroDoCorte(r.blocos[0], 2, fechamento);
assert.deepEqual(c0.cenas.map((c) => c.imagem), r.blocos[0].cenas.map((_, k) => k % 2));
assert.equal(c0.cenas[0].cartao, "preco");
assert.equal(c0.cenas[1].cartao, undefined, "status não existe no vertical");
assert.equal(c0.layout, undefined, "o trailer liga a tela dividida ao entrar");
assert.equal(c0.gancho, r.blocos[0].gancho);
assert.equal((fatosDoCorte(r.blocos[0]) as Record<string, unknown>).status, undefined);
assert.equal(fatosDoCorte(r.blocos[0]).preco, "R$ 49,90");
console.log("ok", blocosDoCorte(r, 3).length, "cortes; fala do corte = fala do longo");
