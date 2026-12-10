// NÚCLEO (copiar igual para outro site; dias e horas vêm de MARCA.video.longo.calendario)
// Funções PURAS da página do YouTube (docs/video-horizontal-pagina.md, YP1): situação do vídeo em uma frase, passo do fluxo,
// problemas do roteiro em linguagem humana (com o campo onde corrigir), etapas da montagem, estimativas e o id de um link do
// YouTube. Sem `node:*` e sem `*.server` (o tipo `Longo` entra só como tipo).
import type { Longo } from "./fila-longo.server";
import { AVISO_PRAZO, diaDePublicacao, instanteBR, proximoDia, type CalendarioLongo } from "./calendario";
import { contarPalavras, contem, ehTV, indiceDoAlvo, LIMITES_LONGO, limitesDoBloco, mostraRanking, PROIBIDAS_LONGO, validarRoteiroLongo, type RoteiroLongo } from "./roteiro-longo";

export type Tom = "acc" | "warn" | "neutro";

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const dataCurta = (dia: string) => dia.split("-").reverse().slice(0, 2).join("/");
const diaSemana = (dia: string) => SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()];
/** "dom 06/12 9h". */
export const quandoCurto = (dia: string, hora: number) => `${diaSemana(dia)} ${dataCurta(dia)} ${hora}h`;
/** Dia (Brasília) de um instante guardado em UTC ("2026-11-29T06:00:00.000Z" ou "2026-11-29 06:00:00"). */
export const diaBR = (utc: string) => new Date(new Date(/Z|[+-]\d\d:?\d\d$/.test(utc) ? utc : `${utc.replace(" ", "T")}Z`).getTime() - 3 * 3600_000).toISOString().slice(0, 10);

/** Nome do vídeo na tela: "Resumo #3 · 23/11 a 29/11" / "Lista #2 · título do artigo". */
export const nomeDoLongo = (l: Pick<Longo, "tipo" | "edicao" | "periodo_ini" | "periodo_fim" | "script">, maxTitulo = 48) =>
  l.tipo === "resumo"
    ? `Resumo #${l.edicao} · ${dataCurta(l.periodo_ini)} a ${dataCurta(l.periodo_fim)}`
    : `Lista #${l.edicao}${l.script?.lista?.titulo ? ` · ${l.script.lista.titulo.length > maxTitulo ? `${l.script.lista.titulo.slice(0, maxTitulo - 1)}…` : l.script.lista.titulo}` : ` · ${dataCurta(l.periodo_ini)}`}`;

/** "5:12" (minutos:segundos); "" sem duração. */
export const mmss = (s: number | null | undefined) => (s == null ? "" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);

/** "faltam 1 d 6 h" / "faltam 5 h" / "passou". */
export function faltam(horas: number): string {
  if (horas <= 0) return "passou";
  const h = Math.floor(horas);
  return h >= 24 ? `faltam ${Math.floor(h / 24)} d ${h % 24} h` : `faltam ${Math.max(1, h)} h`;
}

/** O roteiro falhou (ou nem existe) e o vídeo ainda não foi montado? Então é o passo 2. */
const falhaDoRoteiro = (l: Pick<Longo, "status" | "script" | "error">) => l.status === "falhou" && (!l.script || /^Roteiro:|^O roteiro não terminou/.test(l.error ?? ""));

/** Passo do fluxo em que o vídeo está: 2 conferir, 3 montar, 4 publicar (o 1 é "Escolher", antes de existir). */
export function passoDoLongo(l: Pick<Longo, "status" | "script" | "error">): 2 | 3 | 4 {
  if (l.status === "pronto") return 4;
  if (l.status === "aprovado" || l.status === "gerando") return 3;
  if (l.status === "falhou" && !falhaDoRoteiro(l)) return 3;
  return 2;
}

export interface Situacao {
  passo: 2 | 3 | 4;
  selo: string;
  tom: Tom;
  frase: string;
  prazo?: { texto: string; faltaH: number; contagem: string };
  acao: { rotulo: string; href: string };
  /** Ordem em "Para você agora" (0 = primeiro); 9 = publicado. */
  ordem: number;
}

