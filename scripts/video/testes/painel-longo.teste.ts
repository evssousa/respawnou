// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste puro da página do YouTube (YP1): npx tsx --tsconfig tsconfig.json scripts/video/testes/painel-longo.teste.ts
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { ordemPartes } from "../horizontal";
import { MARCA } from "../../../app/marca";
import { AVISO_PRAZO } from "../../../app/video/longo/calendario";
import type { Longo } from "../../../app/video/longo/fila-longo.server";
import { estimativaLongo, etapasDaMontagem, faixaEmSegundos, faltam, idDoYoutube, nomesDasPartes, passoDoLongo, problemasDoRoteiro, segundosDaFala, situacaoDoLongo } from "../../../app/video/longo/painel-longo";
import { validarRoteiroLongo, type RoteiroLongo } from "../../../app/video/longo/roteiro-longo";

const cal = MARCA.video.longo.calendario;
const carregar = (f: string) => JSON.parse(readFileSync(`scripts/video/fixtures/${f}`, "utf8")) as RoteiroLongo;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

// (a) Problemas: a mesma quantidade das regras do validador, e todo campo existe no formulário.
const CAMPO = /^(gancho|b\d+_(titulo|gancho|c\d+_(fala|cartao|visual))|previa_\d+|yt_titulo_\d+|mini_a|mini_b|outras-acoes)$/;
const casos: [string, RoteiroLongo][] = [];
for (const f of ["resumo-exemplo.json", "lista-exemplo.json"]) {
  const base = carregar(f);
  casos.push([`${f} intacto`, base]);
  const longo = clone(base);
  longo.blocos[0].cenas[0].fala += ` ${"palavra ".repeat(90)}`;
  casos.push([`${f}: bloco longo`, longo]);
  const curto = clone(base);
  curto.blocos[0].gancho = "Curto.";
  curto.blocos[0].cenas = curto.blocos[0].cenas.slice(0, 1).map((c) => ({ ...c, fala: "Só isso." }));
  casos.push([`${f}: bloco curto`, curto]);
  const robo = clone(base);
  robo.blocos[1].cenas[0].fala = `Neste vídeo ${robo.blocos[1].cenas[0].fala}`;
  casos.push([`${f}: neste vídeo`, robo]);
  const titulo = clone(base);
  titulo.youtube.titulos = ["T".repeat(70)];
  casos.push([`${f}: título de 70`, titulo]);
  const tres = clone(base);
  for (let k = 0; k < 3; k++) (tres.blocos[0].cenas[k] ??= { fala: "x y z" }).cartao = "preco" as never;
  casos.push([`${f}: 3 cartões`, tres]);
  const previa = clone(base);
  previa.previas = [{ depoisDoBloco: 0, fala: "palavra ".repeat(20).trim() }];
  casos.push([`${f}: prévia longa`, previa]);
  const gancho = clone(base);
  const um = gancho.blocos.find((b) => b.posicao === 1)!;
  gancho.gancho.fala = `O melhor de todos é ${um.jogo ?? um.fatos?.jogo ?? "Silksong"}.`;
  casos.push([`${f}: gancho com o nome do #1`, gancho]);
  const mini = clone(base);
  mini.miniatura.a = [];
  casos.push([`${f}: sem palavras da miniatura`, mini]);
  const sem = clone(base);
  sem.blocos = [];
  casos.push([`${f}: sem itens`, sem]);
}
for (const [nome, r] of casos) {
  const p = problemasDoRoteiro(r);
  assert.equal(p.length, validarRoteiroLongo(r).length, `${nome}: mesma quantidade (${p.map((x) => x.texto).join(" | ")})`);
  for (const x of p) assert.ok(CAMPO.test(x.campo), `${nome}: campo desconhecido ${x.campo}`);
  for (const x of p) assert.ok(x.texto.length > 10 && !/bloco|cena|gancho com/.test(x.texto.replace(/gancho/g, "")), `${nome}: texto sem jargão: ${x.texto}`);
}
assert.equal(problemasDoRoteiro(carregar("resumo-exemplo.json")).length, 0, "o exemplo não tem problema");
const longoP = problemasDoRoteiro(casos[1][1]);
assert.ok(/está longo: ≈ \d+ s \(aceito de 18 a 52 s\)\. Corte uma frase/.test(longoP[0].texto), longoP[0].texto);
assert.equal(longoP[0].campo, "b0_gancho");

