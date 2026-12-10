// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Roteiro do vídeo horizontal longo pelo Gemini (docs/video-horizontal.md, VH5): prompt, esquema, 1 correção automática.
// Entrada: as matérias escolhidas (do banco, ou pela URL pública no teste local). Saída: RoteiroLongo validado.
import { generateJson } from "~/lib/robot/gemini.server";
import { MARCA } from "~/marca";
import { limparLinks } from "~/social/core/texto";
import { lerEntrada, urlDaMateria } from "~/social/site.server";
import { cartoesDisponiveis, dadosDoPrompt } from "../cartoes";
import { fatosDe } from "../fatos.server";
import { dicaDoPost } from "../series.server";
import { indiceDoAlvo, LIMITES_LONGO, LIMITES_TV, limitesDoBloco, montarRoteiroLongo, validarRoteiroLongo, type MateriaLonga, type PedidoLongo, type RespostaLonga, type RoteiroLongo } from "./roteiro-longo";

const L = LIMITES_LONGO;

/** Instruções fixas do roteiro longo (tom aprovado pelo dono no VH1: sem gíria e uma piada curta por bloco). */
export function systemLongo(tipo: PedidoLongo["tipo"], lista?: PedidoLongo["lista"]): string {
  const LB = limitesDoBloco(tipo).alvo;
  // Lista: ranking em contagem regressiva (o nº 1 por último), ranking 1..N ou lista comum (o item mais forte é prometido).
  const regressiva = tipo === "lista" && lista?.ranking && lista.ordem === "decrescente";
  const formato =
    tipo === "resumo"
      ? `um "Resumo da semana" para o YouTube: contagem regressiva das notícias mais lidas da semana. As matérias vêm numeradas pela importância (matéria 0 = a número 1 da semana, que aparece por último).`
      : `um vídeo "Artigo-lista" para o YouTube a partir do artigo "${lista?.titulo ?? ""}": os itens da lista, na ordem em que vêm (matéria 0 = o primeiro a aparecer). ${
          !lista?.ranking
            ? "A lista NÃO é um ranking: não diga que um item é o número 1, o melhor de todos ou o primeiro lugar."
            : regressiva
              ? "É um ranking em contagem regressiva: o último item é o número 1."
              : "É um ranking na ordem 1, 2, 3…: o primeiro item é o número 1."
        }`;
  const ganchoLista = regressiva
    ? "Apresenta o tema da lista e PROMETE o número 1 SEM dizer qual é (nunca escreva o nome do último item no gancho nem nas prévias)."
    : lista?.ranking
      ? "Apresenta o tema da lista e conta que o número 1 abre a lista."
      : "Apresenta o tema da lista e promete um item forte mais para o fim, sem dizer qual é.";
  const previasLista = regressiva
    ? `no máximo 2: uma frase de até ${L.palavrasPrevia} palavras, com depoisDoBloco = índice do bloco na ORDEM DE EXIBIÇÃO (0 = o primeiro), lembrando que o número 1 ainda vem, sem dizer qual é.`
    : lista?.ranking
      ? "nenhuma (deixe a lista vazia)."
      : `no máximo 2, sempre ANTES do item mais forte: uma frase de até ${L.palavrasPrevia} palavras que dá vontade de ficar até ele (o nome aparece na tela; na fala, não diga o nome), com depoisDoBloco = índice do bloco na ORDEM DE EXIBIÇÃO.`;
  return `Você escreve o roteiro de ${formato} Canal do ${MARCA.site}, ${MARCA.descricao}. O texto será LIDO EM VOZ ALTA por um narrador, então escreva para o ouvido, em português do Brasil.

TOM
- Descontraído e divertido, de quem joga para quem joga, mas em português correto e claro, SEM gírias (nada de "deu ruim", "tá on", "bora", "hype", "parceiro", "mano", "top", "brabo", "rolê"). O humor vem das piadas e do ritmo, não de gíria. Termos próprios dos jogos (boss, DLC, patch) são permitidos. ${MARCA.tom}
- Cada bloco termina com UMA piada ou comentário curto e espirituoso (até 15 palavras), ligado ao assunto, sem ofender ninguém.
- Frases curtas, no máximo 18 palavras. Ritmo de apresentador MUITO animado, alegre e divertido, não de telejornal: empolgação de verdade, com exclamações e, de vez em quando, uma pergunta direta para quem assiste (a voz segue a pontuação).
- PROIBIDO: saudação ("olá", "fala, galera", "bem-vindos"), "nesta matéria", "neste vídeo", "no vídeo de hoje", "vamos ver", emoji, despedida e pedido para se inscrever (o fechamento é fixo).

FATOS
- Use SOMENTE o que está no texto das matérias e em DADOS. Não invente nome, número, data, preço, declaração nem fonte.
- Rumor é dito como rumor ("segundo rumores", "ainda não foi confirmado"). status.valor "confirmado" só se o texto diz que é oficial ou anunciado pela empresa; senão "rumor"; se não couber, omita o status.
- Números, preços e datas com ALGARISMOS, como no texto (R$ 74,97; 75%; 7 de dezembro; 2027). O sistema converte para a fala.

ESTRUTURA
- gancho: a abertura do vídeo, até ${L.palavrasGancho} palavras, sem "olá". ${tipo === "resumo" ? "Cita 2 ou 3 assuntos da semana e PROMETE o número 1 SEM dizer qual é (nunca escreva o nome do jogo da matéria 0 no gancho nem nas prévias)." : ganchoLista}
- blocos: EXATAMENTE um por matéria, com "materia" = o número dela. Cada bloco tem:
  - gancho: a primeira frase forte do bloco (o fato principal, com o número ou o nome que importa).
  - cenas: de ${L.cenas[0]} a ${L.cenas[1]}, cada uma com uma fala. A voz lê o gancho do bloco e em seguida as cenas: as cenas CONTINUAM o assunto e NUNCA repetem nem reescrevem a frase do gancho. Estrutura: fato, por que importa para quem joga, e a piada no fim da última cena.
  - Soma de palavras do gancho do bloco + falas das cenas: entre ${LB[0]} e ${LB[1]}.
  - titulo_curto: até ${L.tituloCurto} caracteres (vai no cartão do número e no capítulo do YouTube).
  - clima: "energia" (anúncio, lançamento, novidade boa), "tensao" (adiamento, polêmica, problema) ou "aventura" (recorde, mundo aberto, nostalgia).
  - cartao (opcional, no máximo 2 por bloco, cada tipo uma vez): só um dos tipos listados em CARTÕES da matéria e só na cena cuja fala cita o dado. "status" exige o campo status; "citacao" exige o campo citacao.
  - visual (opcional): "dividido" (trailer à esquerda e o cartão num painel à direita; só em cena com cartão), "trailer" ou "imagem". Na dúvida, omita.
  - citacao (opcional): uma frase dita por alguém que o texto cita pelo nome (texto até 120 caracteres, fonte = "Nome, cargo"). Não invente.
  - destaques: 1 ou 2 palavras curtas que aparecem LITERALMENTE na fala do bloco e merecem pular na tela (ex.: "ADIADO", "105 MIL", "DE GRAÇA").
- previas: ${tipo === "resumo" ? `uma a cada 2 blocos (no máximo metade do número de blocos): uma frase de até ${L.palavrasPrevia} palavras, com depoisDoBloco = índice do bloco na ORDEM DE EXIBIÇÃO (0 = o primeiro que aparece), lembrando que o número 1 ainda vem, sem dizer qual é.` : previasLista}${tipo === "lista" && !lista?.ranking ? `
- mais_forte: o número da matéria (item) mais forte da lista, o que mais prende quem assiste (de preferência não o primeiro).` : ""}
- pergunta: pergunta de opinião para o fim, até 80 caracteres, que dê para responder com uma palavra.
- titulos: 2 títulos para o YouTube, até ${L.titulo} caracteres cada, com 1 ou 2 palavras em MAIÚSCULAS e "| Resumo #N" no fim quando for Resumo (N = edição).
- resumo: 1 ou 2 frases para a descrição do YouTube.
- miniatura: "a" = de 3 a 6 palavras curtas que contam a novidade (destaqueA = índice da que fica em destaque); "b" = 2 a 4 palavras (nome curto do jogo + o que aconteceu).`;
}

