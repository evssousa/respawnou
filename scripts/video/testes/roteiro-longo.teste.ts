// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste puro do roteiro longo (VH5): montagem a partir da resposta do Gemini e validação. Sem rede.
//   npx tsx --tsconfig tsconfig.json scripts/video/testes/roteiro-longo.teste.ts
import assert from "node:assert";
import { avisosTV, montarRoteiroLongo, validarRoteiroLongo, type MateriaLonga, type PedidoLongo, type RespostaLonga } from "../../../app/video/longo/roteiro-longo";

const materias: MateriaLonga[] = [
  { titulo: "Silksong ganha evento", excerpt: "", secao: "noticias", texto: "A Team Cherry marcou o Cherry Time com novidades de Sea of Sorrow, DLC gratuito.", url: "https://x/silksong", jogo: "Hollow Knight: Silksong", appid: 1030300, fatos: { jogo: "Hollow Knight: Silksong" } },
  { titulo: "RDR2 bate recorde", excerpt: "", secao: "noticias", texto: "Segundo o SteamDB, foram 105 mil jogadores. Black Friday com 75%.", url: "https://x/rdr2", jogo: "Red Dead Redemption 2", appid: 1174180, fatos: { jogo: "Red Dead Redemption 2", preco: "R$ 74,97" } },
  { titulo: "Rumor: Lords of the Fallen 2 adiado", excerpt: "", secao: "noticias", texto: "Marek Tyminski, CEO da CI Games, falou do adiamento.", url: "https://x/lotf", jogo: "Lords of the Fallen II", appid: 4767480, fatos: { jogo: "Lords of the Fallen II" }, rumor: true },
];
const pedido: PedidoLongo = { tipo: "resumo", edicao: 3, periodo: { ini: "2026-11-23", fim: "2026-11-29" }, materias };

const frase = (n: number, base = "palavra") => Array.from({ length: n }, (_, i) => `${base}${i}`).join(" ");
const bloco = (materia: number, extra: Partial<NonNullable<RespostaLonga["blocos"]>[number]> = {}) => ({
  materia,
  titulo_curto: `Bloco ${materia}`,
  clima: "energia",
  gancho: "Deu ruim de novo para o jogo, e a galera ficou de cara com isso.",
  cenas: [{ fala: frase(30) }, { fala: frase(30) }, { fala: `${frase(15)} e o recorde ficou DE GRAÇA.` }],
  destaques: ["de graça", "INEXISTENTE"],
  ...extra,
});
const resposta = (o: Partial<RespostaLonga> = {}): RespostaLonga => ({
  gancho: "Teve jogo adiado, recorde que ninguém esperava e um presente. Segura que o número um vem aí.",
  blocos: [
    bloco(0, { cenas: [{ fala: frase(30), cartao: "preco" }, { fala: frase(30), visual: "dividido" }, { fala: `${frase(15)} e o recorde ficou DE GRAÇA.` }] }),
    bloco(1, { cenas: [{ fala: frase(30), cartao: "preco", visual: "dividido" }, { fala: frase(30), cartao: "citacao" }, { fala: frase(20) }], citacao: { texto: "105 mil jogadores", fonte: "SteamDB" } }),
    bloco(2, { status: { valor: "confirmado", fonte: "CI Games" }, citacao: { texto: "Data no mês que vem", fonte: "Fulano Inventado, CEO" }, cenas: [{ fala: frase(30), cartao: "status" }, { fala: frase(30), cartao: "citacao" }, { fala: frase(20) }] }),
  ],
  previas: [{ depoisDoBloco: 0, fala: "Fica até o fim: o número um é presente." }, { depoisDoBloco: 2, fala: "fora do intervalo" }],
  pergunta: "Qual você mais comemorou?",
  titulos: ["SILKSONG mostra DLC GRÁTIS | Resumo #3", "x".repeat(70)],
  resumo: "As três mais lidas.",
  miniatura: { a: ["dlc", "de", "graça"], destaqueA: 9, b: ["silksong", "grátis"] },
  ...o,
});

