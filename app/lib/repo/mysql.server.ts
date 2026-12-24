// Fonte de dados MySQL (produção). Estrutura das tabelas em db/migrations/.
import { iso, json, query } from "../db.server";
import { SECTIONS, type PlatformSlug, type SectionSlug } from "../site";
import type { ArtVariant, Block, Game, Post, Review, SponsorMeta } from "../types";
import type { PostFilter, RawFreeGame, Repo } from "./types";

interface FreeRow {
  name: string;
  store: string;
  platform: string;
  url: string;
  image_url: string | null;
  worth: string | null;
  source: string;
  starts_at: string | null;
  ends_at: string;
  section: string | null;
  slug: string | null;
}

const FREE_SELECT = `SELECT f.name, f.store, f.platform, f.url, f.image_url, f.worth, f.source, f.starts_at, f.ends_at, p.section, p.slug
  FROM free_games f LEFT JOIN posts p ON p.id = f.post_id AND p.status = 'published' AND p.published_at <= UTC_TIMESTAMP()`;

const freeFromRow = (r: FreeRow): RawFreeGame => ({
  name: r.name,
  store: r.store,
  platform: r.platform,
  url: r.url,
  until: iso(r.ends_at)!,
  image: r.image_url,
  worth: r.worth,
  source: r.source,
  postUrl: r.section && r.slug ? `/${r.section}/${r.slug}` : null,
  startsAt: iso(r.starts_at),
});

// ───────────── Linhas do banco → tipos do site ─────────────

interface PostRow {
  section: SectionSlug;
  slug: string;
  title: string;
  excerpt: string;
  tag: string | null;
  platforms: unknown;
  game_slug: string | null;
  author: string;
  read_minutes: number;
  art: string;
  image_url: string | null;
  image_alt: string | null;
  image_credit: string | null;
  meta_description?: string | null;
  focus_keyword?: string | null;
  tags?: unknown;
  body?: unknown;
  review: unknown;
  featured: number;
  views: number;
  source_name: string | null;
  source_url: string | null;
  published_at: string;
  updated_at: string | null;
  sponsor_order_id: number | null;
  sponsor_name: string | null;
  sponsored_until: string | null;
  sponsor_meta?: unknown;
  noindex: number;
}

interface GameRow {
  slug: string;
  hypes: number | null;
  name: string;
  platforms: unknown;
  release_date: string | null;
  release_label: string | null;
  image_url: string | null;
  cover_url: string | null;
  screenshots: unknown;
  trailer: string | null;
  igdb_url: string | null;
  developer: string;
  publisher: string;
  genres: unknown;
  description: string;
  art: string;
  releases: unknown;
  critic_score: string | number | null;
  critic_count: number | null;
  modes: unknown;
  franchise: string | null;
  similar_igdb: unknown;
  pc_min: string | null;
  pc_rec: string | null;
  price_brl: string | null;
  languages: unknown;
  steam_synced_at: string | null;
  index_from: string | null;
}

const art = (v: string): ArtVariant => (["a", "b", "c", "d"].includes(v) ? (v as ArtVariant) : "a");

function toPost(r: PostRow): Post {
  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    section: r.section,
    tag: r.tag ?? undefined,
    platforms: json<PlatformSlug[]>(r.platforms, []),
    gameSlug: r.game_slug ?? undefined,
    publishedAt: iso(r.published_at)!,
    updatedAt: iso(r.updated_at),
    author: r.author,
    readMinutes: r.read_minutes,
    art: art(r.art),
    image: r.image_url ? { src: r.image_url, alt: r.image_alt ?? r.title, credit: r.image_credit ?? undefined } : undefined,
    metaDescription: r.meta_description ?? undefined,
    focusKeyword: r.focus_keyword ?? undefined,
    tags: json<string[] | undefined>(r.tags, undefined),
    body: json<Block[]>(r.body, []),
    review: json<Review | undefined>(r.review, undefined),
    featured: Boolean(r.featured),
    noindex: Boolean(r.noindex),
    views: r.views,
    source: r.source_name && r.source_url ? { name: r.source_name, url: r.source_url } : undefined,
    sponsor: r.sponsor_order_id
      ? { name: r.sponsor_name ?? "", until: iso(r.sponsored_until) ?? null, orderId: r.sponsor_order_id, meta: json<SponsorMeta | undefined>(r.sponsor_meta, undefined) }
      : undefined,
  };
}