/** Instruções do roteiro no estilo "programa de TV" (docs/video-formato-tv.md, TV8). O clássico fica em `systemLongo`. */
export function systemLongoTV(tipo: PedidoLongo["tipo"], lista?: PedidoLongo["lista"], n = 5): string {
  const T = LIMITES_TV;
  const LB = T.palavrasBloco;
  const formato =
    tipo === "resumo"
      ? `um "Resumo da semana" para o YouTube: as notícias mais lidas da semana, da menos importante para a mais importante. As matérias vêm numeradas pela importância (matéria 0 = a número 1 da semana, que aparece por último e é o destaque do vídeo).`
      : `um vídeo "Artigo-lista" para o YouTube a partir do artigo "${lista?.titulo ?? ""}": os itens da lista, na ordem em que vêm (matéria 0 = o primeiro a aparecer). ${
          !lista?.ranking ? "A lista NÃO é um ranking: não diga que um item é o número 1 nem o melhor de todos. O destaque é o item que você apontar em mais_forte." : lista.ordem === "decrescente" ? "É um ranking em contagem regressiva: o último item é o número 1 e é o destaque." : "É um ranking na ordem 1, 2, 3…: o primeiro item é o número 1 e é o destaque."
        }`;
  return `Você escreve o roteiro de ${formato} Canal do ${MARCA.site}, ${MARCA.descricao}. O vídeo é um PROGRAMA DE TV SOBRE GAMES: um apresentador conduz, os trailers dos jogos passam na tela e o texto será LIDO EM VOZ ALTA por um narrador, então escreva para o ouvido, em português do Brasil.

TOM
- Apresentador de programa de TV: calmo, seguro, simpático e sem pressa. Informa com clareza e deixa as imagens respirarem. Nada de gritaria nem de humor forçado: no máximo um comentário leve por bloco, e só se vier naturalmente.
- Português correto, SEM gírias (nada de "deu ruim", "bora", "hype", "mano", "top", "brabo"). Termos próprios dos jogos (boss, DLC, patch) são permitidos. ${MARCA.tom}
- Frases de 8 a 16 palavras (2 a 4 segundos falados), nunca mais de 24. No máximo 1 exclamação por bloco.
- PROIBIDO: saudação ("olá", "fala, galera", "bem-vindos"), "nesta matéria", "neste vídeo", "no vídeo de hoje", "vamos ver", emoji, despedida e pedido para se inscrever (o fechamento é fixo).

FATOS
- Use SOMENTE o que está no texto das matérias e em DADOS. Não invente nome, número, data, preço, declaração nem fonte.
- Rumor é dito como rumor ("segundo rumores", "ainda não foi confirmado"). status.valor "confirmado" só se o texto diz que é oficial ou anunciado pela empresa; senão "rumor"; se não couber, omita o status.
- Números, preços e datas com ALGARISMOS, como no texto (R$ 74,97; 75%; 7 de dezembro; 2027). O sistema converte para a fala.

ESTRUTURA
- gancho: a abertura, até ${T.palavrasGancho} palavras, sem "olá". Fala do jogo destaque PELO NOME (o que é e por que todos esperam) e termina numa pergunta que leva aos outros jogos (ex.: "Mas será que alguém teve coragem de lançar na mesma semana?").
- desfile: cerca de ${T.palavrasDesfilePorJogo} palavras por jogo mais uma frase curta de transição (máx. ${T.palavrasDesfilePorJogo * n + 10} palavras no total). Cita TODOS os jogos dos blocos, NA ORDEM EM QUE APARECEM NO VÍDEO (a ordem indicada em ORDEM DE EXIBIÇÃO no pedido, que NÃO é a ordem numérica das matérias), cada um com o nome exatamente como em "Jogo" da matéria, e fecha com uma frase curta de transição. Não use frases longas: o nome de cada jogo é dito com o trailer dele na tela. Para uma matéria que não é sobre um jogo específico, cite o assunto pelas palavras principais do titulo_curto dela.
- blocos: EXATAMENTE um por matéria, com "materia" = o número dela. Cada bloco tem:
  - gancho: frase de contexto que abre o bloco (ex.: "Para quem gosta de estratégia, a novidade da semana é…"), citando o jogo.
  - cenas: de ${L2(LIMITES_LONGO.cenas)} cenas com uma fala cada. A voz lê o gancho e em seguida as cenas: elas CONTINUAM o assunto e NUNCA repetem o gancho. Estrutura: o fato ou a sinopse, o que muda ou por que importa, e um detalhe opcional. A ÚLTIMA cena fecha com a data e as plataformas numa frase só (ex.: "…chega em 12 de dezembro para PS5, Xbox Series e PC.") quando DADOS tiver; sem data, diz o que se sabe ("ainda sem data marcada").
  - pausa (por cena, opcional): "curta" depois de uma frase que pede o trailer respirar (novidade visual, revelação); "longa" no máximo 1 por bloco; NUNCA na última cena (o fim do bloco já tem pausa). Na dúvida, "nenhuma".
  - Soma de palavras do gancho do bloco + falas das cenas: entre ${LB[0]} e ${LB[1]}.
  - titulo_curto: até ${LIMITES_LONGO.tituloCurto} caracteres (vai no capítulo do YouTube); COMEÇA pelo nome do jogo ou do assunto, do mesmo jeito que o desfile o cita.
  - clima: "energia", "tensao" ou "aventura".
  - status (opcional) e citacao (opcional: uma frase dita por alguém que o texto cita pelo nome, até 120 caracteres, fonte = "Nome, cargo"; não invente).
- fechamento_fala: 1 ou 2 frases de resumo da semana, até ${T.palavrasFechamento} palavras, sem pedir inscrição.
- pergunta: pergunta de opinião para o fim, até 80 caracteres, que dê para responder com uma palavra.
- titulos: 2 títulos para o YouTube, até ${LIMITES_LONGO.titulo} caracteres cada, com 1 ou 2 palavras em MAIÚSCULAS e "| Resumo #N" no fim quando for Resumo (N = edição).
- resumo: 1 ou 2 frases para a descrição do YouTube.
- miniatura: "a" = de 3 a 6 palavras curtas que contam a novidade (destaqueA = índice da que fica em destaque); "b" = 2 a 4 palavras (nome curto do jogo + o que aconteceu).${tipo === "lista" && !lista?.ranking ? `
- mais_forte: o número da matéria (item) mais forte da lista, o destaque do vídeo.` : ""}`;
}
const L2 = (r: readonly [number, number]) => `${r[0]} a ${r[1]}`;

