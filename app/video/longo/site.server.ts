// DO SITE (adaptar ao copiar o módulo para outro site)
// Ponte da seleção do vídeo longo com as tabelas do respawnou (docs/video-horizontal.md, VH6): posts, games e visit_pages.
// O caminho guardado em visit_pages é o location.pathname: "/<seção>/<slug>".
import { MARCA } from "~/marca";
import { youtubeIdDoCorpo } from "../fontes/video-materia";
import { limparLinks } from "~/social/core/texto";
import { lerEntrada } from "~/social/site.server";
import { query } from "../db";
import { imagensDisponiveis } from "../roteiro.server";
import type { ArtigoParaLista } from "./selecao";
import { escolherDaSemana, formatoDaLista, itensDoCorpo, itensParaOVideo, SELECAO, type CandidatoSemana, type ItemLista } from "./selecao";

/** Busca na Steam (import dinâmico: o módulo puxa o banco e não pode entrar no pacote do cliente). */
const steamGame = async (nome: string) => (await import("~/lib/robot/enrich.server")).steamGame(nome);

/** Seção das notícias do Resumo. */
const SECAO_NOTICIAS = "noticias";

/**
 * As `n` notícias mais lidas publicadas entre `ini` e `fim` (datas de Brasília, inclusive), na ordem do ranking (0 = nº 1).
 * Visitas contadas do início do período até hoje. Sem patrocinadas. Ver `escolherDaSemana` para as regras.
 */
export async function noticiasDaSemana(ini: string, fim: string, n = 7): Promise<CandidatoSemana[]> {
  type Linha = { id: number; title: string; published_at: string; v: number | null; game_id: number | null; name: string | null; steam_appid: number | null };
  const linhas = await query<Linha>(
    `SELECT p.id, p.title, DATE_FORMAT(p.published_at, '%Y-%m-%d %H:%i:%s') AS published_at, p.game_id, g.name, g.steam_appid,
            (SELECT SUM(vp.views) FROM visit_pages vp WHERE vp.day >= ? AND vp.path = CONCAT('/', p.section, '/', p.slug)) AS v
       FROM posts p LEFT JOIN games g ON g.id = p.game_id
      WHERE p.section = ? AND p.status = 'published' AND p.sponsor_order_id IS NULL
        AND p.published_at >= CONVERT_TZ(CONCAT(?, ' 00:00:00'), '-03:00', '+00:00')
        AND p.published_at < CONVERT_TZ(CONCAT(?, ' 00:00:00'), '-03:00', '+00:00') + INTERVAL 1 DAY
        AND p.published_at <= UTC_TIMESTAMP()
      ORDER BY v DESC, p.published_at DESC LIMIT 60`,
    [ini, SECAO_NOTICIAS, ini, fim],
  );
  // Imagens só das mais lidas (ler a matéria custa uma consulta cada): o bastante para sobrar n depois dos filtros.
  const cands: CandidatoSemana[] = [];
  for (const [i, l] of linhas.entries()) {
    let imagens = 0;
    let appid = l.steam_appid ? Number(l.steam_appid) : null;
    let temVideo = false;
    if (i < n * 4) {
      const e = await lerEntrada(l.id).catch(() => null);
      temVideo = MARCA.video.longo.videoDaMateria !== false && !!e && youtubeIdDoCorpo(e.corpo) != null;
      imagens = e ? imagensDisponiveis(e).filter((x) => !x.src.startsWith("arte:")).length : 0;
      // O jogo sem steam_appid gravado ainda pode estar na Steam: procura pelo nome (como o vertical e a notícia quente fazem).
      if (!appid && l.name) appid = (await steamGame(l.name).catch(() => null))?.appId ?? null;
    }
    cands.push({ postId: l.id, titulo: l.title, publicadoEm: l.published_at, views: Number(l.v ?? 0), gameId: l.game_id, jogo: l.name, appid, imagens, temVideo });
  }
  return escolherDaSemana(cands, n);
}

/** Itens de um artigo-lista (intertítulos + parágrafos), para o "Artigo-lista". [] se a matéria não for uma lista. */
export async function itensDaLista(postId: number): Promise<ItemLista[]> {
  const e = await lerEntrada(postId);
  return e ? itensDoCorpo(e.corpo, limparLinks) : [];
}

/**
 * O artigo-lista mais lido das últimas `dias` (padrão 14) com 3 ou mais itens: a sugestão do painel e a fonte da Lista
 * automática (VH12). null se nenhum servir.
 */