// Faixas e estimativas.
assert.equal(segundosDaFala(100), 40);
assert.deepEqual(faixaEmSegundos("resumo").alvo, [28, 46]);
assert.deepEqual(faixaEmSegundos("lista").alvo, [24, 36]);
assert.deepEqual(estimativaLongo("resumo", 7), { segundos: 12 + 4 + 280 + 6 + 6 + 12, creditos: 430 + 7 * 610 });
assert.deepEqual(estimativaLongo("lista", 6), { segundos: 180, creditos: 430 + 6 * 490 });

// (b) e (c) Etapas da montagem e ordem das partes.
const resumo = carregar("resumo-exemplo.json");
const lista = carregar("lista-exemplo.json");
for (const r of [resumo, lista]) {
  const nomes = nomesDasPartes(r);
  assert.equal(nomes.length, ordemPartes(r).length, "mesmo número de partes que ordemPartes");
  ordemPartes(r).forEach((p, i) => {
    if (p.tipo === "gancho") assert.equal(nomes[i], "Abertura");
    if (p.tipo === "vinheta") assert.equal(nomes[i], "Vinheta");
    if (p.tipo === "previa") assert.equal(nomes[i], "Chamada 'Ainda vem'");
    if (p.tipo === "fechamento") assert.equal(nomes[i], "Final");
    if (p.tipo === "telaFinal") assert.equal(nomes[i], "Tela final");
    if (p.tipo === "bloco") assert.ok(nomes[i].includes(r.blocos[p.bloco!].titulo_curto));
  });
}
const total = nomesDasPartes(resumo).length;
const gerando = (progress: string, feitas: number[]) => ({ status: "gerando" as const, progress, partes: { feitas, total }, script: resumo });
let e = etapasDaMontagem(gerando("g:2:Gerando a narração", []));
assert.deepEqual(e.etapas.map((x) => x.estado), ["feita", "atual", "futura", "futura", "futura"]);
e = etapasDaMontagem(gerando("g:40:Parte 4 de 9", [0, 1, 2, 3]));
assert.deepEqual(e.etapas.map((x) => x.estado), ["feita", "feita", "atual", "futura", "futura"]);
assert.equal(e.etapas[2].nome, `Montar as cenas (4 de ${total})`);
assert.deepEqual(e.partes.slice(0, 5).map((x) => x.estado), ["feita", "feita", "feita", "feita", "atual"]);
assert.equal(e.pct, 40);
e = etapasDaMontagem(gerando("g:90:Juntando as partes e o áudio", Array.from({ length: total }, (_, i) => i)));
assert.deepEqual(e.etapas.map((x) => x.estado), ["feita", "feita", "feita", "atual", "futura"]);
e = etapasDaMontagem(gerando("g:99:Pronto", Array.from({ length: total }, (_, i) => i)));
assert.equal(e.etapas[4].estado, "atual");
e = etapasDaMontagem({ status: "aprovado", progress: null, partes: null, script: resumo });
assert.ok(e.etapas.every((x) => x.estado === "futura") && e.pct === 0, "na fila: nada começou");