const ENUM_CARTOES = ["preco", "lancamento", "nota", "requisitos", "gratis", "plataformas", "status", "citacao"];

const SCHEMA_LONGO = {
  type: "OBJECT",
  properties: {
    gancho: { type: "STRING" },
    blocos: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          materia: { type: "INTEGER", description: "número da matéria (0 = a primeira da lista)" },
          titulo_curto: { type: "STRING" },
          clima: { type: "STRING", enum: ["energia", "tensao", "aventura"] },
          gancho: { type: "STRING" },
          status: { type: "OBJECT", properties: { valor: { type: "STRING", enum: ["confirmado", "rumor"] }, fonte: { type: "STRING" } } },
          citacao: { type: "OBJECT", properties: { texto: { type: "STRING" }, fonte: { type: "STRING" } } },
          cenas: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { fala: { type: "STRING" }, visual: { type: "STRING", enum: ["trailer", "imagem", "dividido"] }, cartao: { type: "STRING", enum: ENUM_CARTOES } },
              required: ["fala"],
            },
          },
          destaques: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["materia", "titulo_curto", "clima", "gancho", "cenas"],
      },
    },
    previas: { type: "ARRAY", items: { type: "OBJECT", properties: { depoisDoBloco: { type: "INTEGER" }, fala: { type: "STRING" } }, required: ["depoisDoBloco", "fala"] } },
    mais_forte: { type: "INTEGER", description: "Lista sem ranking: número da matéria mais forte" },
    pergunta: { type: "STRING" },
    titulos: { type: "ARRAY", items: { type: "STRING" } },
    resumo: { type: "STRING" },
    miniatura: { type: "OBJECT", properties: { a: { type: "ARRAY", items: { type: "STRING" } }, destaqueA: { type: "INTEGER" }, b: { type: "ARRAY", items: { type: "STRING" } } } },
  },
  required: ["gancho", "blocos", "pergunta", "titulos", "resumo", "miniatura"],
};

