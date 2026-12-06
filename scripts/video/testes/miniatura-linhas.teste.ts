// NÚCLEO (copiar igual para outro site)
// Teste puro do título da miniatura em 2 linhas: npx tsx --tsconfig tsconfig.json scripts/video/testes/miniatura-linhas.teste.ts
import assert from "node:assert";
import { ajustarTitulo, linhasDaMiniatura, tamanhoDoTitulo } from "../../../app/video/render/miniatura-linhas";

const t = (p: string[]) => linhasDaMiniatura(p).map((l) => l.map((x) => x.texto).join(" "));
assert.deepEqual(t([]), []);
assert.deepEqual(t(["GRÁTIS"]), ["GRÁTIS"]);
assert.deepEqual(t(["ADIADO", "2027"]), ["ADIADO", "2027"], "2 palavras: uma por linha");
assert.deepEqual(t(["SILKSONG", "DLC", "GRÁTIS"]), ["SILKSONG", "DLC GRÁTIS"], "3 palavras: equilibra");
assert.deepEqual(t(["HOLLOW", "KNIGHT", "GRÁTIS"]), ["HOLLOW", "KNIGHT GRÁTIS"], "empate: a primeira palavra sozinha");
assert.deepEqual(t(["UM", "DLC", "BEM", "GRANDE"]), ["UM DLC", "BEM GRANDE"], "4 palavras: 2 + 2");
assert.deepEqual(t(["A", "B", "C", "D", "E", "F"]), ["A B", "C D", "E F"], "5 a 8 palavras: 3 linhas");
assert.equal(t(["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]).join(" ").split(" ").length, 8, "no máximo 8 palavras");
// O destaque segue a posição original da palavra.
assert.deepEqual(linhasDaMiniatura(["SILKSONG", "DLC", "GRÁTIS"]).map((l) => l.map((x) => x.indice)), [[0], [1, 2]]);
// Tamanho: palavras curtas ficam grandes, longas diminuem, nunca fora de 80–240.
assert.equal(tamanhoDoTitulo(linhasDaMiniatura(["SIM"])), 240);
assert.ok(tamanhoDoTitulo(linhasDaMiniatura(["HOLLOW", "KNIGHT", "SILKSONG", "GRÁTIS"])) < 240);
assert.ok(tamanhoDoTitulo(linhasDaMiniatura(["ANTIDISESTABELECIMENTARISMO"])) >= 80);
// Ajuste do dono: diminuir encolhe; aumentar nunca diminui e pode ganhar linhas.
const kirby = ["KIRBY", "GANHA", "MUNDO", "ABERTO", "NO", "SWITCH", "2"];
const base = ajustarTitulo(kirby).tam;
assert.equal(ajustarTitulo(kirby, 0.7).tam, Math.round(base * 0.7));
assert.ok(ajustarTitulo(kirby, 1.4).tam >= base);
assert.ok(ajustarTitulo(["SILKSONG", "ADIADO"], 0.8).tam < ajustarTitulo(["SILKSONG", "ADIADO"]).tam);
assert.ok(ajustarTitulo(["HOLLOW", "KNIGHT", "SILKSONG", "ADIADO"], 1.4).tam > ajustarTitulo(["HOLLOW", "KNIGHT", "SILKSONG", "ADIADO"]).tam, "4 palavras crescem com mais linhas");
console.log("ok");