// (d) Situação de cada linha da tabela, com relógio fixo.
const sab = { dia: "2026-12-05", hora: 3 }; // sábado 3h
const longoBase = (o: Partial<Longo>): Longo => ({
  id: 7, tipo: "resumo", edicao: 3, periodo_ini: "2026-11-29", periodo_fim: "2026-12-04", status: "aguardando", progress: null, origin: "auto", itens: [], script: resumo,
  partes: null, chars: null, duration_s: null, video: null, covers: [], captions: null, error: null, attempts: 0, created_at: "2026-12-05T06:00:00.000Z", approved_at: null,
  rendered_at: null, youtube_id: null, youtube_status: null, ...o,
});
const sit = (o: Partial<Longo>, agora = sab) => situacaoDoLongo(longoBase(o), agora, cal);
let s = sit({ progress: "roteiro" });
assert.equal(s.selo, "ESCREVENDO O ROTEIRO");
assert.equal(s.acao.rotulo, "Ver");
s = sit({});
assert.equal(s.selo, "CONFERIR O ROTEIRO");
assert.equal(s.tom, "acc");
assert.equal(s.prazo?.texto, "dom 06/12 9h");
assert.equal(s.prazo?.contagem, "faltam 1 d 6 h");
assert.ok(/Aprove até dom 06\/12 9h para sair no domingo/.test(s.frase));
assert.equal(s.acao.href, "/admin/videos/youtube/7");
s = sit({ error: AVISO_PRAZO });
assert.equal(s.selo, "PASSOU DO PRAZO");
assert.equal(s.tom, "warn");
assert.equal(s.ordem, 0);
s = sit({}, { dia: "2026-12-06", hora: 12 });
assert.equal(s.selo, "PASSOU DO PRAZO", "depois do prazo mesmo sem o aviso gravado");
s = sit({ error: "Montagem cancelada por você. O roteiro..." });
assert.equal(s.selo, "MONTAGEM CANCELADA");
s = sit({ origin: "manual" });
assert.equal(s.selo, "CONFERIR O ROTEIRO");
assert.equal(s.prazo, undefined, "manual não tem prazo");
s = sit({ tipo: "lista", origin: "auto", script: lista });
assert.ok(/Sugestão de publicação: qui 10\/12 11h/.test(s.frase), s.frase);
s = sit({ status: "falhou", script: null, error: "Roteiro: Gemini fora do ar" });
assert.equal(s.selo, "O ROTEIRO NÃO SAIU");
assert.equal(s.passo, 2);
assert.ok(s.frase.includes("Gemini fora do ar") && !s.frase.includes("Roteiro:"));
assert.equal(s.acao.rotulo, "Pedir outro roteiro");
s = sit({ status: "aprovado" });
assert.equal(s.selo, "NA FILA");
assert.equal(s.passo, 3);
s = sit({ status: "gerando", progress: "g:42:Parte 5 de 12", partes: { feitas: [0, 1, 2, 3, 4], total } });
assert.equal(s.selo, "MONTANDO · 42%");
assert.ok(/^Montando: /.test(s.frase));
s = sit({ status: "falhou", error: "ffmpeg saiu com 1" });
assert.equal(s.selo, "A MONTAGEM PAROU");
assert.equal(s.passo, 3);
assert.equal(s.acao.rotulo, "Resolver");
s = sit({ status: "pronto" });
assert.equal(s.selo, "PRONTO PARA PUBLICAR");
assert.equal(s.passo, 4);
s = sit({ status: "pronto", youtube_status: "publicado" });
assert.equal(s.selo, "PUBLICADO ✓");
assert.equal(s.ordem, 9);
// Passos.
assert.equal(passoDoLongo(longoBase({})), 2);
assert.equal(passoDoLongo(longoBase({ status: "falhou", script: null, error: "Roteiro: x" })), 2);
assert.equal(passoDoLongo(longoBase({ status: "falhou", error: "ffmpeg" })), 3);
assert.equal(passoDoLongo(longoBase({ status: "pronto" })), 4);
// Ordem de "Para você agora".
const ordem = (o: Partial<Longo>) => sit(o).ordem;
assert.ok(ordem({ error: AVISO_PRAZO }) < ordem({}) && ordem({}) < ordem({ status: "falhou", error: "x" }) && ordem({ status: "falhou", error: "x" }) < ordem({ status: "pronto" }) && ordem({ status: "pronto" }) < ordem({ status: "gerando", progress: "g:1:Começando" }) && ordem({ status: "gerando", progress: "g:1:Começando" }) < ordem({ status: "aprovado" }) && ordem({ status: "aprovado" }) < ordem({ progress: "roteiro" }));
assert.equal(faltam(30), "faltam 1 d 6 h");
assert.equal(faltam(5.5), "faltam 5 h");
assert.equal(faltam(-1), "passou");

// (e) Id do YouTube.
for (const t of ["https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s", "https://youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/live/dQw4w9WgXcQ?feature=share", "https://studio.youtube.com/video/dQw4w9WgXcQ/edit", "dQw4w9WgXcQ"]) assert.equal(idDoYoutube(t), "dQw4w9WgXcQ", t);
assert.equal(idDoYoutube("https://exemplo.com/abc"), null);
assert.equal(idDoYoutube(""), null);
// Estilo TV: os problemas vêm da validação do TV (desfile ausente aponta para o campo "desfile").
const tvR: RoteiroLongo = {
  tipo: "resumo", estilo: "tv", edicao: 1, periodo: { ini: "2026-12-01", fim: "2026-12-07" }, gancho: { fala: "Uma pergunta para começar?" }, desfile: { fala: "" }, fechamentoFala: "Fim.",
  blocos: [{ posicao: 1, titulo_curto: "Jogo", rotulo: "Número um.", gancho: "Frase de abertura do bloco.", cenas: [{ fala: "Uma fala curta." }], jogo: "Jogo Exemplo" }],
  previas: [], pergunta: "Qual?", fechamento: "Comenta.", youtube: { titulos: ["t"], resumo: "r" }, miniatura: { a: ["a"], destaqueA: 0, b: ["b"] },
};
assert.ok(problemasDoRoteiro(tvR).some((p) => p.campo === "desfile"), "TV: desfile vazio aponta o campo");
assert.equal(problemasDoRoteiro(tvR).length, validarRoteiroLongo(tvR).length, "TV: um problema por erro");
console.log("ok");
