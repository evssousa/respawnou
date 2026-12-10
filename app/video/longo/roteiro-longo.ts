// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Roteiro do vídeo horizontal longo (docs/video-horizontal.md): "Resumo da semana" (contagem regressiva) e "Artigo-lista".
// Tipos, montagem a partir da resposta do Gemini e validação, puros (sem rede, sem disco).
import { cartoesDisponiveis, type FatosVideo, type TipoCartao } from "../cartoes";

export type ClimaBloco = "energia" | "tensao" | "aventura";
export type VisualCena = "trailer" | "imagem" | "dividido";
/** Cartões do horizontal: os do vertical + status (confirmado/rumor) e citação da fonte. */
export type TipoCartaoLongo = TipoCartao | "status" | "citacao";

export interface CenaLonga {
  fala: string;
  /** Visual pedido para a cena; "dividido" = trailer à esquerda e o cartão num painel à direita. */
  visual?: VisualCena;
  cartao?: TipoCartaoLongo;
  /** Estilo TV: silêncio do locutor DEPOIS desta fala, só o trailer com som cheio ("curta" ≈ 2 s, "longa" ≈ 4,5 s). */
  pausa?: "curta" | "longa";
}

/** Estilo TV: nível do som do trailer no bloco ("baixo" = trailer com diálogo que briga com o locutor; "mudo" = sem o som dele). */
export type SomTrailer = "normal" | "baixo" | "mudo";

export interface FatosLongo extends Partial<FatosVideo> {
  status?: { valor: "confirmado" | "rumor"; fonte: string };
  citacao?: { texto: string; fonte: string };
}

export interface BlocoLongo {
  /** 7..1 no Resumo (contagem regressiva); 1..N na Lista. */
  posicao: number;
  /** Até 34 caracteres: vai no cartão do número e no capítulo. */
  titulo_curto: string;
  status?: "confirmado" | "rumor" | null;
  clima?: ClimaBloco;
  /** "Número três." (parte de voz separada; o corte vertical não usa). */
  rotulo: string;
  /** 1ª frase forte do bloco (= gancho do corte vertical). */
  gancho: string;
  /** 2 a 4 cenas (= cenas do corte vertical). */
  cenas: CenaLonga[];
  fatos?: FatosLongo;
  /** 1–2 palavras que "pulam" gigantes na tela quando a fala as diz (ex.: "ADIADO", "105 MIL", "GRÁTIS"). Cada uma precisa
   *  aparecer na fala do bloco; a 1ª palavra do destaque é a que marca o instante. */
  destaques?: string[];
  jogo?: string;
  appid?: number;
  url?: string;
  /** Estilo TV: som do trailer deste bloco (padrão "normal"). */
  somTrailer?: SomTrailer;
  /** Matéria de origem (gravada pelo servidor; não muda ao reordenar os blocos). */
  postId?: number;
  /** Índice da matéria/item no pedido (na Lista, o item do artigo; não muda ao reordenar). */
  materia?: number;
  /** Materiais já baixados (caminhos locais no teste; no servidor, /media/...). */
  materiais?: { trailer?: string; imagens: string[]; arte?: string; credito?: string; publishers?: string[]; /** De onde veio o trailer: loja da Steam ou o vídeo incorporado na matéria. */ origem?: "steam" | "materia" };
}

/** Formato do Artigo-lista (VH11), lido do artigo: ranking (intertítulos numerados) e o sentido da contagem. */
export interface FormatoLista {
  /** Título do artigo (vai na vinheta). */
  titulo: string;
  /** Intertítulos numerados = ranking (o número aparece no cartão e no capítulo). */
  ranking: boolean;
  /** "decrescente" = contagem regressiva, o nº 1 por último (como no Resumo); "crescente" = na ordem 1..N. */
  ordem: "crescente" | "decrescente";
  /** Lista sem ranking: a matéria (item) mais forte, que a prévia promete ("AINDA VEM: <item>"). */
  maisForte?: number;
}

