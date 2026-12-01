// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste puro do editor do vídeo longo (VH8): npx tsx --tsconfig tsconfig.json scripts/video/testes/editor-longo.teste.ts
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { aplicarFormulario, caracteresDoLongo, moverBloco, numerarBlocos } from "../../../app/video/longo/editor-longo";
import { validarRoteiroLongo, type RoteiroLongo } from "../../../app/video/longo/roteiro-longo";

const r = JSON.parse(readFileSync("scripts/video/fixtures/resumo-exemplo.json", "utf8")) as RoteiroLongo;
r.blocos.forEach((b, i) => (b.postId = 100 + i));

// Formulário vazio: nada muda.
assert.deepEqual(aplicarFormulario(r, () => null), r);
// Campos editados.
const campos: Record<string, string> = {
  gancho: "  Abertura   nova  ",
  b0_titulo: "Lords 2 adiado de novo",
  b0_status: "rumor",
  b0_clima: "aventura",
  b0_c1_fala: "",
  b0_c0_cartao: "",
  b0_c0_visual: "trailer",
  b1_destaques: "105 mil, 75%, extra",
  mini_a: "dlc  grátis",
  mini_destaque: "7",
  yt_titulo_1: "",
};
const e = aplicarFormulario(r, (k) => campos[k] ?? null);
assert.equal(e.gancho.fala, "Abertura nova");
assert.equal(e.blocos[0].titulo_curto, "Lords 2 adiado de novo");
assert.equal(e.blocos[0].status, "rumor");
assert.equal(e.blocos[0].fatos?.status?.valor, "rumor", "o cartão de status acompanha");
assert.equal(e.blocos[0].clima, "aventura");
assert.equal(e.blocos[0].cenas.length, 2, "cena com fala vazia sai");
assert.equal(e.blocos[0].cenas[0].cartao, undefined, "cartão tirado");
assert.equal(e.blocos[0].cenas[0].visual, "trailer");
assert.deepEqual(e.blocos[1].destaques, ["105 MIL", "75%"], "destaques por vírgula, em maiúsculas, no máximo 2");
assert.deepEqual(e.miniatura.a, ["DLC", "GRÁTIS"]);
assert.equal(e.miniatura.destaqueA, 1, "destaque fora do alcance vai para a última palavra válida");
assert.deepEqual(e.youtube.titulos, [r.youtube.titulos[0]], "título vazio sai");
// Status "—" tira o status e o cartão.
const semStatus = aplicarFormulario(r, (k) => (k === "b2_status" ? "" : null));
assert.equal(semStatus.blocos[2].status, null);
assert.equal(semStatus.blocos[2].fatos?.status, undefined);

// Reordenar: a matéria (postId) acompanha o bloco; posições e rótulos são refeitos (Resumo = contagem regressiva).
const m = moverBloco(r, 2, -1);
assert.deepEqual(m.blocos.map((b) => b.postId), [100, 102, 101]);
assert.deepEqual(m.blocos.map((b) => b.posicao), [3, 2, 1]);
assert.deepEqual(m.blocos.map((b) => b.rotulo), ["Número três.", "Número dois.", "Número um."]);
assert.equal(m.blocos[2].titulo_curto, r.blocos[1].titulo_curto, "o antigo #2 virou o #1");
assert.deepEqual(moverBloco(r, 0, -1), r, "fora do alcance: não mexe");
// Lista: 1..N.
assert.deepEqual(numerarBlocos({ ...r, tipo: "lista" }).blocos.map((b) => b.posicao), [1, 2, 3]);
// Roteiro de exemplo segue válido e o custo bate com as falas.
assert.deepEqual(validarRoteiroLongo(m).filter((x) => !/número 1/.test(x)), []);
assert.ok(caracteresDoLongo(r) > 1000 && caracteresDoLongo(r) < 3000);
console.log("ok", caracteresDoLongo(r), "caracteres");