export async function listaMaisLida(dias = 14, excluir: number[] = []): Promise<{ postId: number; titulo: string; views: number; itens: number; trailers: number } | null> {
  const a = await artigosParaLista({ dias, excluir, limite: 12, minTrailers: SELECAO.minTrailersLista });
  const x = a[0];
  return x ? { postId: x.id, titulo: x.title, views: x.views, itens: x.itens, trailers: x.trailers } : null;
}

/** "O jogo está na Steam?" por nome, lembrado por 6 h (cada busca são 2 chamadas à Steam). */
const appidPorNome = new Map<string, { em: number; appid: number | null }>();
async function appidNaSteam(jogo: string): Promise<number | null> {
  const k = jogo.trim().toLowerCase();
  const c = appidPorNome.get(k);
  if (c && Date.now() - c.em < 6 * 3600_000) return c.appid;
  const r = await steamGame(jogo).catch(() => undefined);
  if (r === undefined) return null; // falha de rede: não lembra
  appidPorNome.set(k, { em: Date.now(), appid: r?.appId ?? null });
  return r?.appId ?? null;
}
const temJogoNaSteam = async (jogo: string) => (await appidNaSteam(jogo)) != null;

/** Prévia de um artigo-lista para o Passo 1: os itens que `criarLista` usaria, com o appid de cada um (null = só imagens). */
export async function previaDaLista(postId: number): Promise<{ titulo: string; formato: { ranking: boolean; ordem: "crescente" | "decrescente" }; itens: { titulo: string; jogo: string; appid: number | null }[] } | null> {
  const e = await lerEntrada(postId);
  if (!e) return null;
  const todos = itensDoCorpo(e.corpo, limparLinks);
  if (todos.length < 3) return null;
  const formato = formatoDaLista(todos.map((i) => i.titulo));
  const itens = itensParaOVideo(todos, formato.ordem, 7);
  const appids = await Promise.all(itens.map((i) => appidNaSteam(i.jogo)));
  return { titulo: e.titulo, formato, itens: itens.map((i, k) => ({ titulo: i.titulo, jogo: i.jogo, appid: appids[k] })) };
}


/**
 * Artigos-lista que dão um vídeo com trailers: 3+ itens e pelo menos `SELECAO.minTrailersLista` com o jogo na Steam. Do mais
 * lido para o menos. Com `orcamentoMs`, para de checar a Steam quando o tempo acaba (o resto aparece na próxima abertura).
 */
export async function artigosParaLista(o: { dias?: number; excluir?: number[]; limite?: number; orcamentoMs?: number; /** Mínimo de jogos com trailer na Steam (0: lista todos; quem tem trailers vem primeiro). */ minTrailers?: number } = {}): Promise<ArtigoParaLista[]> {
  type Linha = { id: number; title: string; v: number | null };
  const linhas = await query<Linha>(
    `SELECT p.id, p.title,
            (SELECT SUM(vp.views) FROM visit_pages vp WHERE vp.day >= DATE(p.published_at) AND vp.path = CONCAT('/', p.section, '/', p.slug)) AS v
       FROM posts p
      WHERE p.section = 'artigos' AND p.status = 'published' AND p.sponsor_order_id IS NULL
        AND p.published_at > UTC_TIMESTAMP() - INTERVAL ? DAY AND p.published_at <= UTC_TIMESTAMP()
      ORDER BY v DESC, p.published_at DESC LIMIT ?`,
    [o.dias ?? 120, o.limite ?? 25],
  ).catch(() => [] as Linha[]);
  const fim = Date.now() + (o.orcamentoMs ?? 20_000);
  const out: ArtigoParaLista[] = [];
  for (const l of linhas) {
    if (o.excluir?.includes(l.id)) continue;
    if (Date.now() > fim) break;
    const todos = await itensDaLista(l.id).catch(() => []);
    if (todos.length < 3) continue;
    const itens = itensParaOVideo(todos, formatoDaLista(todos.map((i) => i.titulo)).ordem, 7);
    const achou = await Promise.all(itens.map((i) => temJogoNaSteam(i.jogo)));
    const trailers = achou.filter(Boolean).length;
    if (trailers >= (o.minTrailers ?? 0)) out.push({ id: l.id, title: l.title, views: Number(l.v ?? 0), itens: itens.length, trailers });
  }
  // Quem já tem trailers suficientes vem primeiro; dentro de cada grupo segue a ordem das visitas.
  const bons = out.filter((x) => x.trailers >= SELECAO.minTrailersLista);
  return [...bons, ...out.filter((x) => !bons.includes(x))];
}