const SCHEMA_LONGO_TV = {
  type: "OBJECT",
  properties: {
    gancho: { type: "STRING" },
    desfile: { type: "STRING", description: "cita todos os jogos na ordem de exibição" },
    blocos: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          materia: { type: "INTEGER", description: "número da matéria (0 = a primeira da lista)" },
          titulo_curto: { type: "STRING" },
          clima: { type: "STRING", enum: ["energia", "tensao", "aventura"] },
          gancho: { type: "STRING" },
          status: { type: "OBJECT", properties: { valor: { type: "STRING", enum: ["confirmado", "rumor"] }, fonte: { type: "STRING" } } },
          citacao: { type: "OBJECT", properties: { texto: { type: "STRING" }, fonte: { type: "STRING" } } },
          cenas: {
            type: "ARRAY",
            items: { type: "OBJECT", properties: { fala: { type: "STRING" }, pausa: { type: "STRING", enum: ["nenhuma", "curta", "longa"] } }, required: ["fala"] },
          },
        },
        required: ["materia", "titulo_curto", "clima", "gancho", "cenas"],
      },
    },
    fechamento_fala: { type: "STRING" },
    mais_forte: { type: "INTEGER", description: "Lista sem ranking: número da matéria mais forte" },
    pergunta: { type: "STRING" },
    titulos: { type: "ARRAY", items: { type: "STRING" } },
    resumo: { type: "STRING" },
    miniatura: { type: "OBJECT", properties: { a: { type: "ARRAY", items: { type: "STRING" } }, destaqueA: { type: "INTEGER" }, b: { type: "ARRAY", items: { type: "STRING" } } } },
  },
  required: ["gancho", "desfile", "blocos", "fechamento_fala", "pergunta", "titulos", "resumo", "miniatura"],
};

