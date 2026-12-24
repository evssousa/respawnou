// Contrato das fontes de dados. Há duas implementações:
// - mock.server.ts: dados de exemplo em memória (desenvolvimento, sem banco);
// - mysql.server.ts: MySQL da Hostinger (produção).
// content.server.ts escolhe a fonte e cuida da formatação para as telas.
import type { PlatformSlug, SectionSlug } from "../site";
import type { FreeGame, Game, Post } from "../types";

export interface PostFilter {
  section?: SectionSlug;
  platform?: PlatformSlug;
  gameSlug?: string;
  /** Nome do autor (posts.author), para a página do autor. */
  author?: string;
  exclude?: string[];
  /** Matérias patrocinadas: só a listagem da editoria pede "include" (padrão: fora). */
  sponsored?: "include" | "exclude";
}

export type RawFreeGame = Omit<FreeGame, "untilLabel" | "daysLeft" | "hoursLeft" | "untilTime" | "startsLabel">;

export interface Repo {
  findPosts(filter: PostFilter, offset: number, limit: number): Promise<{ items: Post[]; total: number }>;
  findFeatured(): Promise<Post | null>;
  /** Matérias patrocinadas com extra pago ativo agora (destaque principal, Log da home, lateral). */
  findBoosted(kind: "home_principal" | "home_log" | "lateral", limit: number): Promise<Post[]>;
  findMostRead(limit: number, exclude: string[]): Promise<Post[]>;
  /** unpublished: inclui rascunhos e arquivadas (só para a pré-visualização do admin). */
  findPost(section: string, slug: string, unpublished?: boolean): Promise<Post | null>;
  /** Destino (caminho interno) de uma matéria arquivada, quando houver. */
  findRedirect(section: string, slug: string): Promise<string | null>;
  /** Todos os posts publicados (sitemap, RSS). */
  allPosts(limit?: number): Promise<Post[]>;
  /** Busca: todos os termos precisam aparecer (sem diferenciar acentos). */
  searchPosts(terms: string[], limit: number): Promise<Post[]>;
  countPostsSince(isoDate: string): Promise<number>;
  sectionStats(): Promise<{ section: SectionSlug; total: number; latest: string | null }[]>;

  findGame(slug: string): Promise<Game | null>;
  /** Jogos com página indexável (têm matéria publicada): sitemap. */
  allGames(): Promise<Game[]>;
  searchGames(query: string, limit: number): Promise<Game[]>;
  /** Fichas pelos ids do IGDB (jogos parecidos). */
  gamesByIgdbIds(ids: number[], limit: number): Promise<Game[]>;
  /** Jogos com lançamento entre as datas (AAAA-MM-DD, inclusive), em ordem de data. */
  findReleases(from: string, to: string, platform?: PlatformSlug): Promise<Game[]>;

  /** Ofertas grátis ainda válidas. */
  freeGames(nowIso: string): Promise<RawFreeGame[]>;
  /** Ofertas grátis já anunciadas que ainda não começaram (ex.: o próximo grátis da Epic). */
  upcomingFreeGames(nowIso: string): Promise<RawFreeGame[]>;
}