const m = montarRoteiroLongo(resposta(), pedido);
assert.ok(m.ok, "monta");
const r = m.roteiro;
assert.deepEqual(r.blocos.map((b) => b.posicao), [3, 2, 1], "contagem regressiva: a matéria 0 (nº 1) por último");
assert.deepEqual(r.blocos.map((b) => b.rotulo), ["Número três.", "Número dois.", "Número um."]);
assert.equal(r.blocos[2].appid, 1030300, "appid vem da matéria, não do Gemini");
assert.equal(r.blocos[2].url, "https://x/silksong");
// Cartões: preço sem dado sai; dividido sem cartão perde o visual; preço com dado fica.
assert.equal(r.blocos[2].cenas[0].cartao, undefined, "Silksong sem preço: cartão de preço descartado");
assert.equal(r.blocos[2].cenas[1].visual, undefined, "dividido sem cartão vira visual automático");
assert.equal(r.blocos[1].cenas[0].cartao, "preco");
assert.equal(r.blocos[1].cenas[0].visual, "dividido");
assert.equal(r.blocos[1].cenas[1].cartao, "citacao", "SteamDB aparece no texto: citação fica");
// Rumor nunca sai confirmado; citação de quem o texto não cita é descartada.
assert.equal(r.blocos[0].status, "rumor");
assert.equal(r.blocos[0].fatos?.status?.valor, "rumor");
assert.equal(r.blocos[0].fatos?.citacao, undefined, "fonte inventada: sem citação");
assert.equal(r.blocos[0].cenas[1].cartao, undefined);
// Destaques: só os que estão na fala; em maiúsculas.
assert.deepEqual(r.blocos[2].destaques, ["DE GRAÇA"]);
// Prévias fora do intervalo saem; miniatura com destaque fora do alcance vai para a última palavra.
assert.equal(r.previas.length, 1);
assert.equal(r.miniatura.destaqueA, 2);
assert.deepEqual(r.miniatura.a, ["DLC", "DE", "GRAÇA"]);
assert.equal(r.fechamento, "Comenta aqui embaixo.");

// Validação: título longo do YouTube é recusado (o Gemini corrige).
assert.ok(validarRoteiroLongo(r).some((e) => /título 2 do YouTube/.test(e)));
const ok = montarRoteiroLongo(resposta({ titulos: ["SILKSONG mostra DLC GRÁTIS | Resumo #3"] }), pedido);
assert.ok(ok.ok);
assert.deepEqual(validarRoteiroLongo(ok.roteiro), [], "roteiro bom passa");
// Gancho que entrega o nº 1.
const entrega = montarRoteiroLongo(resposta({ titulos: ["t"], gancho: "Hoje tem Silksong no número um e mais coisa." }), pedido);
assert.ok(entrega.ok && validarRoteiroLongo(entrega.roteiro).some((e) => /número 1/.test(e)));
// Frases proibidas: "olá" recusa; "coláveis" não.
const ola = montarRoteiroLongo(resposta({ titulos: ["t"], gancho: "Olá, tem jogo adiado e recorde." }), pedido);
assert.ok(ola.ok && validarRoteiroLongo(ola.roteiro).some((e) => /olá/.test(e)));
const cola = montarRoteiroLongo(resposta({ titulos: ["t"], gancho: "Tem adesivos coláveis e recorde na semana." }), pedido);
assert.ok(cola.ok && !validarRoteiroLongo(cola.roteiro).some((e) => /olá/.test(e)));
// Bloco curto demais.
const curto = montarRoteiroLongo(resposta({ titulos: ["t"], blocos: [bloco(0, { cenas: [{ fala: "curto" }] }), bloco(1), bloco(2)] }), pedido);
assert.ok(curto.ok && validarRoteiroLongo(curto.roteiro).some((e) => /palavras/.test(e)));
// Faltou uma matéria: erro na montagem.
const falta = montarRoteiroLongo(resposta({ blocos: [bloco(0), bloco(2)] }), pedido);
assert.ok(!falta.ok && /matéria 1/.test(falta.erro));
// Lista: na ordem.
const lista = montarRoteiroLongo(resposta({ titulos: ["t"] }), { ...pedido, tipo: "lista" });
assert.ok(lista.ok);
assert.deepEqual(lista.roteiro.blocos.map((b) => b.posicao), [1, 2, 3]);
console.log("ok");