/** Texto do pedido: período, edição e as matérias com DADOS e CARTÕES de cada uma. */
export function promptLongo(p: PedidoLongo): string {
  const partes = p.materias.map((m, k) => {
    const dados = dadosDoPrompt(m.fatos);
    const cartoes = cartoesDisponiveis(m.fatos);
    const n = p.materias.length;
    const item = p.lista?.ranking ? ` (número ${p.lista.ordem === "decrescente" ? n - k : k + 1} da lista)` : ` (item ${k + 1})`;
    return `=== MATÉRIA ${k}${p.tipo === "resumo" ? ` (número ${k + 1} da semana)` : item} · ${m.secao}${m.rumor ? " · RUMOR" : ""}
Título: ${m.titulo}
${p.estilo === "tv" && m.jogo ? `Jogo: ${m.jogo}\n` : ""}Linha fina: ${m.excerpt}
${dados ? `DADOS\n${dados}\n` : ""}CARTÕES: ${[...cartoes, "status", "citacao"].join(", ")}
TEXTO
${m.texto}`;
  });
  const cab = p.lista ? ` · "${p.lista.titulo}" · ${p.lista.ranking ? (p.lista.ordem === "decrescente" ? "ranking em contagem regressiva" : "ranking 1..N") : "lista sem ranking"}` : "";
  // Estilo TV: a ordem em que os blocos aparecem (no Resumo é a contagem regressiva, o inverso da numeração das matérias).
  const exibicao = p.tipo === "resumo" ? [...p.materias.keys()].reverse() : [...p.materias.keys()];
  const ordemTV = p.estilo === "tv" ? `ORDEM DE EXIBIÇÃO (o desfile cita os jogos nesta ordem): ${exibicao.map((k) => `matéria ${k} (${p.materias[k].jogo ?? p.materias[k].titulo})`).join(" → ")}\n\n` : "";
  return `${ordemTV}${p.tipo === "resumo" ? `RESUMO DA SEMANA · edição ${p.edicao} · de ${p.periodo.ini} a ${p.periodo.fim}` : `ARTIGO-LISTA · edição ${p.edicao}${cab}`}

${partes.join("\n\n")}`;
}