const curto = (t: string | null, n = 140) => (t ?? "").replace(/^Roteiro:\s*/, "").replace(/\s+/g, " ").trim().slice(0, n);
const pct = (progress: string | null) => {
  const m = /^g:(\d+):/.exec(progress ?? "");
  return m ? Number(m[1]) : 0;
};

/** A frase que conta a história do vídeo (tabela "Situação do vídeo" do plano). */
export function situacaoDoLongo(l: Longo, agora: { dia: string; hora: number }, cal: CalendarioLongo): Situacao {
  const href = `/admin/videos/youtube/${l.id}`;
  const acao = (rotulo: string) => ({ rotulo, href });
  if (l.progress === "roteiro") return { passo: 2, selo: "ESCREVENDO O ROTEIRO", tom: "neutro", frase: "O Gemini está escrevendo o roteiro. Leva até 3 min; pode sair da página.", acao: acao("Ver"), ordem: 6 };
  if (l.status === "pronto") {
    if (l.youtube_status === "publicado") return { passo: 4, selo: "PUBLICADO ✓", tom: "neutro", frase: "Publicado no YouTube.", acao: acao("Abrir"), ordem: 9 };
    return { passo: 4, selo: "PRONTO PARA PUBLICAR", tom: "acc", frase: "Vídeo pronto. Falta subir no YouTube.", acao: acao("Publicar"), ordem: 3 };
  }
  if (l.status === "gerando") return { passo: 3, selo: `MONTANDO · ${pct(l.progress)}%`, tom: "acc", frase: `Montando: ${etapaAtualDaMontagem(l)}. Pode fechar a página.`, acao: acao("Ver andamento"), ordem: 4 };
  if (l.status === "aprovado") return { passo: 3, selo: "NA FILA", tom: "neutro", frase: "Aprovado. Esperando o servidor terminar outro vídeo para começar.", acao: acao("Ver andamento"), ordem: 5 };
  if (l.status === "falhou") {
    if (falhaDoRoteiro(l)) return { passo: 2, selo: "O ROTEIRO NÃO SAIU", tom: "warn", frase: `O Gemini não conseguiu escrever o roteiro: ${curto(l.error)}. Peça outro; não gasta crédito.`, acao: acao("Pedir outro roteiro"), ordem: 2 };
    return { passo: 3, selo: "A MONTAGEM PAROU", tom: "warn", frase: `A montagem parou: ${curto(l.error)}. Tentar de novo continua de onde parou.`, acao: acao("Resolver"), ordem: 2 };
  }
  // Rascunho (aguardando).
  if (/^Montagem cancelada/.test(l.error ?? "")) return { passo: 2, selo: "MONTAGEM CANCELADA", tom: "neutro", frase: "Você cancelou a montagem. O roteiro e as partes prontas estão guardados; aprove de novo quando quiser.", acao: acao("Conferir o roteiro"), ordem: 1 };
  if (l.tipo === "resumo" && l.origin === "auto") {
    const criado = diaBR(l.created_at);
    const dia = proximoDia(criado, cal.resumo.prazoDia);
    const faltaH = (instanteBR(dia, cal.resumo.prazoHora).getTime() - instanteBR(agora.dia, agora.hora).getTime()) / 3600_000;
    if (l.error === AVISO_PRAZO || faltaH <= 0) return { passo: 2, selo: "PASSOU DO PRAZO", tom: "warn", frase: `Passou de ${quandoCurto(dia, cal.resumo.prazoHora)}. Ele não sai sozinho, mas você ainda pode aprovar e publicar à mão.`, acao: acao("Conferir o roteiro"), ordem: 0 };
    const quando = quandoCurto(dia, cal.resumo.prazoHora);
    return { passo: 2, selo: "CONFERIR O ROTEIRO", tom: "acc", frase: `O roteiro está pronto e espera você. Aprove até ${quando} para sair no domingo.`, prazo: { texto: quando, faltaH, contagem: faltam(faltaH) }, acao: acao("Conferir o roteiro"), ordem: 1 };
  }
  const sug = l.tipo === "lista" ? ` Sugestão de publicação: ${quandoCurto(diaDePublicacao("lista", diaBR(l.created_at), cal), cal.lista.publicarHora)}.` : "";
  return { passo: 2, selo: "CONFERIR O ROTEIRO", tom: "acc", frase: `O roteiro está pronto e espera você.${sug}`, acao: acao("Conferir o roteiro"), ordem: 1 };
}

