// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Cortes verticais de um vídeo longo (docs/video-horizontal.md, VH10), puro: quais blocos viram corte, o roteiro vertical de
// cada um (mesmos textos do bloco = mesma voz no cache = 0 crédito), o chip e os fatos dos cartões.
import { montarFala, type ItemPronuncia } from "../../../scripts/video/falar";
import { cartoesDisponiveis, type FatosVideo, type TipoCartao } from "../cartoes";
import type { Roteiro } from "../roteiro";
import { indiceDoAlvo, type BlocoLongo, type RoteiroLongo } from "./roteiro-longo";

/** Série do corte em `video_jobs` (a chave única é `(post_id, serie)`; na Lista todos os cortes são da mesma matéria). */
export const serieDoCorte = (longoId: number, bloco: number) => `corte-l${longoId}-${bloco}`;
export const ehSerieDeCorte = (serie: string | null | undefined) => /^corte-l\d+-\d+$/.test(serie ?? "");

/**
 * Índices (na ordem de exibição) dos blocos que viram corte: os `n` primeiros do ranking (#1, #2, #3...). Na Lista sem ranking,
 * o item mais forte primeiro e depois os da ordem do vídeo.
 */
export function blocosDoCorte(r: Pick<RoteiroLongo, "blocos"> & Partial<Pick<RoteiroLongo, "tipo" | "lista">>, n: number): number[] {
  const ordem = r.blocos
    .map((b, i) => ({ i, pos: b.posicao }))
    .sort((a, b) => a.pos - b.pos)
    .map((x) => x.i);
  if (r.tipo === "lista" && !r.lista?.ranking) {
    const alvo = indiceDoAlvo({ tipo: "lista", lista: r.lista, blocos: r.blocos });
    return [alvo, ...ordem.filter((i) => i !== alvo)].slice(0, Math.max(0, n));
  }
  return ordem.slice(0, Math.max(0, n));
}

/** Chip da abertura e da moldura do corte: "#3 DA SEMANA" (Resumo), "#3 DA LISTA" (ranking) ou "DA LISTA". O corte não fala o número. */
export const chipDoCorte = (r: Pick<RoteiroLongo, "tipo"> & Partial<Pick<RoteiroLongo, "lista">>, b: Pick<BlocoLongo, "posicao">) =>
  r.tipo === "resumo" ? `#${b.posicao} DA SEMANA` : r.lista && !r.lista.ranking ? "DA LISTA" : `#${b.posicao} DA LISTA`;

/** Fatos do bloco que os cartões do vertical entendem (status e citação são só do horizontal). */
export function fatosDoCorte(b: BlocoLongo): FatosVideo {
  const { status: _s, citacao: _c, ...resto } = b.fatos ?? {};
  return resto as FatosVideo;
}

/**
 * Roteiro vertical do corte: gancho e cenas IGUAIS aos do bloco (a voz sai do cache do longo), imagem de cada cena em
 * rodízio, cartões que o vertical tem dados para mostrar, destaques e o fechamento fixo. O formato da tela (dividido) é ligado
 * quando o trailer entra no job.
 */
export function roteiroDoCorte(b: BlocoLongo, nImagens: number, fechamento: string): Roteiro {
  const disp = cartoesDisponiveis(fatosDoCorte(b));
  const usados = new Set<string>();
  const cenas: Roteiro["cenas"] = b.cenas.map((c, k) => {
    const cena: Roteiro["cenas"][number] = { fala: c.fala, imagem: nImagens ? k % nImagens : 0 };
    const t = c.cartao as TipoCartao | undefined;
    if (t && disp.includes(t) && !usados.has(t)) {
      cena.cartao = t;
      usados.add(t);
    }
    return cena;
  });
  const falas = cenas.map((c) => c.fala.toLocaleLowerCase("pt-BR")).join(" ");
  return {
    v: 2,
    gancho: b.gancho,
    ganchos: [b.gancho],
    pergunta: null,
    usarPergunta: false,
    destaques: (b.destaques ?? []).filter((d) => falas.includes(d.toLocaleLowerCase("pt-BR"))),
    cenas,
    titulo_curto: b.titulo_curto,
    fechamento,
  };
}

/** Partes faladas do bloco no longo (gancho + cenas), na mesma ordem e no mesmo grupo que o corte vertical fala. */
export const partesFaladasDoBloco = (b: Pick<BlocoLongo, "gancho" | "cenas">) => [b.gancho, ...b.cenas.map((c) => c.fala)];

/**
 * Texto falado de cada fala, montado POR GRUPO: o gancho e as cenas de um bloco juntos (exatamente como o corte vertical do
 * bloco monta: as pausas antes de números têm teto por grupo, e o texto falado tem de bater para a voz vir do cache);
 * rótulo, prévias, abertura e fechamento sozinhos.
 */
export function faladosPorGrupo(falas: { id: string; texto: string }[], dic: ItemPronuncia[], pausa: number): string[] {
  const grupoDe = (id: string) => /^b(\d+)-(gancho|c\d+)$/.exec(id)?.[1] ?? id;
  const grupos = new Map<string, number[]>();
  falas.forEach((f, i) => grupos.set(grupoDe(f.id), [...(grupos.get(grupoDe(f.id)) ?? []), i]));
  const out: string[] = new Array(falas.length).fill("");
  for (const idx of grupos.values()) {
    const m = montarFala(idx.map((i) => falas[i].texto), dic, pausa).falados;
    idx.forEach((i, k) => (out[i] = m[k] ?? falas[i].texto));
  }
  return out;
}

/**
 * Todas as falas do longo com o id da parte de voz (gancho, rótulo/gancho/cenas de cada bloco, prévias, fechamento). No estilo TV
 * não há rótulo falado ("Número três.") nem prévias; entram o `desfile` (depois do gancho) e o `fechamentoFala`. Os ids de
 * `b{i}-gancho` e `b{i}-c{k}` são os mesmos nos dois estilos (os cortes verticais reaproveitam a voz do cache).
 */
export function falasComId(
  r: Pick<RoteiroLongo, "gancho" | "blocos" | "previas" | "pergunta" | "fechamento"> & Partial<Pick<RoteiroLongo, "estilo" | "desfile" | "fechamentoFala">>,
  despedida = "",
): { id: string; texto: string }[] {
  const tv = r.estilo === "tv";
  const falas: { id: string; texto: string }[] = [{ id: "gancho", texto: r.gancho.fala }];
  if (tv && r.desfile?.fala) falas.push({ id: "desfile", texto: r.desfile.fala });
  r.blocos.forEach((b, i) => {
    if (!tv) falas.push({ id: `b${i}-rotulo`, texto: b.rotulo });
    falas.push({ id: `b${i}-gancho`, texto: b.gancho });
    b.cenas.forEach((c, k) => falas.push({ id: `b${i}-c${k}`, texto: c.fala }));
  });
  if (!tv) r.previas.forEach((pv, k) => falas.push({ id: `previa${k}`, texto: pv.fala }));
  const resumo = tv ? r.fechamentoFala ?? "" : "";
  falas.push({ id: "fechamento", texto: [resumo, r.pergunta, r.fechamento, tv ? despedida : ""].filter(Boolean).join(" ") });
  return falas;
}
