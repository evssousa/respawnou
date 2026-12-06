// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste puro do pacote do YouTube (VH9): npx tsx --tsconfig tsconfig.json scripts/video/testes/youtube-texto.teste.ts
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { aplicarFormulario, arteEscolhida, indiceNumeroUm, opcoesArte } from "../../../app/video/longo/editor-longo";
import type { RoteiroLongo } from "../../../app/video/longo/roteiro-longo";
import { capitulosYoutube, comUtm, creditosTrailers, mmss, tagsYoutube, textoYoutube, tituloYoutube } from "../../../app/video/longo/youtube-texto";

// Capítulos: 1º em 0:00, ≥ 10 s cada, ≥ 3; curtos entram no anterior; abertura curta engole o seguinte.
const caps = [
  { t: 0, rotulo: "Abertura" },
  { t: 14.6, rotulo: "#3 Lords of the Fallen 2 adiado" },
  { t: 66.2, rotulo: "#2 RDR2 bate recorde" },
  { t: 108.2, rotulo: "Curtinho" },
  { t: 112.4, rotulo: "#1 Silksong" },
  { t: 160, rotulo: "Fechamento" },
];
assert.deepEqual(
  capitulosYoutube(caps, 171).map((c) => [c.t, c.rotulo]),
  [[0, "Abertura"], [14, "#3 Lords of the Fallen 2 adiado"], [66, "#2 RDR2 bate recorde"], [112, "#1 Silksong"], [160, "Fechamento"]],
);
assert.deepEqual(capitulosYoutube([{ t: 0, rotulo: "A" }, { t: 4, rotulo: "B" }, { t: 30, rotulo: "C" }, { t: 60, rotulo: "D" }], 90).map((c) => c.rotulo), ["A", "C", "D"], "abertura de 4 s engole o 2º");
assert.deepEqual(capitulosYoutube([{ t: 3, rotulo: "A" }, { t: 30, rotulo: "B" }, { t: 60, rotulo: "C" }], 90)[0].t, 0, "o 1º vai para 0:00");
assert.deepEqual(capitulosYoutube([{ t: 0, rotulo: "A" }, { t: 30, rotulo: "B" }], 90), [], "menos de 3: sem capítulos");
assert.deepEqual(capitulosYoutube([{ t: 0, rotulo: "A" }, { t: 30, rotulo: "B" }, { t: 85, rotulo: "C" }], 90).length, 0, "último com 5 s sai e sobram 2");
// Toda saída obedece às regras.
for (let n = 0; n < 200; n++) {
  const total = 60 + ((n * 37) % 400);
  const cs = Array.from({ length: 2 + (n % 8) }, (_, k) => ({ t: (k * total * ((n % 5) + 3)) / 31 + (k ? (n % 7) : 0), rotulo: `C${k}` }));
  const out = capitulosYoutube(cs, total);
  if (!out.length) continue;
  assert.equal(out[0].t, 0);
  assert.ok(out.length >= 3);
  out.forEach((c, i) => assert.ok((out[i + 1]?.t ?? Math.floor(total)) - c.t >= 10, `capítulo curto em ${JSON.stringify(out)} / ${total}`));
}
assert.equal(mmss(0), "0:00");
assert.equal(mmss(605.9), "10:05");
assert.equal(mmss(3725), "1:02:05");

// Título com a edição.
assert.equal(tituloYoutube("Silksong ganha DLC grátis", { tipo: "resumo", edicao: 12 }), "Silksong ganha DLC grátis | Resumo da semana #12");
assert.equal(tituloYoutube("Silksong ganha DLC grátis e RDR2 bate recorde no PC de novo", { tipo: "resumo", edicao: 12 }), "Silksong ganha DLC grátis e RDR2 bate recorde no PC de novo #12");
assert.equal(tituloYoutube("Resumo da semana: Silksong", { tipo: "resumo", edicao: 12 }), "Resumo da semana: Silksong");
assert.equal(tituloYoutube("Os 7 melhores roguelikes", { tipo: "lista", edicao: 2 }), "Os 7 melhores roguelikes");

// UTM e créditos.
assert.equal(comUtm("https://respawnou.com.br/noticias/x", "resumo-12"), "https://respawnou.com.br/noticias/x?utm_source=youtube&utm_medium=video&utm_campaign=resumo-12");
assert.ok(comUtm("https://a.b/x?y=1", "c").includes("?y=1&utm_source"));

