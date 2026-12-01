// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste do Artigo-lista horizontal (VH11): npx tsx --tsconfig tsconfig.json scripts/video/testes/lista.teste.ts
import assert from "node:assert";
import { capitulos, ordemPartes } from "../horizontal";
import { blocosDoCorte, chipDoCorte } from "../../../app/video/longo/cortes";
import { aplicarFormulario, indiceNumeroUm, moverBloco } from "../../../app/video/longo/editor-longo";
import { indiceDoAlvo, limitesDoBloco, montarRoteiroLongo, previaValida, textoDaPrevia, validarRoteiroLongo, type MateriaLonga, type PedidoLongo, type RespostaLonga } from "../../../app/video/longo/roteiro-longo";
import { formatoDaLista, itensParaOVideo, numeroDoIntertitulo } from "../../../app/video/longo/selecao";

// Formato pelo artigo.
assert.equal(numeroDoIntertitulo("7. Hades"), 7);
assert.equal(numeroDoIntertitulo("#3 - Celeste"), 3);
assert.equal(numeroDoIntertitulo("10) Doom Eternal"), 10);
assert.equal(numeroDoIntertitulo("#1 Hollow Knight"), 1);
assert.equal(numeroDoIntertitulo("Hades II"), null);
assert.equal(numeroDoIntertitulo("2077 em promoção"), null, "ano no começo não é número de item");
assert.deepEqual(formatoDaLista(["5. A", "4. B", "3. C", "2. D", "1. E"]), { ranking: true, ordem: "decrescente" });
assert.deepEqual(formatoDaLista(["1. A", "2. B", "3. C"]), { ranking: true, ordem: "crescente" });
assert.deepEqual(formatoDaLista(["Hades", "Celeste", "Dead Cells"]), { ranking: false, ordem: "crescente" });
assert.deepEqual(formatoDaLista(["1. A", "Celeste", "3. C"]), { ranking: false, ordem: "crescente" }, "numeração incompleta não é ranking");
assert.deepEqual(formatoDaLista(["1. A", "3. B", "2. C"]), { ranking: false, ordem: "crescente" }, "fora de ordem não é ranking");
// 10..1: entram os últimos 7 (o nº 1 nunca sai); 1..10: os primeiros 7.
assert.deepEqual(itensParaOVideo([10, 9, 8, 7, 6, 5, 4, 3, 2, 1], "decrescente"), [7, 6, 5, 4, 3, 2, 1]);
assert.deepEqual(itensParaOVideo([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "crescente"), [1, 2, 3, 4, 5, 6, 7]);

// Roteiro de mentira com 5 itens.
const mat = (k: number): MateriaLonga => ({ titulo: `Item ${k}`, excerpt: "", secao: "artigos", texto: `Texto do jogo ${k}.`, url: "https://respawnou.com.br/artigos/top", jogo: `Jogo ${k}`, appid: null, fatos: {} });
const palavras = (n: number) => Array.from({ length: n }, (_, i) => `palavra${i}`).join(" ");
const resp = (n: number, extra: Partial<RespostaLonga> = {}): RespostaLonga => ({
  gancho: "Cinco jogos para virar a noite, e um deles vai te prender até o sol nascer.",
  blocos: Array.from({ length: n }, (_, k) => ({ materia: k, titulo_curto: `Jogo ${k}`, clima: "energia", gancho: `Jogo ${k} abre forte.`, cenas: [{ fala: palavras(35) }, { fala: palavras(30) }] })),
  previas: [{ depoisDoBloco: 0, fala: "Segura aí que o melhor ainda vem." }, { depoisDoBloco: 3, fala: "Último aviso." }],
  pergunta: "Qual você joga primeiro?",
  titulos: ["5 JOGOS para virar a noite"],
  resumo: "Cinco jogos.",
  miniatura: { a: ["VIRA", "NOITE"], destaqueA: 1, b: ["5", "JOGOS"] },
  ...extra,
});
const pedido = (lista: PedidoLongo["lista"]): PedidoLongo => ({ tipo: "lista", edicao: 2, periodo: { ini: "2026-12-01", fim: "2026-12-01" }, materias: [0, 1, 2, 3, 4].map(mat), lista });

// 1) Lista comum: ordem do artigo, 1..5, mais forte do Gemini; prévia só antes dele; quadro "AINDA VEM: <item>".
const comum = montarRoteiroLongo(resp(5, { mais_forte: 3 }), pedido({ titulo: "5 jogos para virar a noite", ranking: false, ordem: "crescente" }));
assert.ok(comum.ok);
if (!comum.ok) throw new Error();
const rc = comum.roteiro;
assert.deepEqual(rc.blocos.map((b) => b.posicao), [1, 2, 3, 4, 5]);
assert.deepEqual(rc.blocos.map((b) => b.materia), [0, 1, 2, 3, 4]);
assert.equal(rc.lista?.maisForte, 3);
assert.equal(indiceDoAlvo(rc), 3);
assert.deepEqual(rc.previas.map((p) => p.depoisDoBloco), [0], "a prévia depois do bloco 3 (o próprio mais forte) sai");
assert.deepEqual(textoDaPrevia(rc), ["Ainda vem", "Jogo 3"]);
assert.ok(!previaValida(rc, 3) && previaValida(rc, 2));
assert.deepEqual(validarRoteiroLongo(rc), [], "blocos de 67 palavras valem na Lista");
assert.deepEqual(capitulos(rc, { partes: ordemPartes(rc).map((p, k) => ({ ...p, ini: k * 20, dur: 20 })), total: 400 } as never).filter((c) => /Jogo/.test(c.rotulo))[0].rotulo, "Jogo 0", "sem ranking: capítulo sem #");
assert.equal(chipDoCorte(rc, rc.blocos[0]), "DA LISTA");
assert.deepEqual(blocosDoCorte(rc, 3), [3, 0, 1], "corte: o mais forte primeiro");
assert.equal(indiceNumeroUm(rc), 3, "a arte da miniatura sai do mais forte");
// Mais forte trocado no painel (número da matéria) e reordenar mantém o alvo.
const troca = aplicarFormulario(rc, (k) => (k === "lista_forte" ? "1" : null));
assert.equal(troca.lista?.maisForte, 1);
assert.equal(indiceDoAlvo(troca), 1);
const movido = moverBloco(troca, 1, 1);
assert.equal(movido.blocos[indiceDoAlvo(movido)].materia, 1, "o alvo segue o item");
assert.deepEqual(movido.blocos.map((b) => b.posicao), [1, 2, 3, 4, 5]);
assert.equal(aplicarFormulario(rc, (k) => (k === "lista_forte" ? "9" : null)).lista?.maisForte, 3, "item que não existe: ignora");
// Gemini sem mais_forte: o último.
const semForte = montarRoteiroLongo(resp(5), pedido({ titulo: "x", ranking: false, ordem: "crescente" }));
assert.ok(semForte.ok && semForte.roteiro.lista?.maisForte === 4);

// 2) Ranking regressivo (5..1): o último é o #1, prévias permitidas antes dele, quadro "O #1 da lista", nome do #1 proibido no gancho.
const reg = montarRoteiroLongo(resp(5), pedido({ titulo: "Top 5", ranking: true, ordem: "decrescente" }));
assert.ok(reg.ok);
if (!reg.ok) throw new Error();
const rr = reg.roteiro;
assert.deepEqual(rr.blocos.map((b) => b.posicao), [5, 4, 3, 2, 1]);
assert.equal(rr.blocos[4].rotulo, "Número um.");
assert.equal(indiceDoAlvo(rr), 4);
assert.deepEqual(rr.previas.map((p) => p.depoisDoBloco), [0, 3]);
assert.deepEqual(textoDaPrevia(rr), ["Ainda vem", "O #1 da lista"]);
assert.equal(chipDoCorte(rr, rr.blocos[4]), "#1 DA LISTA");
assert.deepEqual(blocosDoCorte(rr, 3).map((i) => rr.blocos[i].posicao), [1, 2, 3]);
const vaza = { ...rr, gancho: { fala: "Jogo 4 é o rei." }, blocos: rr.blocos.map((b) => ({ ...b, jogo: `Jogo ${b.materia}` })) };
assert.ok(validarRoteiroLongo(vaza).some((e) => /número 1/.test(e)), "o gancho não pode dizer o #1");
// Reordenar no ranking regressivo renumera 5..1.
assert.deepEqual(moverBloco(rr, 0, 1).blocos.map((b) => b.posicao), [5, 4, 3, 2, 1]);
assert.ok(capitulos(rr, { partes: ordemPartes(rr).map((p, k) => ({ ...p, ini: k * 20, dur: 20 })), total: 400 } as never).some((c) => c.rotulo.startsWith("#5 ")), "ranking: capítulo com #");

// 3) Ranking 1..N: o #1 abre, sem prévias.
const cre = montarRoteiroLongo(resp(5), pedido({ titulo: "Top 5", ranking: true, ordem: "crescente" }));
assert.ok(cre.ok && cre.roteiro.blocos[0].posicao === 1 && cre.roteiro.previas.length === 0);

// Limites por tipo.
assert.deepEqual(limitesDoBloco("lista").alvo, [60, 90]);
assert.deepEqual(limitesDoBloco("resumo").alvo, [70, 115]);
const longo = { ...rc, blocos: rc.blocos.map((b) => ({ ...b, cenas: [{ fala: palavras(110) }] })) };
assert.ok(validarRoteiroLongo(longo).some((e) => /60 a 90/.test(e)), "bloco de 110 palavras é longo demais para a Lista");
console.log("ok");