export interface RoteiroLongo {
  tipo: "resumo" | "lista";
  /** Ausente = "classico". "tv" = programa de TV (docs/video-formato-tv.md): trailer com som sob a voz, sem música de fundo. */
  estilo?: "classico" | "tv";
  /** Estilo TV: fala que cita todos os jogos, na ordem em que aparecem (um trecho de cada jogo na tela). */
  desfile?: { fala: string };
  /** Estilo TV: 1–2 frases de resumo antes da pergunta final. */
  fechamentoFala?: string;
  edicao: number;
  /** Só na Lista. */
  lista?: FormatoLista;
  /** AAAA-MM-DD. */
  periodo: { ini: string; fim: string };
  gancho: { fala: string };
  /** Na ordem de exibição (#3, #2, #1 no Resumo). */
  blocos: BlocoLongo[];
  previas: { depoisDoBloco: number; fala: string }[];
  pergunta: string;
  /** Fechamento falado curto ("Comenta aqui embaixo."). */
  fechamento: string;
  youtube: { titulos: string[]; resumo: string };
  /** Palavras das miniaturas: A (até 8 palavras, uma em destaque) e B (até 4 ao lado do "#1"). `arte` = qual das
   *  candidatas do bloco nº 1 vai no fundo (0 = arte grande da Steam; 1..3 = screenshots; ver `opcoesArte`). */
  miniatura: { a: string[]; destaqueA: number; b: string[]; arte?: number; /** Item de onde sai a arte (sem ele, o prometido). */ arteItem?: number; /** Ajuste do tamanho da letra (1 = automático). */ escalaA?: number; escalaB?: number };
}

/** Estilo "programa de TV" (docs/video-formato-tv.md). */
export const ehTV = (r: Pick<RoteiroLongo, "estilo">) => r.estilo === "tv";

export const contarPalavras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

/** Limites do roteiro longo (o prompt pede o miolo; o validador aceita uma folga). A Lista usa blocos mais curtos. */
export const LIMITES_LONGO = {
  palavrasBloco: [70, 115] as const,
  palavrasBlocoAceito: [45, 130] as const,
  palavrasGancho: 26,
  palavrasPrevia: 16,
  titulo: 60,
  tituloCurto: 34,
  cenas: [2, 4] as const,
  cartoesPorBloco: 2,
  /** Lista: 5 a 7 itens de 30–35 s (~4 min). */
  palavrasBlocoLista: [60, 90] as const,
  palavrasBlocoListaAceito: [38, 100] as const,
};

/** Limites do estilo TV (docs/video-formato-tv.md, TV8): frases de até 16 palavras no prompt (24 aceitas), gancho de até 50. */
export const LIMITES_TV = {
  palavrasBloco: [60, 100] as const,
  palavrasBlocoAceito: [30, 125] as const,
  palavrasGancho: 50,
  palavrasGanchoAceito: 60,
  /** Desfile: ≈ 6 palavras por jogo mais uma frase de transição (o prompt pede isso; o validador aceita 10 por jogo). */
  palavrasDesfilePorJogo: 6,
  palavrasDesfileAceitoPorJogo: 10,
  palavrasFechamento: 30,
  /** O prompt pede frases de até 24 palavras; o validador só recusa acima de 28. */
  palavrasFrase: 28,
};

/** Faixa de palavras do bloco (alvo e aceita) pelo tipo do vídeo. */
export const limitesDoBloco = (tipo: "resumo" | "lista", estilo?: "classico" | "tv") =>
  estilo === "tv"
    ? { alvo: LIMITES_TV.palavrasBloco, aceito: LIMITES_TV.palavrasBlocoAceito }
    : tipo === "lista"
    ? { alvo: LIMITES_LONGO.palavrasBlocoLista, aceito: LIMITES_LONGO.palavrasBlocoListaAceito }
    : { alvo: LIMITES_LONGO.palavrasBloco, aceito: LIMITES_LONGO.palavrasBlocoAceito };

type ComFormato = Pick<RoteiroLongo, "tipo" | "lista">;
/** Contagem regressiva (o nº 1 por último): o Resumo e a Lista "decrescente". */
export const contagemRegressiva = (r: ComFormato) => r.tipo === "resumo" || r.lista?.ordem === "decrescente";
/** O número do bloco vale como ranking (cartão, capítulo "#3 …", chip do corte): Resumo e Lista com ranking. */
export const mostraRanking = (r: ComFormato) => r.tipo === "resumo" || !!r.lista?.ranking;