/** Modelos do vídeo (os mesmos do vertical): GEMINI_MODEL_VIDEO na frente, se existir. */
const modelos = () => [process.env.GEMINI_MODEL_VIDEO, "gemini-3.5-flash-lite", "gemini-3.8-flash"].filter(Boolean) as string[];

/**
 * Pede o roteiro ao Gemini. Se a montagem ou a validação reprovar, devolve o motivo ao Gemini uma vez (mesmo padrão do vertical).
 * Sobrecarga (503) já tem nova tentativa e troca de modelo dentro do `generateJson`. Lança erro com a razão se não passar.
 */
export async function gerarRoteiroLongo(p: PedidoLongo, o: { log?: (m: string) => void } = {}): Promise<{ roteiro: RoteiroLongo; modelo: string; correcao: boolean }> {
  if (p.materias.length < 2) throw new Error("o roteiro longo precisa de pelo menos 2 matérias");
  const tv = p.estilo === "tv";
  const system = tv ? systemLongoTV(p.tipo, p.lista, p.materias.length) : systemLongo(p.tipo, p.lista);
  const prompt = promptLongo(p);
  const tentar = async (texto: string, temperature: number) => {
    const { data, model } = await generateJson<RespostaLonga>({ system, prompt: texto, schema: tv ? SCHEMA_LONGO_TV : SCHEMA_LONGO, temperature, modelos: modelos() });
    const m = montarRoteiroLongo(data, p);
    const erros = m.ok ? validarRoteiroLongo(m.roteiro) : [m.erro];
    return { m, erros, model };
  };
  let r = await tentar(prompt, 0.8);
  let correcao = false;
  if (r.erros.length) {
    o.log?.(`1ª versão recusada: ${r.erros.join("; ")}`);
    correcao = true;
    r = await tentar(`${prompt}\n\nCORREÇÃO OBRIGATÓRIA: o roteiro que você mandou foi recusado por: ${r.erros.join("; ")}. Escreva de novo, corrigindo exatamente isso e mantendo todas as outras regras.`, 0.6);
  }
  if (!r.m.ok || r.erros.length) throw new Error(`roteiro longo inválido: ${r.erros.join("; ")}`);
  return { roteiro: r.m.roteiro, modelo: r.model, correcao };
}

/** Os primeiros parágrafos (sem links), até ~2.500 caracteres: o bastante para fato + contexto sem estourar o pedido. */
const primeiros = (paragrafos: string[], n = 4) => paragrafos.slice(0, n).join("\n").slice(0, 2500);

/** Matéria do banco para o roteiro longo (null se não existir ou não estiver publicada). */
export async function materiaLongaDoPost(postId: number): Promise<MateriaLonga | null> {
  const e = await lerEntrada(postId, await dicaDoPost(postId));
  if (!e?.publicada) return null;
  const paragrafos = e.corpo.filter((b) => b.type === "p" || b.type === "quote").map((b) => limparLinks((b as { text: string }).text));
  const { appidDoPost } = await import("../fontes/steam.server");
  return {
    titulo: e.titulo,
    excerpt: e.excerpt,
    secao: e.section,
    texto: primeiros(paragrafos),
    url: urlDaMateria(e),
    jogo: e.jogoNome ?? null,
    appid: await appidDoPost(postId).catch(() => null),
    fatos: fatosDe(e),
    rumor: /rumor|vazamento|vazou/i.test(`${e.titulo} ${e.tags.join(" ")}`),
  };
}