const r = JSON.parse(readFileSync("scripts/video/fixtures/resumo-exemplo.json", "utf8")) as RoteiroLongo;
r.edicao = 12;
r.blocos.forEach((b, i) => {
  b.url = `https://respawnou.com.br/noticias/materia-${i}`;
  b.materiais = { imagens: [`img${i}a.jpg`, `img${i}b.jpg`, `img${i}c.jpg`], arte: `arte${i}.jpg`, ...(i !== 1 ? { trailer: `t${i}.mp4`, publishers: [`Editora ${i}`] } : {}) };
});
r.blocos[2].materiais!.publishers = undefined;
r.blocos[2].materiais!.credito = "Trailer: Team Cherry (Steam)";
const cred = creditosTrailers(r.blocos);
assert.equal(cred.length, 2, "só os blocos com trailer");
assert.ok(cred[1].includes("(Team Cherry)"), "crédito antigo vira o nome da editora");

const yt = textoYoutube(r, caps, { total: 171, avisoVoz: "Narração gerada por voz sintética.", hashtags: ["games", "#NoticiasDeGames", "gamesbr", "extra"], tags: ["games", "Games", "resumo da semana"] });
const linhas = yt.descricao.split("\n");
assert.equal(linhas.find((l) => /^\d+:\d\d /.test(l)), "0:00 Abertura", "1º capítulo em 0:00");
assert.equal(linhas.filter((l) => /^\d+:\d\d /.test(l)).length, 5);
assert.ok(yt.descricao.includes("Matérias citadas:"));
assert.equal((yt.descricao.match(/utm_campaign=resumo-12/g) ?? []).length, 3);
assert.ok(yt.descricao.includes("Trailers: material de divulgação (Steam) de "));
assert.ok(yt.descricao.endsWith("#games #noticiasdegames #gamesbr"), "3 hashtags em minúsculas");
assert.ok(!/\n\n\n/.test(yt.descricao), "sem linha em branco dupla");
assert.ok(yt.titulos.every((t) => t.length <= 100));
assert.equal(yt.capitulos?.length, 5);
assert.deepEqual(tagsYoutube(r, ["games", "Games"]).filter((t) => t.toLowerCase() === "games"), ["games"], "tags sem repetir");
// Sem capítulos válidos: a descrição sai sem a lista de tempos.
const semCaps = textoYoutube(r, [{ t: 0, rotulo: "Abertura" }], { total: 171 });
assert.ok(!/^\d+:\d\d /m.test(semCaps.descricao));
assert.deepEqual(semCaps.capitulos, []);
// Lista: um link só (todos os itens são da mesma matéria).
const lista: RoteiroLongo = { ...r, tipo: "lista", blocos: r.blocos.map((b) => ({ ...b, url: "https://respawnou.com.br/artigos/top" })) };
const ytl = textoYoutube(lista, caps, { total: 171 });
assert.equal((ytl.descricao.match(/utm_campaign=lista-12/g) ?? []).length, 1);
assert.ok(ytl.descricao.includes("Matéria completa:"));

// Arte da miniatura: candidatas do nº 1 (último no Resumo, primeiro na Lista), sem repetir, até 4.
assert.equal(indiceNumeroUm(r), r.blocos.length - 1);
assert.equal(indiceNumeroUm({ blocos: lista.blocos.map((b, i) => ({ ...b, posicao: i + 1 })) }), 0);
assert.deepEqual(opcoesArte("hero", ["a", "b", "c", "d"]), ["hero", "a", "b", "c", "d"]);
assert.equal(opcoesArte("hero", [..."abcdefghij"]).length, 8, "até 8 por item");
assert.deepEqual(aplicarFormulario(r, (k) => (k === "mini_arte" ? "2:5" : null)).miniatura.arteItem, 2);
assert.deepEqual(opcoesArte("a", ["a", "b"]), ["a", "b"], "arte = 1ª imagem (matéria) não repete");
assert.deepEqual(opcoesArte(null, ["a"]), ["a"]);
assert.equal(arteEscolhida(["x", "y"], 1), "y");
assert.equal(arteEscolhida(["x", "y"], 3), "x", "fora do alcance: a 1ª");
assert.equal(arteEscolhida([], 0), undefined);
assert.equal(aplicarFormulario(r, (k) => (k === "mini_arte" ? "2" : null)).miniatura.arte, 2);
assert.equal(aplicarFormulario({ ...r, miniatura: { ...r.miniatura, arte: 1 } }, () => null).miniatura.arte, 1, "sem o campo: mantém");
assert.equal(aplicarFormulario(r, (k) => (k === "mini_arte" ? "9" : null)).miniatura.arte, undefined, "inválido: ignora");
console.log("ok\n" + yt.descricao);