/**
 * Bloco que o vídeo promete (índice na ordem de exibição): o nº 1 no Resumo e na Lista com ranking; na Lista sem ranking, o
 * item mais forte. É dele o trailer do gancho e das prévias e a arte das miniaturas.
 */
export function indiceDoAlvo(r: Pick<RoteiroLongo, "tipo" | "lista" | "blocos">): number {
  if (!r.blocos.length) return 0;
  if (r.tipo === "lista" && !r.lista?.ranking && r.lista?.maisForte != null) {
    const k = r.blocos.findIndex((b) => b.materia === r.lista!.maisForte);
    if (k >= 0) return k;
  }
  const um = r.blocos.findIndex((b) => b.posicao === 1);
  return um >= 0 ? um : r.blocos.length - 1;
}

/** Prévia só antes do bloco prometido (depois dele não há o que prometer). */
export const previaValida = (r: Pick<RoteiroLongo, "tipo" | "lista" | "blocos">, depoisDoBloco: number) =>
  Number.isInteger(depoisDoBloco) && depoisDoBloco >= 0 && depoisDoBloco <= r.blocos.length - 2 && depoisDoBloco < indiceDoAlvo(r);

/** Texto do quadro da prévia: "AINDA VEM" + "O #1 DA SEMANA" / "O #1 DA LISTA" / o título do item mais forte. */
export function textoDaPrevia(r: Pick<RoteiroLongo, "tipo" | "lista" | "blocos">): [string, string] {
  if (r.tipo === "resumo") return ["Ainda vem", "O #1 da semana"];
  if (r.lista?.ranking) return ["Ainda vem", "O #1 da lista"];
  return ["Ainda vem", r.blocos[indiceDoAlvo(r)]?.titulo_curto ?? "O melhor da lista"];
}