// ---------------------------------------------------------------- números do tempo

/** Palavras → segundos de voz (150 palavras por minuto). */
export const segundosDaFala = (palavras: number) => Math.round(palavras / 2.5);

/** Faixa do item em segundos (ideal e aceita), pelo tipo do vídeo. */
export function faixaEmSegundos(tipo: "resumo" | "lista") {
  const f = limitesDoBloco(tipo);
  const s = (p: readonly [number, number]): [number, number] => [segundosDaFala(p[0]), segundosDaFala(p[1])];
  return { alvo: s(f.alvo), aceito: s(f.aceito) };
}

/** Duração e créditos de voz de um vídeo com `n` itens (estimativa para o Passo 1; o real vem do roteiro). */
export function estimativaLongo(tipo: "resumo" | "lista", n: number, previas = 2): { segundos: number; creditos: number } {
  if (tipo === "lista") return { segundos: n * 30, creditos: 430 + n * 490 };
  return { segundos: 12 + 4 + n * 40 + previas * 3 + 6 + 12, creditos: 430 + n * 610 };
}

// ---------------------------------------------------------------- problemas em linguagem humana

export interface Problema {
  texto: string;
  /** Nome do campo do formulário (ou id da âncora) onde corrigir. */
  campo: string;
}

/**
 * Um problema para cada regra de `validarRoteiroLongo` (mesma quantidade), em português simples, com o campo onde corrigir. O
 * teste confere que as duas listas andam juntas.
 */
