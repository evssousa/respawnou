// Camada de dados do site. Só roda no servidor (sufixo .server).
//
// Os dados vêm de uma "fonte" (repo): MySQL quando DB_NAME/DB_USER estão definidos,
// senão os dados de exemplo em mock-data.ts. Aqui ficam só as regras de exibição
// (paginação, rótulos de data calculados no servidor), iguais para as duas fontes.
import { hasDatabase } from "./db.server";
import { brDay, daysUntil, formatDate, formatDay, formatMonthShort, formatTime, formatWeekday, normalize, timeAgo } from "./format";
import { mockRepo } from "./repo/mock.server";
import { mysqlRepo } from "./repo/mysql.server";
import type { Repo } from "./repo/types";
import type { Availability } from "./availability";
import { PLATFORMS, SECTIONS, sectionBySlug, type PlatformSlug, type SectionSlug } from "./site";
import type { FreeGame, Game, Post, PostView, Release } from "./types";

const repo = (): Repo => (hasDatabase() ? mysqlRepo : mockRepo);

export const postUrl = (p: Pick<Post, "section" | "slug">) => `/${p.section}/${p.slug}`;

function toView(post: Post, now = Date.now()): PostView {
  const { body: _body, ...rest } = post;
  return {
    ...rest,
    url: postUrl(post),
    kicker: post.sponsor ? "Publicidade" : post.tag ?? sectionBySlug(post.section)?.kicker ?? "Notícias",
    ago: timeAgo(post.publishedAt, now),
    dateLabel: formatDate(post.publishedAt),
    timeLabel: formatTime(post.publishedAt),
  };
}

export interface ListOptions {
  section?: SectionSlug;
  platform?: PlatformSlug;
  gameSlug?: string;
  author?: string;
  exclude?: string[];
  sponsored?: "include" | "exclude";
  page?: number;
  perPage?: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  totalPages: number;
  total: number;
}

export async function listPosts(opts: ListOptions = {}): Promise<Paginated<PostView>> {
  const { page = 1, perPage = 12, ...filter } = opts;
  const requested = Math.max(1, Math.floor(page) || 1);
  let { items, total } = await repo().findPosts(filter, (requested - 1) * perPage, perPage);
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  // Página além do fim: mostra a última, como antes.
  const current = Math.min(requested, totalPages);
  if (current !== requested) ({ items, total } = await repo().findPosts(filter, (current - 1) * perPage, perPage));
  const now = Date.now();
  return { items: items.map((p) => toView(p, now)), page: current, totalPages, total };
}

export async function getFeatured(): Promise<PostView | null> {
  const post = await repo().findFeatured();
  return post ? toView(post) : null;
}

export interface Boosts {
  principal: PostView | null;
  log: PostView | null;
  laterais: PostView[];
}

let boostsCache: { at: number; value: Boosts } | undefined;

/**
 * Matérias patrocinadas com extra pago ativo agora (docs/patrocinado-v2.md). Cache de 60 s: um extra que começa ou termina
 * aparece/some em até 1 minuto. Sem banco ou com erro: nada (a home e as matérias ficam como sempre).
 */
export async function getBoosts(): Promise<Boosts> {
  if (boostsCache && Date.now() - boostsCache.at < 60_000) return boostsCache.value;
  let value: Boosts = { principal: null, log: null, laterais: [] };
  if (hasDatabase()) {
    try {
      const [principal, log, laterais] = await Promise.all([repo().findBoosted("home_principal", 1), repo().findBoosted("home_log", 1), repo().findBoosted("lateral", 12)]);
      const now = Date.now();
      const vistos = new Set<string>();
      value = {
        principal: principal[0] ? toView(principal[0], now) : null,
        // O mesmo anúncio nunca aparece como destaque e como item do Log ao mesmo tempo.
        log: log[0] && log[0].slug !== principal[0]?.slug ? toView(log[0], now) : null,
        laterais: laterais.filter((p) => !vistos.has(p.slug) && vistos.add(p.slug)).slice(0, 4).map((p) => toView(p, now)),
      };
    } catch (e) {
      console.error("[extras] consulta:", (e as Error).message);
    }
  }
  boostsCache = { at: Date.now(), value };
  return value;
}

export async function getMostRead(limit = 5, exclude: string[] = []): Promise<PostView[]> {
  const now = Date.now();
  return (await repo().findMostRead(limit, exclude)).map((p) => toView(p, now));
}

export async function getPost(section: string, slug: string, unpublished = false) {
  const post = await repo().findPost(section, slug, unpublished);
  if (!post) return null;
  return { ...toView(post), body: post.body };
}

/** Matéria arquivada que virou outra página: caminho do destino (301). */
export const getPostRedirect = (section: string, slug: string) => repo().findRedirect(section, slug);

export async function getAllPosts(limit?: number): Promise<Post[]> {
  return repo().allPosts(limit);
}

export async function searchPosts(query: string): Promise<PostView[]> {
  const terms = normalize(query).split(/\s+/).filter(Boolean).slice(0, 8);
  if (!terms.length) return [];
  const now = Date.now();
  return (await repo().searchPosts(terms, 50)).map((p) => toView(p, now));
}

export async function getGame(slug: string): Promise<Game | null> {
  return repo().findGame(slug);
}