/** Frases que denunciam roteiro de robô (o validador recusa e o Gemini corrige). */
export const PROIBIDAS_LONGO = ["nesta matéria", "neste vídeo", "no vídeo de hoje", "vamos ver", "olá", "fala, galera", "fala galera", "e aí, galera", "sejam bem-vindos", "bem-vindos"];

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Contém a frase como palavras inteiras (sem acento): "olá" não casa dentro de "coláveis". */
export const contem = (texto: string, frase: string) => {
  const f = semAcento(frase).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${f}($|[^a-z0-9])`).test(semAcento(texto));
};
const NUMEROS = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"];
/** "Número três." (parte de voz separada antes do bloco). */
export const rotuloDaPosicao = (n: number) => `Número ${NUMEROS[n] ?? n}.`;

/** Uma matéria de entrada do roteiro longo (texto já limpo e os fatos do vertical). */
export interface MateriaLonga {
  titulo: string;
  excerpt: string;
  secao: string;
  /** Os primeiros parágrafos, sem links. */
  texto: string;
  url: string;
  jogo?: string | null;
  appid?: number | null;
  fatos: FatosVideo;
  /** Título ou tags falam em rumor/vazamento: o status nunca sai "confirmado". */
  rumor?: boolean;
}

/** Pedido do roteiro: no Resumo, `materias[0]` é a nº 1 da semana (a última a aparecer); na Lista, a ordem da lista. */
export interface PedidoLongo {
  tipo: "resumo" | "lista";
  edicao: number;
  periodo: { ini: string; fim: string };
  materias: MateriaLonga[];
  /** Só na Lista: título do artigo e formato (sem `maisForte`, que vem do Gemini). */
  lista?: Omit<FormatoLista, "maisForte">;
  /** Ausente = "classico". "tv" = programa de TV (docs/video-formato-tv.md): outro prompt e outro esquema. */
  estilo?: "classico" | "tv";
}

/** O que o Gemini devolve (esquema em roteiro-longo.server.ts). */
export interface RespostaLonga {
  gancho?: string;
  blocos?: {
    materia?: number;
    titulo_curto?: string;
    clima?: string;
    gancho?: string;
    status?: { valor?: string; fonte?: string } | null;
    citacao?: { texto?: string; fonte?: string } | null;
    cenas?: { fala?: string; visual?: string; cartao?: string; pausa?: string }[];
    destaques?: string[];
  }[];
  /** Estilo TV: fala que cita todos os jogos na ordem de exibição. */
  desfile?: string;
  /** Estilo TV: 1–2 frases de resumo antes da pergunta. */
  fechamento_fala?: string;
  previas?: { depoisDoBloco?: number; fala?: string }[];
  /** Lista sem ranking: número da matéria (item) mais forte. */
  mais_forte?: number;
  pergunta?: string;
  titulos?: string[];
  resumo?: string;
  miniatura?: { a?: string[]; destaqueA?: number; b?: string[] };
}

const palavraNorm = (w: string) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const palavrasNorm = (t: string) => t.split(/\s+/).map(palavraNorm).filter(Boolean);

/** Tira do começo de uma fala a frase de abertura repetida (igual, ou uma 1ª frase quase igual). A voz lê o gancho e depois as cenas. */
export function semAberturaRepetida(gancho: string, fala: string): string {
  const g = palavrasNorm(gancho);
  if (g.length < 3) return fala;
  let resto = fala.trim();
  for (;;) {
    const w = resto.split(/\s+/).filter(Boolean);
    let k = 0;
    let achou = 0;
    while (k < w.length && achou < g.length) {
      const n = palavraNorm(w[k]);
      if (n && n !== g[achou]) break;
      if (n) achou++;
      k++;
    }
    if (achou === g.length) {
      resto = w.slice(k).join(" ").replace(/^[\s,;:.!?…–—-]+/, "");
      continue;
    }
    const frase = /^[\s\S]*?[.!?…]+(?=\s|$)/.exec(resto)?.[0] ?? resto;
    const f = palavrasNorm(frase);
    const comuns = f.filter((x) => g.includes(x)).length;
    if (f.length >= 4 && comuns / Math.max(f.length, g.length) >= 0.8) {
      resto = resto.slice(frase.length).trim();
      continue;
    }
    break;
  }
  return resto ? resto[0].toLocaleUpperCase("pt-BR") + resto.slice(1) : "";
}

/** Cenas sem a frase de abertura repetida no começo; cena que fica vazia sai (se sobrar pelo menos uma). */
export function cenasSemRepeticao<T extends { fala: string }>(gancho: string, cenas: T[]): T[] {
  if (!cenas.length) return cenas;
  const primeira = { ...cenas[0], fala: semAberturaRepetida(gancho, cenas[0].fala) };
  if (primeira.fala) return [primeira, ...cenas.slice(1)];
  if (cenas.length === 1) return cenas;
  return cenasSemRepeticao(gancho, cenas.slice(1));
}

/** Aplica a limpeza a um roteiro já salvo. */
export const roteiroSemRepeticao = (r: RoteiroLongo): RoteiroLongo => ({ ...r, blocos: r.blocos.map((b) => ({ ...b, cenas: cenasSemRepeticao(b.gancho, b.cenas) })) });

const txt = (v: unknown, max = 600) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const CLIMAS: ClimaBloco[] = ["energia", "tensao", "aventura"];
const VISUAIS: VisualCena[] = ["trailer", "imagem", "dividido"];

/**
 * Monta o RoteiroLongo a partir da resposta do Gemini e das matérias. O que é dado vem do código, não do Gemini: posição,
 * rótulo, jogo, appid, link, fatos. Cartão sem dado, destaque que não está na fala, citação de fonte que a matéria não cita e
 * "confirmado" em rumor são descartados aqui, sem recusar. Erro só quando falta o essencial (gancho, bloco de uma matéria, cenas).
 */
export function montarRoteiroLongo(resp: RespostaLonga, pedido: PedidoLongo): { ok: true; roteiro: RoteiroLongo } | { ok: false; erro: string } {
  const n = pedido.materias.length;
  const tv = pedido.estilo === "tv";
  const gancho = txt(resp?.gancho, 300);
  if (!gancho) return { ok: false, erro: "faltou o gancho de abertura" };
  type BlocoResp = NonNullable<RespostaLonga["blocos"]>[number];
  const porMateria = new Map<number, BlocoResp>();
  (resp.blocos ?? []).forEach((b, i) => {
    const k = Number.isInteger(b?.materia) ? Number(b.materia) : i;
    if (k >= 0 && k < n && !porMateria.has(k)) porMateria.set(k, b);
  });
  const faltam = pedido.materias.map((_, k) => k).filter((k) => !porMateria.has(k));
  if (faltam.length) return { ok: false, erro: `faltou o bloco da matéria ${faltam.join(", ")} (um bloco por matéria, com "materia" = o número dela)` };
  // Resumo: contagem regressiva (a nº 1 por último). Lista: na ordem do artigo (que já pode ser regressiva, 7..1).
  const ordem = pedido.tipo === "resumo" ? [...Array(n).keys()].reverse() : [...Array(n).keys()];
  const regressiva = contagemRegressiva({ tipo: pedido.tipo, lista: pedido.lista as FormatoLista | undefined });
  const posicaoDe = (iExib: number) => (regressiva ? n - iExib : iExib + 1);
  const blocos: BlocoLongo[] = [];
  for (const k of ordem) {
    const m = pedido.materias[k];
    const b = porMateria.get(k)!;
    const cenasBrutas = (b.cenas ?? []).map((c) => ({ fala: txt(c?.fala, 400), visual: c?.visual, cartao: c?.cartao, pausa: c?.pausa })).filter((c) => c.fala);
    if (!cenasBrutas.length) return { ok: false, erro: `o bloco da matéria ${k} veio sem cenas` };
    const ganchoBloco = txt(b.gancho, 300);
    if (!ganchoBloco) return { ok: false, erro: `o bloco da matéria ${k} veio sem gancho` };
    let status: "confirmado" | "rumor" | null = b.status?.valor === "confirmado" || b.status?.valor === "rumor" ? b.status.valor : null;
    if (m.rumor && status === "confirmado") status = "rumor";
    const fonteStatus = txt(b.status?.fonte, 60);
    const citTexto = txt(b.citacao?.texto, 160);
    const citFonte = txt(b.citacao?.fonte, 80);
    const fatos: FatosLongo = { ...m.fatos, jogo: m.fatos.jogo ?? m.jogo ?? null };
    if (status && fonteStatus) fatos.status = { valor: status, fonte: fonteStatus };
    // Citação só se quem disse aparece no texto da matéria (o Gemini não inventa a fonte).
    const quem = citFonte.split(",")[0].trim();
    if (citTexto && quem.length >= 3 && semAcento(m.texto).includes(semAcento(quem))) fatos.citacao = { texto: citTexto, fonte: citFonte };
    const permitidos = new Set<string>([...cartoesDisponiveis(m.fatos), ...(fatos.status ? ["status"] : []), ...(fatos.citacao ? ["citacao"] : [])]);
    const usados = new Set<string>();
    const cenas: CenaLonga[] = cenasSemRepeticao(ganchoBloco, cenasBrutas).map((c, ci, todas) => {
      const out: CenaLonga = { fala: c.fala };
      // Estilo TV: só a fala e a pausa do locutor ("nenhuma" = ausente; nunca na última cena, o fim do bloco já tem a sua).
      if (tv) {
        if ((c.pausa === "curta" || c.pausa === "longa") && ci < todas.length - 1) out.pausa = c.pausa;
        return out;
      }
      if (VISUAIS.includes(c.visual as VisualCena)) out.visual = c.visual as VisualCena;
      if (c.cartao && permitidos.has(c.cartao) && !usados.has(c.cartao) && usados.size < LIMITES_LONGO.cartoesPorBloco) {
        usados.add(c.cartao);
        out.cartao = c.cartao as TipoCartaoLongo;
      }
      // Tela dividida sem cartão: o painel da direita ficaria vazio, vira o visual automático.
      if (out.visual === "dividido" && !out.cartao) delete out.visual;
      return out;
    });
    const falaToda = [ganchoBloco, ...cenas.map((c) => c.fala)].join(" ");
    const destaques = (tv ? [] : b.destaques ?? [])
      .map((d) => txt(d, 24).toUpperCase())
      .filter((d) => d && contem(falaToda, d))
      .slice(0, 2);
    const posicao = pedido.tipo === "resumo" ? k + 1 : posicaoDe(blocos.length);
    blocos.push({
      posicao,
      materia: k,
      titulo_curto: txt(b.titulo_curto, LIMITES_LONGO.tituloCurto) || txt(m.titulo, LIMITES_LONGO.tituloCurto),
      status,
      clima: CLIMAS.includes(b.clima as ClimaBloco) ? (b.clima as ClimaBloco) : "energia",
      rotulo: rotuloDaPosicao(posicao),
      gancho: ganchoBloco,
      cenas,
      fatos,
      ...(destaques.length ? { destaques } : {}),
      ...(m.jogo ? { jogo: m.jogo } : {}),
      ...(m.appid ? { appid: m.appid } : {}),
      url: m.url,
    });
  }
  // Lista sem ranking: o item mais forte (o Gemini aponta; sem resposta válida, o último).
  let lista: FormatoLista | undefined;
  if (pedido.tipo === "lista") {
    const base = pedido.lista ?? { titulo: "", ranking: false, ordem: "crescente" as const };
    const mf = Number(resp.mais_forte);
    lista = base.ranking ? { ...base } : { ...base, maisForte: Number.isInteger(mf) && mf >= 0 && mf < n ? mf : n - 1 };
  }
  const alvo = { tipo: pedido.tipo, lista, blocos };
  const previas = (tv ? [] : resp.previas ?? [])
    .map((p) => ({ depoisDoBloco: Number(p?.depoisDoBloco), fala: txt(p?.fala, 200) }))
    .filter((p) => p.fala && previaValida(alvo, p.depoisDoBloco))
    .slice(0, Math.floor(n / 2));
  const titulos = (resp.titulos ?? []).map((t) => txt(t, 200)).filter(Boolean).slice(0, 2);
  const a = (resp.miniatura?.a ?? []).map((w) => txt(w, 20).toUpperCase()).filter(Boolean).slice(0, 8);
  const bm = (resp.miniatura?.b ?? []).map((w) => txt(w, 20).toUpperCase()).filter(Boolean).slice(0, 4);
  const dA = Number(resp.miniatura?.destaqueA);
  const destaqueA = Number.isInteger(dA) && dA >= 0 && dA < a.length ? dA : Math.max(0, a.length - 1);
  return {
    ok: true,
    roteiro: {
      tipo: pedido.tipo,
      ...(tv ? { estilo: "tv" as const, desfile: { fala: txt(resp.desfile, 500) }, fechamentoFala: txt(resp.fechamento_fala, 300) } : {}),
      edicao: pedido.edicao,
      ...(lista ? { lista } : {}),
      periodo: pedido.periodo,
      gancho: { fala: gancho },
      blocos,
      previas,
      pergunta: txt(resp.pergunta, 90),
      fechamento: "Comenta aqui embaixo.",
      youtube: { titulos, resumo: txt(resp.resumo, 500) },
      miniatura: { a, destaqueA, b: bm },
    },
  };
}

/** Problemas do roteiro (lista vazia = ok). Limites de docs/video-horizontal.md. */
export function validarRoteiroLongo(r: RoteiroLongo): string[] {
  if (ehTV(r)) return validarRoteiroTV(r);
  const erros: string[] = [];
  const L = LIMITES_LONGO;
  if (!r.blocos.length) erros.push("sem blocos");
  if (contarPalavras(r.gancho.fala) > L.palavrasGancho) erros.push(`gancho com ${contarPalavras(r.gancho.fala)} palavras (máx. ${L.palavrasGancho})`);
  const LB = limitesDoBloco(r.tipo);
  r.blocos.forEach((b, i) => {
    const n = contarPalavras(b.gancho) + b.cenas.reduce((a, c) => a + contarPalavras(c.fala), 0);
    if (n < LB.aceito[0] || n > LB.aceito[1]) erros.push(`bloco ${i + 1} (${b.titulo_curto}) com ${n} palavras (precisa de ${LB.alvo[0]} a ${LB.alvo[1]})`);
    if (b.titulo_curto.length > L.tituloCurto) erros.push(`bloco ${i + 1}: título curto com mais de ${L.tituloCurto} caracteres`);
    if (b.cenas.length < 1 || b.cenas.length > 5) erros.push(`bloco ${i + 1}: ${b.cenas.length} cenas (${L.cenas[0]} a ${L.cenas[1]})`);
    if (b.cenas.filter((c) => c.cartao).length > L.cartoesPorBloco) erros.push(`bloco ${i + 1}: mais de ${L.cartoesPorBloco} cartões`);
  });
  for (const p of r.previas) if (contarPalavras(p.fala) > L.palavrasPrevia) erros.push(`prévia com ${contarPalavras(p.fala)} palavras (máx. ${L.palavrasPrevia})`);
  // Frases de robô em qualquer fala.
  const falas = [r.gancho.fala, ...r.previas.map((p) => p.fala), ...r.blocos.flatMap((b) => [b.gancho, ...b.cenas.map((c) => c.fala)])];
  for (const f of PROIBIDAS_LONGO) if (falas.some((x) => contem(x, f))) erros.push(`não use "${f}"`);
  // O gancho e as prévias prometem o nº 1 sem dizer qual é (Resumo e Lista em contagem regressiva com ranking).
  const um = r.tipo === "resumo" || (r.lista?.ranking && r.lista.ordem === "decrescente") ? r.blocos.find((b) => b.posicao === 1) : undefined;
  const nomeUm = um?.jogo ?? um?.fatos?.jogo ?? "";
  // "Hollow Knight: Silksong" → o nome todo, "Hollow Knight" e "Silksong".
  const pedacos = [nomeUm, ...nomeUm.split(":")].map((x) => x.trim()).filter((x) => x.length >= 4);
  if (pedacos.some((nome) => [r.gancho.fala, ...r.previas.map((p) => p.fala)].some((x) => contem(x, nome))))
    erros.push(`o gancho e as prévias não podem dizer o nome do número 1 (${nomeUm}): prometa sem revelar`);
  if (r.youtube.titulos.length < 1) erros.push("faltaram os títulos do YouTube");
  r.youtube.titulos.forEach((t, i) => {
    if (t.length > L.titulo) erros.push(`título ${i + 1} do YouTube com ${t.length} caracteres (máx. ${L.titulo})`);
  });
  if (!r.miniatura.a.length || !r.miniatura.b.length) erros.push("faltaram as palavras das miniaturas");
  return erros;
}

/** Nomes pelos quais o desfile pode citar o jogo do bloco: o nome inteiro, os pedaços antes/depois de ":" e o título curto (≥ 4 letras). */
function nomesDoJogo(b: BlocoLongo): string[] {
  const jogo = b.jogo ?? b.fatos?.jogo ?? "";
  return [jogo, ...jogo.split(":"), b.titulo_curto].map((x) => semAcento(x).trim()).filter((x) => x.length >= 4);
}

/** Palavras de 4+ letras do nome (sem acento), para achar o bloco no desfile mesmo quando o Gemini abrevia ("The Witcher 4 no TGA" → "Witcher 4"). */
const palavrasChave = (t: string) => semAcento(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !["para", "sobre", "como", "mais", "novo", "nova", "sem"].includes(w));

/**
 * Confere o desfile: cada bloco, na ordem de exibição, precisa ser citado depois do anterior. O bloco conta como citado se o desfile traz o
 * nome do jogo ou o título curto inteiro, ou pelo menos metade das palavras-chave de um deles (notícia sem jogo, como um guia, só tem o título).
 */
export function conferirDesfile(r: Pick<RoteiroLongo, "blocos">, fala: string): string[] {
  const t = semAcento(fala);
  const erros: string[] = [];
  let cursor = 0;
  for (const b of r.blocos) {
    const inteiros = nomesDoJogo(b);
    const posicoes = (de: number) => {
      const achados = inteiros.map((nome) => t.indexOf(nome, de)).filter((i) => i >= 0);
      if (achados.length) return achados;
      for (const fonte of [b.jogo ?? b.fatos?.jogo ?? "", b.titulo_curto]) {
        const ws = palavrasChave(fonte);
        const idx = ws.map((w) => t.indexOf(w, de)).filter((i) => i >= 0);
        if (ws.length && idx.length >= Math.ceil(ws.length / 2)) return idx;
      }
      return [];
    };
    const achados = posicoes(cursor);
    if (achados.length) {
      cursor = Math.min(...achados) + 1;
      continue;
    }
    const emQualquerLugar = posicoes(0).length > 0;
    erros.push(emQualquerLugar ? `o desfile cita "${b.jogo ?? b.titulo_curto}" fora da ordem de exibição` : `o desfile não cita "${b.jogo ?? b.titulo_curto}" (cite todos os jogos, na ordem em que aparecem)`);
  }
  return erros;
}

/** Validação do estilo TV (TV8): sem a regra de esconder o nº 1; desfile com todos os jogos na ordem; pausas e frases limitadas. */
function validarRoteiroTV(r: RoteiroLongo): string[] {
  const erros: string[] = [];
  const L = LIMITES_TV;
  if (!r.blocos.length) erros.push("sem blocos");
  const g = contarPalavras(r.gancho.fala);
  if (g > L.palavrasGanchoAceito) erros.push(`gancho com ${g} palavras (máx. ${L.palavrasGancho})`);
  // O gancho fala do jogo destaque (o nº 1) pelo nome.
  const alvo = r.blocos[indiceDoAlvo(r)];
  if (alvo && conferirDesfile({ blocos: [alvo] }, r.gancho.fala).length) erros.push(`o gancho precisa falar do destaque do vídeo (${alvo.jogo ?? alvo.titulo_curto}) pelo nome`);
  const d = r.desfile?.fala ?? "";
  if (!d.trim()) erros.push("faltou o desfile (a fala que cita todos os jogos)");
  else {
    const maxD = L.palavrasDesfileAceitoPorJogo * r.blocos.length + 15;
    if (contarPalavras(d) > maxD) erros.push(`desfile com ${contarPalavras(d)} palavras (máx. ${L.palavrasDesfilePorJogo * r.blocos.length + 10}, cerca de ${L.palavrasDesfilePorJogo} por jogo)`);
    erros.push(...conferirDesfile(r, d));
  }
  if (contarPalavras(r.fechamentoFala ?? "") > L.palavrasFechamento + 10) erros.push(`fechamento_fala com mais de ${L.palavrasFechamento} palavras`);
  const LB = limitesDoBloco(r.tipo, "tv");
  r.blocos.forEach((b, i) => {
    const n = contarPalavras(b.gancho) + b.cenas.reduce((a, c) => a + contarPalavras(c.fala), 0);
    if (n < LB.aceito[0] || n > LB.aceito[1]) erros.push(`bloco ${i + 1} (${b.titulo_curto}) com ${n} palavras (precisa de ${LB.alvo[0]} a ${LB.alvo[1]})`);
    if (b.titulo_curto.length > LIMITES_LONGO.tituloCurto) erros.push(`bloco ${i + 1}: título curto com mais de ${LIMITES_LONGO.tituloCurto} caracteres`);
    if (b.cenas.length < 1 || b.cenas.length > 5) erros.push(`bloco ${i + 1}: ${b.cenas.length} cenas`);
    if (b.cenas.filter((c) => c.pausa === "longa").length > 1) erros.push(`bloco ${i + 1}: no máximo 1 pausa longa por bloco`);
    for (const f of [b.gancho, ...b.cenas.map((c) => c.fala)])
      for (const frase of f.split(/(?<=[.!?…])\s+/)) if (contarPalavras(frase) > L.palavrasFrase) erros.push(`bloco ${i + 1}: frase com ${contarPalavras(frase)} palavras (máx. ${L.palavrasFrase}): "${frase.slice(0, 40)}…"`);
  });
  const falas = [r.gancho.fala, d, r.fechamentoFala ?? "", ...r.blocos.flatMap((b) => [b.gancho, ...b.cenas.map((c) => c.fala)])];
  for (const f of PROIBIDAS_LONGO) if (falas.some((x) => contem(x, f))) erros.push(`não use "${f}"`);
  if (r.youtube.titulos.length < 1) erros.push("faltaram os títulos do YouTube");
  r.youtube.titulos.forEach((t, i) => {
    if (t.length > LIMITES_LONGO.titulo) erros.push(`título ${i + 1} do YouTube com ${t.length} caracteres (máx. ${LIMITES_LONGO.titulo})`);
  });
  if (!r.miniatura.a.length || !r.miniatura.b.length) erros.push("faltaram as palavras das miniaturas");
  return erros;
}

/** Avisos do estilo TV que não bloqueiam: a última cena do bloco deveria dizer a data quando o jogo tem lançamento. */
export function avisosTV(r: RoteiroLongo): string[] {
  if (!ehTV(r)) return [];
  const avisos: string[] = [];
  r.blocos.forEach((b, i) => {
    const ultima = b.cenas[b.cenas.length - 1]?.fala ?? "";
    if (b.fatos?.lancamento && !/\d/.test(ultima) && !/janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro/i.test(ultima))
      avisos.push(`bloco ${i + 1} (${b.titulo_curto}): a última cena não diz a data de lançamento`);
  });
  return avisos;
}