export function problemasDoRoteiro(r: RoteiroLongo): Problema[] {
  // Estilo TV: as mensagens da validação já estão em português; só falta dizer em que campo corrigir.
  if (ehTV(r)) {
    return validarRoteiroLongo(r).map((texto) => {
      const bl = /^bloco (\d+)/.exec(texto);
      const campo = /desfile/.test(texto) ? "desfile" : /fechamento_fala/.test(texto) ? "fechamento_fala" : bl ? `b${Number(bl[1]) - 1}_gancho` : /^gancho/.test(texto) ? "gancho" : "outras-acoes";
      return { texto: texto.charAt(0).toUpperCase() + texto.slice(1) + ".", campo };
    });
  }
  const out: Problema[] = [];
  const L = LIMITES_LONGO;
  if (!r.blocos.length) out.push({ texto: "O roteiro veio sem itens. Peça outro roteiro em Outras ações.", campo: "outras-acoes" });
  const gp = contarPalavras(r.gancho.fala);
  if (gp > L.palavrasGancho) out.push({ texto: `A primeira frase do vídeo está longa (${gp} palavras; o máximo é ${L.palavrasGancho}). Corte um pedaço.`, campo: "gancho" });
  const LB = limitesDoBloco(r.tipo);
  const fa = faixaEmSegundos(r.tipo).aceito;
  r.blocos.forEach((b, i) => {
    const n = contarPalavras(b.gancho) + b.cenas.reduce((a, c) => a + contarPalavras(c.fala), 0);
    if (n < LB.aceito[0] || n > LB.aceito[1]) {
      const curtoDemais = n < LB.aceito[0];
      out.push({ texto: `O item #${b.posicao} (${b.titulo_curto}) está ${curtoDemais ? "curto" : "longo"}: ≈ ${segundosDaFala(n)} s (aceito de ${fa[0]} a ${fa[1]} s). ${curtoDemais ? "Acrescente" : "Corte"} uma frase.`, campo: `b${i}_gancho` });
    }
    if (b.titulo_curto.length > L.tituloCurto) out.push({ texto: `O título na tela do item #${b.posicao} passou de ${L.tituloCurto} letras.`, campo: `b${i}_titulo` });
    if (b.cenas.length < 1 || b.cenas.length > 5) out.push({ texto: `O item #${b.posicao} precisa ter de 2 a 4 trechos de fala.`, campo: `b${i}_gancho` });
    const comCartao = b.cenas.map((c, k) => (c.cartao ? k : -1)).filter((k) => k >= 0);
    if (comCartao.length > L.cartoesPorBloco) out.push({ texto: `O item #${b.posicao} tem mais de ${L.cartoesPorBloco} dados na tela. Tire um em Ajustes avançados.`, campo: `b${i}_c${comCartao[L.cartoesPorBloco]}_cartao` });
  });
  r.previas.forEach((p, k) => {
    const n = contarPalavras(p.fala);
    if (n > L.palavrasPrevia) out.push({ texto: `A chamada 'Ainda vem' nº ${k + 1} está longa (${n} palavras; máx. ${L.palavrasPrevia}).`, campo: `previa_${k}` });
  });
  // Frases de robô: o primeiro campo que as contém.
  const campos: { campo: string; onde: string; texto: string }[] = [
    { campo: "gancho", onde: "da primeira frase do vídeo", texto: r.gancho.fala },
    ...r.previas.map((p, k) => ({ campo: `previa_${k}`, onde: "de uma chamada 'Ainda vem'", texto: p.fala })),
    ...r.blocos.flatMap((b, i) => [
      { campo: `b${i}_gancho`, onde: `do item #${b.posicao}`, texto: b.gancho },
      ...b.cenas.map((c, k) => ({ campo: `b${i}_c${k}_fala`, onde: `do item #${b.posicao}`, texto: c.fala })),
    ]),
  ];
  for (const f of PROIBIDAS_LONGO) {
    const achou = campos.find((c) => contem(c.texto, f));
    if (achou) out.push({ texto: `Tire "${f}" ${achou.onde}: soa como robô.`, campo: achou.campo });
  }
  // O nome do #1 não pode aparecer na primeira frase nem nas chamadas.
  const um = r.tipo === "resumo" || (r.lista?.ranking && r.lista.ordem === "decrescente") ? r.blocos.find((b) => b.posicao === 1) : undefined;
  const nomeUm = um?.jogo ?? um?.fatos?.jogo ?? "";
  const pedacos = [nomeUm, ...nomeUm.split(":")].map((x) => x.trim()).filter((x) => x.length >= 4);
  const dizOUm = (t: string) => pedacos.some((nome) => contem(t, nome));
  if (dizOUm(r.gancho.fala) || r.previas.some((p) => dizOUm(p.fala))) {
    const k = dizOUm(r.gancho.fala) ? -1 : r.previas.findIndex((p) => dizOUm(p.fala));
    out.push({ texto: `A primeira frase (ou uma chamada 'Ainda vem') conta o nome do #1 (${nomeUm}). Prometa sem dizer qual é.`, campo: k < 0 ? "gancho" : `previa_${k}` });
  }
  if (r.youtube.titulos.length < 1) out.push({ texto: "Falta o título do vídeo no YouTube.", campo: "yt_titulo_0" });
  r.youtube.titulos.forEach((t, k) => {
    if (t.length > L.titulo) out.push({ texto: `O título ${k + 1} do YouTube tem ${t.length} letras (máx. ${L.titulo}).`, campo: `yt_titulo_${k}` });
  });
  if (!r.miniatura.a.length || !r.miniatura.b.length) out.push({ texto: "Faltam as palavras da miniatura.", campo: r.miniatura.a.length ? "mini_b" : "mini_a" });
  return out;
}

// ---------------------------------------------------------------- montagem

export type EstadoEtapa = "feita" | "atual" | "futura";

