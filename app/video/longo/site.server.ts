// DO SITE (adaptar ao copiar o módulo para outro site)
// Ponte da seleção do vídeo longo com as tabelas do respawnou (docs/video-horizontal.md, VH6): posts, games e visit_pages.
// O caminho guardado em visit_pages é o location.pathname: "/<seção>/<slug>".
import { limparLinks } from "~/social/core/texto";
import { lerEntrada } from "~/social/site.server";
import { query } from "../db";
import { imagensDisponiveis } from "../roteiro.server";
import { escolherDaSemana, itensDoCorpo, type CandidatoSemana, type ItemLista } from "./selecao";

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
    if (i < n * 4) {
      const e = await lerEntrada(l.id).catch(() => null);
      imagens = e ? imagensDisponiveis(e).filter((x) => !x.src.startsWith("arte:")).length : 0;
    }
    cands.push({ postId: l.id, titulo: l.title, publicadoEm: l.published_at, views: Number(l.v ?? 0), gameId: l.game_id, jogo: l.name, appid: l.steam_appid ? Number(l.steam_appid) : null, imagens });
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
export async function listaMaisLida(dias = 14, excluir: number[] = []): Promise<{ postId: number; titulo: string; views: number; itens: number } | null> {
  type Linha = { id: number; title: string; v: number | null };
  const linhas = await query<Linha>(
    `SELECT p.id, p.title,
            (SELECT SUM(vp.views) FROM visit_pages vp WHERE vp.day >= DATE(p.published_at) AND vp.path = CONCAT('/', p.section, '/', p.slug)) AS v
       FROM posts p
      WHERE p.section = 'artigos' AND p.status = 'published' AND p.sponsor_order_id IS NULL
        AND p.published_at > UTC_TIMESTAMP() - INTERVAL ? DAY AND p.published_at <= UTC_TIMESTAMP()
      ORDER BY v DESC, p.published_at DESC LIMIT 12`,
    [dias],
  ).catch(() => [] as Linha[]);
  for (const l of linhas) {
    if (excluir.includes(l.id)) continue;
    const itens = await itensDaLista(l.id).catch(() => []);
    if (itens.length >= 3) return { postId: l.id, titulo: l.title, views: Number(l.v ?? 0), itens: itens.length };
  }
  return null;
}
