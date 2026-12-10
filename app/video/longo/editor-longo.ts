// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Editor do vídeo longo (docs/video-horizontal.md, VH8), puro: aplica o formulário do painel ao roteiro salvo e reordena
// os blocos. Vale no navegador e no servidor.
import { limitarEscala } from "../render/miniatura-linhas";
import { contagemRegressiva, indiceDoAlvo, LIMITES_LONGO, rotuloDaPosicao, type BlocoLongo, type ClimaBloco, type RoteiroLongo, type TipoCartaoLongo, type VisualCena } from "./roteiro-longo";

const CLIMAS: ClimaBloco[] = ["energia", "tensao", "aventura"];
const VISUAIS: VisualCena[] = ["trailer", "imagem", "dividido"];
export const CARTOES_LONGO: TipoCartaoLongo[] = ["preco", "lancamento", "nota", "requisitos", "gratis", "plataformas", "status", "citacao"];

/** Posição e rótulo de cada bloco pela ordem de exibição: contagem regressiva (Resumo e Lista 7..1: o último é o nº 1) ou 1..N. */
export function numerarBlocos(r: RoteiroLongo): RoteiroLongo {
  const n = r.blocos.length;
  const reg = contagemRegressiva(r);
  return { ...r, blocos: r.blocos.map((b, i) => ({ ...b, posicao: reg ? n - i : i + 1, rotulo: rotuloDaPosicao(reg ? n - i : i + 1) })) };
}

/** Move o bloco `i` uma casa para cima (-1) ou para baixo (+1) e renumera. As prévias continuam no mesmo lugar. */
export function moverBloco(r: RoteiroLongo, i: number, dir: -1 | 1): RoteiroLongo {
  const j = i + dir;
  if (i < 0 || j < 0 || i >= r.blocos.length || j >= r.blocos.length) return r;
  const blocos = [...r.blocos];
  [blocos[i], blocos[j]] = [blocos[j], blocos[i]];
  return numerarBlocos({ ...r, blocos });
}

/** Índice do bloco que o vídeo promete (a arte das miniaturas sai dele): o nº 1, ou o item mais forte da Lista sem ranking. */
export function indiceNumeroUm(r: Pick<RoteiroLongo, "blocos"> & Partial<Pick<RoteiroLongo, "tipo" | "lista">>): number {
  return indiceDoAlvo({ tipo: r.tipo ?? "resumo", lista: r.lista, blocos: r.blocos });
}

/** Candidatas à arte das miniaturas, na ordem do painel: a arte grande (library_hero) e as primeiras imagens, sem repetir (até 8). */
export function opcoesArte<T>(arte: T | null | undefined, imagens: T[], max = 8): T[] {
  const out: T[] = [];
  for (const x of [arte, ...imagens]) if (x && !out.includes(x)) out.push(x);
  return out.slice(0, max);
}

/** Número do item de um bloco (não muda ao reordenar). */
export const itemDoBlocoNum = (b: BlocoLongo) => b.materia ?? b.posicao - 1;

/** Bloco de onde sai a arte das miniaturas: o item escolhido no painel ou, sem escolha, o prometido (nº 1). */
export function indiceDaArte(r: RoteiroLongo): number {
  const k = r.miniatura.arteItem != null ? r.blocos.findIndex((b) => itemDoBlocoNum(b) === r.miniatura.arteItem) : -1;
  return k >= 0 ? k : indiceNumeroUm(r);
}

/** A arte escolhida (índice fora do alcance = a 1ª). */
export const arteEscolhida = <T,>(opcoes: T[], k: number | undefined): T | undefined => opcoes[Number.isInteger(k) && k! >= 0 && k! < opcoes.length ? k! : 0];

const limpa = (v: string | null | undefined, max = 600) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const palavras = (v: string | null | undefined) =>
  limpa(v, 200)
    .split(/[\s,]+/)
    .map((x) => x.toUpperCase())
    .filter(Boolean);

/** "105 mil, 75%" → ["105 MIL", "75%"] (os destaques podem ter espaço). */
const porVirgula = (v: string | null | undefined) =>
  limpa(v, 200)
    .split(",")
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean);

/**
 * Aplica os campos do formulário do editor ao roteiro salvo. Campo ausente = mantém o que havia (o formulário pode mandar só
 * uma parte). Cena com fala vazia é removida (mínimo 1 por bloco).
 */