const semTags = (h: string) =>
  h
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Só para o teste local (sem banco): lê título, linha fina e parágrafos da página pública da matéria. */
export async function materiaLongaDaUrl(url: string, extra: { jogo?: string; appid?: number } = {}): Promise<MateriaLonga> {
  const r = await fetch(url, { headers: { "User-Agent": `Mozilla/5.0 (${MARCA.video.userAgent})` }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const html = await r.text();
  const titulo = semTags(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "");
  const excerpt = semTags(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? "");
  const paragrafos = [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => semTags(m[1])).filter((t) => t.length > 60);
  const secao = /https?:\/\/[^/]+\/([^/]+)\//.exec(url)?.[1] ?? "noticias";
  return { titulo, excerpt, secao, texto: primeiros(paragrafos), url, jogo: extra.jogo ?? null, appid: extra.appid ?? null, fatos: { jogo: extra.jogo ?? null }, rumor: /rumor|vazamento|vazou/i.test(titulo) };
}

export interface Chamada {
  a: string;
  destaque: number;
  b: string;
}

const SCHEMA_CHAMADAS = {
  type: "OBJECT",
  properties: { opcoes: { type: "ARRAY", items: { type: "OBJECT", properties: { a: { type: "ARRAY", items: { type: "STRING" } }, destaque: { type: "INTEGER" }, b: { type: "ARRAY", items: { type: "STRING" } } }, required: ["a", "destaque", "b"] } } },
  required: ["opcoes"],
};

/** Botão "Sugerir chamadas": opções de texto para a miniatura, a partir do roteiro (o item prometido na frente). */
export async function sugerirChamadas(r: RoteiroLongo): Promise<Chamada[]> {
  const alvo = r.blocos[indiceDoAlvo(r)];
  const texto = (b: RoteiroLongo["blocos"][number]) => `${b.titulo_curto}: ${[b.gancho, ...b.cenas.map((c) => c.fala)].join(" ")}`;
  const { data } = await generateJson<{ opcoes?: { a?: string[]; destaque?: number; b?: string[] }[] }>({
    system: `Você cria o texto de miniaturas (thumbnails) de vídeos de games no YouTube, em português do Brasil. O texto precisa dar MUITA vontade de clicar: curto, forte, com curiosidade, surpresa ou novidade. Use SOMENTE fatos do material: nada de inventar, exagerar o que não aconteceu ou tratar rumor como confirmado. Sem emoji e sem ponto final; ? e ! são permitidos.
Devolva 6 opções bem diferentes entre si. "a" = de 2 a 5 palavras (destaque = índice da palavra mais forte); "b" = 2 ou 3 palavras (nome curto do jogo + o que aconteceu).`,
    prompt: `ASSUNTO PRINCIPAL\n${alvo ? texto(alvo) : ""}\n\nOUTROS ASSUNTOS DO VÍDEO\n${r.blocos.filter((b) => b !== alvo).map(texto).join("\n")}`,
    schema: SCHEMA_CHAMADAS,
    temperature: 1,
    modelos: modelos(),
  });
  const limpa = (w: string[] | undefined, max: number) => (w ?? []).flatMap((x) => String(x).split(/[\s,]+/)).filter(Boolean).slice(0, max).map((x) => x.toLocaleUpperCase("pt-BR"));
  return (data.opcoes ?? [])
    .map((o) => {
      const a = limpa(o.a, 8);
      return { a: a.join(" "), destaque: Math.max(0, Math.min(a.length - 1, Number(o.destaque) || 0)), b: limpa(o.b, 4).join(" ") };
    })
    .filter((o) => o.a && o.b)
    .slice(0, 6);
}