/** Nomes das partes, na ordem em que o vídeo é montado (mesma ordem de `ordemPartes` em scripts/video/horizontal.ts). */
export function nomesDasPartes(r: RoteiroLongo): string[] {
  const out = ["Abertura", "Vinheta"];
  const rank = mostraRanking(r);
  r.blocos.forEach((b, i) => {
    out.push(rank ? `#${b.posicao} ${b.titulo_curto}` : b.titulo_curto);
    r.previas.forEach((p) => {
      if (p.depoisDoBloco === i && i < r.blocos.length - 1) out.push("Chamada 'Ainda vem'");
    });
  });
  out.push("Final", "Tela final");
  return out;
}

const ETAPAS = ["Preparar", "Gravar a narração", "Montar as cenas", "Juntar vídeo e som", "Miniaturas e vídeos curtos"];

function indiceDaEtapa(l: Pick<Longo, "status" | "progress" | "partes">): number {
  if (l.status !== "gerando") return -1;
  const m = /^g:(\d+):(.*)$/.exec(l.progress ?? "");
  if (!m) return 0;
  if (Number(m[1]) >= 99) return 4;
  const rotulo = m[2];
  if (/^Parte \d+ de \d+/.test(rotulo) || (l.partes?.feitas.length && !/^Juntando/.test(rotulo))) return 2;
  if (/^Juntando/.test(rotulo)) return 3;
  if (/^Gerando a narração/.test(rotulo)) return 1;
  return 0;
}

/** "Montar as cenas (5 de 12)" etc., para a frase da situação. */
function etapaAtualDaMontagem(l: Longo): string {
  const k = indiceDaEtapa(l);
  if (k === 2 && l.partes) {
    const atual = nomesDasPartes(l.script ?? ({ blocos: [], previas: [], tipo: l.tipo } as unknown as RoteiroLongo))[l.partes.feitas.length];
    return atual ? `${atual.startsWith("#") ? "item " : ""}${atual}` : "montando as cenas";
  }
  return (ETAPAS[Math.max(0, k)] ?? ETAPAS[0]).toLowerCase();
}

export interface EtapasMontagem {
  etapas: { nome: string; estado: EstadoEtapa }[];
  partes: { nome: string; estado: EstadoEtapa }[];
  pct: number;
  feitas: number;
  total: number;
}

/** Etapas com nomes em português e o estado de cada parte, a partir de `progress` ("g:42:Parte 4 de 9") e de `partes`. */
export function etapasDaMontagem(l: Pick<Longo, "status" | "progress" | "partes" | "script">): EtapasMontagem {
  const atual = indiceDaEtapa(l);
  const nomes = l.script ? nomesDasPartes(l.script) : [];
  const feitasSet = new Set(l.partes?.feitas ?? []);
  const total = l.partes?.total ?? nomes.length;
  const feitas = feitasSet.size;
  const primeiraPendente = nomes.findIndex((_, i) => !feitasSet.has(i));
  const partes = nomes.map((nome, i) => ({ nome, estado: (feitasSet.has(i) ? "feita" : atual === 2 && i === primeiraPendente ? "atual" : "futura") as EstadoEtapa }));
  const etapas = ETAPAS.map((nome, i) => ({
    nome: i === 2 && total ? `${nome} (${Math.min(feitas, total)} de ${total})` : nome,
    estado: (atual < 0 ? "futura" : i < atual ? "feita" : i === atual ? "atual" : "futura") as EstadoEtapa,
  }));
  return { etapas, partes, pct: l.status === "gerando" ? pct(l.progress) : 0, feitas, total };
}

// ---------------------------------------------------------------- YouTube

/** ID de 11 caracteres de um link do YouTube (youtu.be, watch?v=, shorts, live, Studio) ou do próprio ID; senão null. */
export function idDoYoutube(texto: string): string | null {
  const t = texto.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t;
  const m = /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/live\/|\/embed\/|studio\.youtube\.com\/video\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(t);
  return m ? m[1] : null;
}

/** O alvo do vídeo promete (índice do bloco), reexportado para a tela não importar dois módulos. */
export { indiceDoAlvo };