export function aplicarFormulario(r: RoteiroLongo, get: (k: string) => string | null): RoteiroLongo {
  const tem = (k: string) => get(k) !== null;
  const blocos: BlocoLongo[] = r.blocos.map((b, i) => {
    const p = `b${i}_`;
    const status = get(`${p}status`);
    const clima = get(`${p}clima`);
    const cenas = b.cenas
      .map((c, k) => {
        const q = `${p}c${k}_`;
        const visual = get(`${q}visual`);
        const cartao = get(`${q}cartao`);
        const out = { ...c, fala: tem(`${q}fala`) ? limpa(get(`${q}fala`), 400) : c.fala };
        const pausa = get(`${q}pausa`);
        if (pausa !== null) {
          if (pausa === "curta" || pausa === "longa") out.pausa = pausa;
          else delete out.pausa;
        }
        if (visual !== null) {
          if (VISUAIS.includes(visual as VisualCena)) out.visual = visual as VisualCena;
          else delete out.visual;
        }
        if (cartao !== null) {
          if (CARTOES_LONGO.includes(cartao as TipoCartaoLongo)) out.cartao = cartao as TipoCartaoLongo;
          else delete out.cartao;
        }
        return out;
      })
      .filter((c) => c.fala);
    const fatos = { ...(b.fatos ?? {}) };
    const novoStatus = status === "confirmado" || status === "rumor" ? status : status === "" ? null : b.status ?? null;
    if (fatos.status && novoStatus) fatos.status = { ...fatos.status, valor: novoStatus };
    if (!novoStatus) delete fatos.status;
    return {
      ...b,
      titulo_curto: tem(`${p}titulo`) ? limpa(get(`${p}titulo`), LIMITES_LONGO.tituloCurto) : b.titulo_curto,
      status: novoStatus,
      clima: clima && CLIMAS.includes(clima as ClimaBloco) ? (clima as ClimaBloco) : b.clima,
      ...(["normal", "baixo", "mudo"].includes(get(`${p}som`) ?? "") ? { somTrailer: get(`${p}som`) as BlocoLongo["somTrailer"] } : b.somTrailer ? { somTrailer: b.somTrailer } : {}),
      gancho: tem(`${p}gancho`) ? limpa(get(`${p}gancho`), 300) : b.gancho,
      cenas: cenas.length ? cenas : b.cenas.slice(0, 1),
      destaques: tem(`${p}destaques`) ? porVirgula(get(`${p}destaques`)).slice(0, 2) : b.destaques,
      fatos,
    };
  });
  const previas = r.previas.map((pv, k) => ({ ...pv, fala: tem(`previa_${k}`) ? limpa(get(`previa_${k}`), 200) : pv.fala })).filter((pv) => pv.fala);
  const titulos = [0, 1].map((k) => (tem(`yt_titulo_${k}`) ? limpa(get(`yt_titulo_${k}`), 100) : (r.youtube.titulos[k] ?? ""))).filter(Boolean);
  const miniA = tem("mini_a") ? palavras(get("mini_a")).slice(0, 8) : r.miniatura.a;
  const dA = tem("mini_destaque") && get("mini_destaque") !== "" ? Number(get("mini_destaque")) : Number.NaN;
  // "k" (imagem k do item prometido) ou "item:k" (imagem k de outro item).
  const escolha = /^(?:(\d+):)?(\d+)$/.exec(get("mini_arte") ?? "");
  const arte = escolha ? Number(escolha[2]) : Number.NaN;
  const arteItem = escolha?.[1] != null ? Number(escolha[1]) : undefined;
  // Lista sem ranking: o item mais forte (número da matéria), que a prévia promete.
  const forte = tem("lista_forte") && get("lista_forte") !== "" ? Number(get("lista_forte")) : Number.NaN;
  const lista = r.lista && !r.lista.ranking && Number.isInteger(forte) && r.blocos.some((b) => b.materia === forte) ? { ...r.lista, maisForte: forte } : r.lista;
  return {
    ...r,
    ...(lista ? { lista } : {}),
    gancho: { fala: tem("gancho") ? limpa(get("gancho"), 300) : r.gancho.fala },
    ...(r.desfile ? { desfile: { fala: tem("desfile") ? limpa(get("desfile"), 400) || r.desfile.fala : r.desfile.fala } } : {}),
    ...(r.fechamentoFala !== undefined ? { fechamentoFala: tem("fechamento_fala") ? limpa(get("fechamento_fala"), 300) : r.fechamentoFala } : {}),
    blocos,
    previas,
    pergunta: tem("pergunta") ? limpa(get("pergunta"), 90) : r.pergunta,
    fechamento: tem("fechamento") ? limpa(get("fechamento"), 90) || r.fechamento : r.fechamento,
    youtube: { titulos, resumo: tem("yt_resumo") ? limpa(get("yt_resumo"), 500) : r.youtube.resumo },
    miniatura: {
      ...(tem("mini_escala_a") ? { escalaA: limitarEscala(Number(get("mini_escala_a"))) } : r.miniatura.escalaA != null ? { escalaA: r.miniatura.escalaA } : {}),
      ...(tem("mini_escala_b") ? { escalaB: limitarEscala(Number(get("mini_escala_b"))) } : r.miniatura.escalaB != null ? { escalaB: r.miniatura.escalaB } : {}),
      a: miniA,
      destaqueA: Number.isInteger(dA) && dA >= 0 && dA < miniA.length ? dA : Math.min(r.miniatura.destaqueA, Math.max(0, miniA.length - 1)),
      b: tem("mini_b") ? palavras(get("mini_b")).slice(0, 4) : r.miniatura.b,
      ...(Number.isInteger(arte) && arte >= 0 && arte < 8
        ? { arte, ...(arteItem != null ? { arteItem } : {}) }
        : { ...(r.miniatura.arte != null ? { arte: r.miniatura.arte } : {}), ...(r.miniatura.arteItem != null ? { arteItem: r.miniatura.arteItem } : {}) }),
    },
  };
}

/** Todas as falas do roteiro (para estimar os créditos da voz: 1 crédito por caractere). */
export const falasDoLongo = (r: RoteiroLongo) =>
  r.estilo === "tv"
    ? [r.gancho.fala, r.desfile?.fala ?? "", `${r.fechamentoFala ?? ""} ${r.pergunta} ${r.fechamento}`, ...r.blocos.flatMap((b) => [b.gancho, ...b.cenas.map((c) => c.fala)])].filter(Boolean)
    : [r.gancho.fala, ...r.previas.map((p) => p.fala), `${r.pergunta} ${r.fechamento}`, ...r.blocos.flatMap((b) => [b.rotulo, b.gancho, ...b.cenas.map((c) => c.fala)])];
export const caracteresDoLongo = (r: RoteiroLongo) => falasDoLongo(r).join(" ").length;