function toGame(r: GameRow): Game {
  return {
    slug: r.slug,
    name: r.name,
    hypes: r.hypes ?? undefined,
    platforms: json<PlatformSlug[]>(r.platforms, []),
    releaseDate: r.release_date ?? undefined,
    developer: r.developer,
    publisher: r.publisher,
    genres: json<string[]>(r.genres, []),
    description: r.description,
    art: art(r.art),
    releaseLabel: r.release_label,
    image: r.image_url,
    cover: r.cover_url,
    screenshots: json<string[]>(r.screenshots, []),
    trailer: r.trailer,
    igdbUrl: r.igdb_url,
    releases: json<{ p: string; date: string }[]>(r.releases, []),
    criticScore: r.critic_score != null ? Number(r.critic_score) : null,
    criticCount: r.critic_count,
    modes: json<string[]>(r.modes, []),
    franchise: r.franchise,
    similarIgdb: json<number[]>(r.similar_igdb, []),
    pcMin: r.pc_min,
    pcRec: r.pc_rec,
    priceBrl: r.price_brl,
    languages: json<Game["languages"]>(r.languages, null),
    steamSyncedAt: iso(r.steam_synced_at) ?? null,
    indexFrom: iso(r.index_from) ?? null,
  };
}

// Listagens não precisam do corpo do texto: evita trafegar o JSON inteiro.
const POST_COLS = `p.section, p.slug, p.title, p.excerpt, p.tag, p.platforms, g.slug AS game_slug, p.author, p.read_minutes,
  p.art, p.image_url, p.image_alt, p.image_credit, p.review, p.featured, p.views, p.source_name, p.source_url, p.published_at, p.updated_at,
  p.sponsor_order_id, p.sponsor_name, p.sponsored_until, p.noindex`;
const FROM_POSTS = `FROM posts p LEFT JOIN games g ON g.id = p.game_id`;
// Matéria patrocinada (docs/patrocinado.md): some no instante em que vence, mesmo se a varredura falhar.
const PUBLISHED = `p.status = 'published' AND p.published_at <= UTC_TIMESTAMP() AND (p.sponsored_until IS NULL OR p.sponsored_until > UTC_TIMESTAMP())`;
const NOT_SPONSORED = `p.sponsor_order_id IS NULL`;

function where(f: PostFilter) {
  const sql = [PUBLISHED];
  // Patrocinadas só entram onde pedirem (listagem da editoria); home, relacionadas, autor etc. ficam sem.
  if (f.sponsored !== "include") sql.push(NOT_SPONSORED);
  const params: unknown[] = [];
  if (f.section) {
    sql.push("p.section = ?");
    params.push(f.section);
  }
  if (f.platform) {
    sql.push("JSON_CONTAINS(p.platforms, ?)");
    params.push(JSON.stringify(f.platform));
  }
  if (f.gameSlug) {
    sql.push("g.slug = ?");
    params.push(f.gameSlug);
  }
  if (f.author) {
    sql.push("p.author = ?");
    params.push(f.author);
  }
  if (f.exclude?.length) {
    sql.push(`p.slug NOT IN (${f.exclude.map(() => "?").join(",")})`);
    params.push(...f.exclude);
  }
  return { sql: sql.join(" AND "), params };
}