// ─── Estilo TV (TV8) ───────────────────────────────────────────────────────────────────────────────────────────────
const fraseTV = (n: number, base = "palavra") => Array.from({ length: n }, (_, i) => `${base}${i}`).join(" ") + ".";
const blocoTV = (materia: number, extra: Partial<NonNullable<RespostaLonga["blocos"]>[number]> = {}) => ({
  materia,
  titulo_curto: `Bloco ${materia}`,
  clima: "energia",
  gancho: "A novidade da semana chega com calma e muita expectativa.",
  cenas: [{ fala: fraseTV(14), pausa: "curta" }, { fala: fraseTV(14), pausa: "longa" }, { fala: fraseTV(14), pausa: "nenhuma" }, { fala: `${fraseTV(8)}` , pausa: "curta" }],
  ...extra,
});
const respostaTV = (o: Partial<RespostaLonga> = {}): RespostaLonga => ({
  gancho: "Hollow Knight: Silksong voltou a dar o que falar. Mas será que alguém teve coragem de lançar na mesma semana?",
  desfile: "Lords of the Fallen II, Red Dead Redemption 2 e Silksong. Vamos aos detalhes.",
  blocos: [blocoTV(0), blocoTV(1), blocoTV(2)],
  fechamento_fala: "Foi uma semana de adiamento, recorde e presente.",
  pergunta: "Qual você mais comemorou?",
  titulos: ["SILKSONG mostra DLC GRÁTIS | Resumo #3"],
  resumo: "As três mais lidas.",
  miniatura: { a: ["dlc", "grátis"], destaqueA: 1, b: ["silksong", "grátis"] },
  ...o,
});
const pedidoTV: PedidoLongo = { ...pedido, estilo: "tv" };
const mt = montarRoteiroLongo(respostaTV(), pedidoTV);
assert.ok(mt.ok, "TV monta");
const rt = mt.roteiro;
assert.equal(rt.estilo, "tv");
assert.match(rt.desfile?.fala ?? "", /Silksong/);
assert.equal(rt.fechamentoFala, "Foi uma semana de adiamento, recorde e presente.");
assert.deepEqual(rt.previas, [], "TV não tem prévias");
// pausa: "nenhuma" some; a última cena nunca tem pausa; destaques/cartões/visual ignorados.
assert.deepEqual(rt.blocos[0].cenas.map((c) => c.pausa), ["curta", "longa", undefined, undefined]);
assert.equal(rt.blocos[0].destaques, undefined);
assert.deepEqual(validarRoteiroLongo(rt), [], "TV: resposta boa passa");
// O clássico não ganha campos de TV.
assert.equal(m.roteiro.estilo, undefined);
assert.equal(m.roteiro.desfile, undefined);
// No TV o gancho pode dizer o nome do nº 1.
assert.ok(!validarRoteiroLongo(rt).some((e) => /número 1/.test(e)));
// Desfile fora de ordem (a ordem de exibição é Lords, RDR2, Silksong) reprova; faltando um nome também.
const fora = montarRoteiroLongo(respostaTV({ desfile: "Silksong, Red Dead Redemption 2 e Lords of the Fallen II." }), pedidoTV);
assert.ok(fora.ok && validarRoteiroLongo(fora.roteiro).some((e) => /fora da ordem/.test(e)), "desfile fora de ordem reprova");
const semNome = montarRoteiroLongo(respostaTV({ desfile: "Lords of the Fallen II e Silksong." }), pedidoTV);
assert.ok(semNome.ok && validarRoteiroLongo(semNome.roteiro).some((e) => /não cita/.test(e)), "desfile sem um jogo reprova");
const semDesfile = montarRoteiroLongo(respostaTV({ desfile: "" }), pedidoTV);
assert.ok(semDesfile.ok && validarRoteiroLongo(semDesfile.roteiro).some((e) => /desfile/.test(e)));
// Duas pausas longas no mesmo bloco reprovam; frase com mais de 24 palavras reprova.
const duasLongas = montarRoteiroLongo(respostaTV({ blocos: [blocoTV(0, { cenas: [{ fala: fraseTV(14), pausa: "longa" }, { fala: fraseTV(14), pausa: "longa" }, { fala: fraseTV(14) }, { fala: fraseTV(8) }] }), blocoTV(1), blocoTV(2)] }), pedidoTV);
assert.ok(duasLongas.ok && validarRoteiroLongo(duasLongas.roteiro).some((e) => /pausa longa/.test(e)));
const longa = montarRoteiroLongo(respostaTV({ blocos: [blocoTV(0, { cenas: [{ fala: fraseTV(30) }, { fala: fraseTV(14) }, { fala: fraseTV(10) }] }), blocoTV(1), blocoTV(2)] }), pedidoTV);
assert.ok(longa.ok && validarRoteiroLongo(longa.roteiro).some((e) => /frase com 30 palavras/.test(e)));
// Aviso (não bloqueante): jogo com lançamento e última cena sem data.
const comData: PedidoLongo = { ...pedidoTV, materias: materias.map((x, i) => (i === 1 ? { ...x, fatos: { ...x.fatos, lancamento: { data: "05/11", ano: 2019 } } as MateriaLonga["fatos"] } : x)) };
const semDigito = { fala: "A empresa ainda não falou mais nada sobre o assunto por enquanto." };
const md = montarRoteiroLongo(respostaTV({ blocos: [blocoTV(0), blocoTV(1, { cenas: [{ fala: fraseTV(14) }, { fala: fraseTV(14) }, semDigito] }), blocoTV(2)] }), comData);
assert.ok(md.ok && avisosTV(md.roteiro).length === 1 && /Bloco 1/.test(avisosTV(md.roteiro)[0]), "aviso de data ausente no bloco do RDR2");
assert.deepEqual(avisosTV(m.roteiro), [], "clássico não tem avisos TV");
console.log("ok TV");