export async function getAllGames(): Promise<Game[]> {
  return repo().allGames();
}

/** Jogos parecidos (ids do IGDB) que existem como ficha no site. */
export async function getSimilarGames(ids: number[] | undefined, limit = 4): Promise<Game[]> {
  if (!ids?.length) return [];
  return repo().gamesByIgdbIds(ids, limit);
}

export async function searchGames(query: string): Promise<Game[]> {
  const q = query.trim();
  if (!q) return [];
  return repo().searchGames(q, 20);
}

function toRelease(game: Game, anticipated = false): Release {
  const date = game.releaseDate!;
  return { game, date, day: formatDay(date), monthShort: formatMonthShort(date), weekday: formatWeekday(date), daysLeft: daysUntil(date), anticipated };
}

/** "Mais aguardado": os 10 com mais hype no IGDB entre todos os próximos lançamentos
 *  (o mesmo selo em qualquer filtro ou janela). Mínimo de 5 de hype para não premiar desconhecidos. */
const ANTICIPATED_TOP = 10;
const ANTICIPATED_MIN_HYPES = 5;
function anticipatedSlugs(games: Game[]) {
  return new Set(
    games
      .filter((g) => (g.hypes ?? 0) >= ANTICIPATED_MIN_HYPES)
      .sort((a, b) => (b.hypes ?? 0) - (a.hypes ?? 0))
      .slice(0, ANTICIPATED_TOP)
      .map((g) => g.slug),
  );
}

/** Dia de hoje (AAAA-MM-DD) no fuso de Brasília. */
const todayBR = (offsetDays = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + offsetDays * 86400000));

/** Próximos lançamentos a partir de hoje. `days` limita a janela (ex.: 7 = esta semana). */
export async function getReleases(opts: { days?: number; platform?: PlatformSlug } = {}): Promise<Release[]> {
  // Busca o calendário inteiro (são ~150 jogos) para o ranking não depender do filtro.
  const all = await repo().findReleases(todayBR(), "9999-12-31");
  const top = anticipatedSlugs(all);
  const until = opts.days ? todayBR(opts.days) : "9999-12-31";
  return all
    .filter((g) => g.releaseDate! <= until && (!opts.platform || g.platforms.includes(opts.platform)))
    .map((g) => toRelease(g, top.has(g.slug)));
}

/** Prazo de uma oferta em dias (calendário de Brasília), horas e horário. */
function deadline(until: string, now = Date.now()) {
  return {
    untilLabel: formatDate(until),
    daysLeft: daysUntil(brDay(until), now),
    hoursLeft: Math.max(1, Math.ceil((Date.parse(until) - now) / 3600_000)),
    untilTime: formatTime(until),
  };
}

export async function getFreeGames(): Promise<FreeGame[]> {
  const free = await repo().freeGames(new Date().toISOString());
  return free.map((f) => ({ ...f, ...deadline(f.until) }));
}

export async function getUpcomingFreeGames(): Promise<FreeGame[]> {
  const free = await repo().upcomingFreeGames(new Date().toISOString());
  return free.map((f) => ({
    ...f,
    ...deadline(f.until),
    startsLabel: f.startsAt ? formatDate(f.startsAt) : null,
  }));
}

export interface SectionStat {
  slug: SectionSlug;
  label: string;
  total: number;
  latestAgo: string | null;
}

/** Quantidade de posts por editoria (módulos da home). */
export async function getSectionStats(): Promise<SectionStat[]> {
  const now = Date.now();
  const stats = await repo().sectionStats();
  return SECTIONS.filter((s) => !s.paga).map((s) => {
    const st = stats.find((x) => x.section === s.slug);
    return { slug: s.slug, label: s.label, total: st?.total ?? 0, latestAgo: st?.latest ? timeAgo(st.latest, now) : null };
  });
}

let availabilityCache: { at: number; value: Availability } | undefined;

/** O que tem conteúdo (ver availability.ts). Cache de 5 min: uma editoria nova aparece no menu em até 5 min. */
export async function getAvailability(): Promise<Availability> {
  if (availabilityCache && Date.now() - availabilityCache.at < 5 * 60_000) return availabilityCache.value;
  const [stats, platforms, releases, free] = await Promise.all([
    repo().sectionStats(),
    Promise.all(PLATFORMS.map(async (p) => ((await repo().findPosts({ platform: p.slug }, 0, 1)).total > 0 ? p.slug : null))),
    getReleases(),
    repo().freeGames(new Date().toISOString()),
  ]);
  const sections = SECTIONS.filter(
    (s) => s.slug === "noticias" || (s.slug === "promocoes" && free.length > 0) || stats.some((x) => x.section === s.slug && x.total > 0),
  ).map((s) => s.slug);
  const value: Availability = { sections, platforms: platforms.filter((p) => p !== null), releases: releases.length > 0 };
  availabilityCache = { at: Date.now(), value };
  return value;
}

/** Números da barra de status do topo. */
export async function getStatus() {
  const dayAgo = new Date(Date.now() - 86400000).toISOString();
  const [postsToday, releases, free] = await Promise.all([repo().countPostsSince(dayAgo), getReleases({ days: 7 }), getFreeGames()]);
  return { postsToday, releasesWeek: releases.length, freeNow: free.length };
}