const like = (t: string) => `%${t.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const GAME_COLS = `slug, name, hypes, platforms, release_date, release_label, developer, publisher, genres, description, art, image_url, cover_url, screenshots, trailer, igdb_url, releases, critic_score, critic_count, modes, franchise, similar_igdb, pc_min, pc_rec, price_brl, languages, steam_synced_at, index_from`;

export const mysqlRepo: Repo = {
  async findPosts(filter, offset, limit) {
    const w = where(filter);
    const [rows, count] = await Promise.all([
      query<PostRow>(`SELECT ${POST_COLS} ${FROM_POSTS} WHERE ${w.sql} ORDER BY p.published_at DESC LIMIT ? OFFSET ?`, [...w.params, limit, offset]),
      query<{ total: number }>(`SELECT COUNT(*) AS total ${FROM_POSTS} WHERE ${w.sql}`, w.params),
    ]);
    return { items: rows.map(toPost), total: Number(count[0]?.total ?? 0) };
  },

  async findFeatured() {
    const rows = await query<PostRow>(`SELECT ${POST_COLS} ${FROM_POSTS} WHERE ${PUBLISHED} AND ${NOT_SPONSORED} ORDER BY p.featured DESC, p.published_at DESC LIMIT 1`);
    return rows[0] ? toPost(rows[0]) : null;
  },

  async findBoosted(kind, limit) {
    const rows = await query<PostRow>(
      `SELECT ${POST_COLS} ${FROM_POSTS} JOIN sponsored_boosts b ON b.order_id = p.sponsor_order_id
        WHERE ${PUBLISHED} AND b.kind = ? AND b.status = 'agendado' AND b.starts_at <= UTC_TIMESTAMP() AND (b.ends_at IS NULL OR b.ends_at > UTC_TIMESTAMP())
        ORDER BY b.starts_at, b.id LIMIT ?`,
      [kind, limit],
    );
    return rows.map(toPost);
  },

  async findMostRead(limit, exclude) {
    const w = where({ exclude });
    // "Mais lidas" da última semana, para a lista não ficar parada nos mesmos posts antigos.
    const rows = await query<PostRow>(
      `SELECT ${POST_COLS} ${FROM_POSTS} WHERE ${w.sql} AND p.published_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY ORDER BY p.views DESC LIMIT ?`,
      [...w.params, limit],
    );
    return rows.map(toPost);
  },

  async findPost(section, slug, unpublished = false) {
    const sql = (extra: string) =>
      `SELECT ${POST_COLS}, p.body, p.meta_description, p.focus_keyword, p.tags, p.status${extra} ${FROM_POSTS} WHERE ${unpublished ? "1 = 1" : PUBLISHED} AND p.section = ? AND p.slug = ? LIMIT 1`;
    // sponsor_meta vem da migration 022: se ela ainda não rodou, a matéria abre sem a ficha em vez de dar erro.
    const rows = await query<PostRow & { status: string }>(sql(", p.sponsor_meta"), [section, slug]).catch((e: { code?: string }) => {
      if (e?.code !== "ER_BAD_FIELD_ERROR") throw e;
      return query<PostRow & { status: string }>(sql(""), [section, slug]);
    });
    if (!rows[0]) return null;
    const post = toPost(rows[0]);
    // Rascunho nunca publicado não tem data: mostra a de agora na prévia.
    return unpublished ? { ...post, publishedAt: post.publishedAt ?? new Date().toISOString(), status: rows[0].status } : post;
  },

  async findRedirect(section, slug) {
    const [r] = await query<{ to: string | null }>("SELECT redirect_to AS `to` FROM posts WHERE section = ? AND slug = ? AND status = 'archived' LIMIT 1", [section, slug]);
    // Só caminho interno: nunca manda o leitor para outro site.
    return r?.to && /^\/(?!\/)/.test(r.to) ? r.to : null;
  },

  async allPosts(limit = 50000) {
    const rows = await query<PostRow>(`SELECT ${POST_COLS} ${FROM_POSTS} WHERE ${PUBLISHED} ORDER BY p.published_at DESC LIMIT ?`, [limit]);
    return rows.map(toPost);
  },

  async searchPosts(terms, limit) {
    // A collation utf8mb4_unicode_ci já ignora acentos e maiúsculas no LIKE.
    const conds = terms.map(() => "(p.title LIKE ? OR p.excerpt LIKE ? OR g.name LIKE ? OR CAST(p.body AS CHAR) LIKE ?)");
    const params = terms.flatMap((t) => [like(t), like(t), like(t), like(t)]);
    // Relevância: o termo no título pesa mais que no nome do jogo, no resumo e, por último, no corpo; empate = mais novo primeiro.
    const rank = terms.map(() => "((p.title LIKE ?) * 8 + COALESCE(g.name LIKE ?, 0) * 4 + (p.excerpt LIKE ?) * 2 + (CAST(p.body AS CHAR) LIKE ?))").join(" + ");
    const rows = await query<PostRow>(
      `SELECT ${POST_COLS} ${FROM_POSTS} WHERE ${PUBLISHED} AND ${conds.join(" AND ")} ORDER BY (${rank}) DESC, p.published_at DESC LIMIT ?`,
      [...params, ...params, limit],
    );
    return rows.map(toPost);
  },

  async countPostsSince(isoDate) {
    const rows = await query<{ total: number }>(`SELECT COUNT(*) AS total FROM posts p WHERE ${PUBLISHED} AND p.published_at >= ?`, [
      isoDate.slice(0, 19).replace("T", " "),
    ]);
    return Number(rows[0]?.total ?? 0);
  },

  async sectionStats() {
    const rows = await query<{ section: SectionSlug; total: number; latest: string | null }>(
      `SELECT p.section, COUNT(*) AS total, MAX(p.published_at) AS latest FROM posts p WHERE ${PUBLISHED} GROUP BY p.section`,
    );
    return SECTIONS.map((s) => {
      const r = rows.find((x) => x.section === s.slug);
      return { section: s.slug, total: Number(r?.total ?? 0), latest: iso(r?.latest) ?? null };
    });
  },

  async findGame(slug) {
    const rows = await query<GameRow>(`SELECT ${GAME_COLS} FROM games WHERE slug = ? LIMIT 1`, [slug]);
    return rows[0] ? toGame(rows[0]) : null;
  },

  async allGames() {
    // Ficha entra no sitemap só com matéria publicada (games.index_from suspenso até o AdSense aprovar, ver routes/game.tsx).
    return (
      await query<GameRow>(
        `SELECT ${GAME_COLS} FROM games g WHERE EXISTS (SELECT 1 FROM posts p WHERE p.game_id = g.id AND p.status = 'published' AND p.published_at <= UTC_TIMESTAMP()) ORDER BY name`,
      )
    ).map(toGame);
  },

  async gamesByIgdbIds(ids, limit) {
    if (!ids.length) return [];
    const rows = await query<GameRow>(`SELECT ${GAME_COLS} FROM games WHERE igdb_id IN (${ids.map(() => "?").join(",")}) ORDER BY hypes DESC LIMIT ?`, [...ids, limit]);
    return rows.map(toGame);
  },

  async searchGames(q, limit) {
    const rows = await query<GameRow>(
      `SELECT ${GAME_COLS} FROM games WHERE name LIKE ? OR developer LIKE ? OR CAST(genres AS CHAR) LIKE ? ORDER BY (name LIKE ?) DESC, name LIMIT ?`,
      [like(q), like(q), like(q), like(q), limit],
    );
    return rows.map(toGame);
  },

  async findReleases(from, to, platform) {
    const params: unknown[] = [from, to];
    let extra = "";
    if (platform) {
      extra = " AND JSON_CONTAINS(platforms, ?)";
      params.push(JSON.stringify(platform));
    }
    const rows = await query<GameRow>(`SELECT ${GAME_COLS} FROM games WHERE release_date BETWEEN ? AND ?${extra} ORDER BY release_date, name`, params);
    return rows.map(toGame);
  },

  async freeGames(nowIso) {
    const now = nowIso.slice(0, 19).replace("T", " ");
    // Epic primeiro (é o grátis que o público procura), depois o que acaba antes.
    const rows = await query<FreeRow>(`${FREE_SELECT} WHERE f.ends_at >= ? AND (f.starts_at IS NULL OR f.starts_at <= ?) ORDER BY f.source = 'epic' DESC, f.ends_at`, [now, now]);
    return rows.map(freeFromRow);
  },

  async upcomingFreeGames(nowIso) {
    const rows = await query<FreeRow>(`${FREE_SELECT} WHERE f.starts_at > ? ORDER BY f.starts_at LIMIT 6`, [nowIso.slice(0, 19).replace("T", " ")]);
    return rows.map(freeFromRow);
  },
};
