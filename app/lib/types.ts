import type { PlatformSlug, SectionSlug } from "./site";

/** Variações da arte provisória de capa (enquanto não houver imagem real). */
export type ArtVariant = "a" | "b" | "c" | "d";

/**
 * Blocos do corpo. Em p, ul e quote o texto aceita links no formato [texto](url):
 * url começando com "/" é link interno; o resto abre em outra aba.
 */
/** Dados extras da matéria patrocinada: ficha do jogo (Vitrine) e botão de ação (extra pago). */
export interface SponsorMeta {
  jogo?: import("~/patrocinado/tipos").FichaJogo;
  botao?: { url: string; label: string };
}

export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "quote"; text: string }
  | { type: "img"; src: string; alt: string; width?: number; height?: number; credit?: string; align?: "full" | "left" | "middle" | "right" }
  | { type: "video"; youtubeId: string; title: string };

/** Uma análise publicada por um veículo da imprensa especializada. */
export interface CriticReview {
  outlet: string;
  /** Nota normalizada para 0 a 10. */
  score: number;
  url: string;
}

/**
 * Consenso da crítica: o Respawnou não publica reviews próprias.
 * A nota é a média das análises da imprensa, listadas em `critics`.
 */
export interface Review {
  /** Média das notas da crítica, de 0 a 10 (uma casa decimal). */
  score: number;
  /** Resumo do consenso em uma frase. */
  verdict: string;
  /** Pontos mais elogiados pela crítica. */
  pros: string[];
  /** Pontos mais criticados. */
  cons: string[];
  critics: CriticReview[];
}

export interface Post {
  slug: string;
  title: string;
  excerpt: string;
  section: SectionSlug;
  /** Rótulo opcional que substitui o da seção no card (ex.: "Lista", "Grátis"). */
  tag?: string;
  platforms: PlatformSlug[];
  gameSlug?: string;
  publishedAt: string; // ISO
  updatedAt?: string; // ISO
  author: string;
  readMinutes: number;
  art: ArtVariant;
  image?: { src: string; alt: string; credit?: string };
  /** SEO: descrição para o Google (120–160 caracteres); sem ela, usa o excerpt. */
  metaDescription?: string;
  focusKeyword?: string;
  tags?: string[];
  body: Block[];
  review?: Review;
  featured?: boolean;
  views: number;
  /** Fica no site, mas fora do Google e do sitemap (docs/revisao-materias.md). */
  noindex?: boolean;
  /** Só na pré-visualização do admin (rascunho/arquivada). */
  status?: string;
  source?: { name: string; url: string };
  /** Matéria patrocinada (docs/patrocinado.md): anunciante e vencimento (null = permanente). */
  sponsor?: { name: string; until: string | null; orderId: number; meta?: SponsorMeta };
}

/** Post como chega nos componentes: com textos de data já calculados no servidor. */
export interface PostView extends Omit<Post, "body"> {
  url: string;
  kicker: string;
  ago: string;
  dateLabel: string;
  /** Horário de publicação, ex.: "09:12". */
  timeLabel: string;
}

export interface Game {
  slug: string;
  /** Interesse no IGDB (seguidores antes do lançamento). */
  hypes?: number;
  name: string;
  platforms: PlatformSlug[];
  releaseDate?: string; // ISO (dia)
  developer: string;
  publisher: string;
  genres: string[];
  description: string;
  art: ArtVariant;
  /** Data imprecisa quando não há dia definido ("4º tri. de 2027", "2027", "sem data"). */
  releaseLabel?: string | null;
  /** Arte horizontal (IGDB), capa vertical, capturas e trailer do YouTube. */
  image?: string | null;
  cover?: string | null;
  screenshots?: string[];
  trailer?: string | null;
  /** Página do jogo no IGDB (crédito dos dados). */
  igdbUrl?: string | null;
  /** Datas exatas por plataforma ("PS5", "PC"...), em ordem de data (IGDB). */
  releases?: { p: string; date: string }[];
  /** Nota agregada da imprensa (0 a 100) e quantas análises (IGDB). */
  criticScore?: number | null;
  criticCount?: number | null;
  /** Modos de jogo em português ("Um jogador", "Cooperativo"...). */
  modes?: string[];
  franchise?: string | null;
  /** Ids do IGDB dos jogos parecidos (a página busca os que existem no site). */
  similarIgdb?: number[];
  /** Requisitos de PC e preço em reais (Steam), texto "Rótulo: valor; Rótulo: valor". */
  pcMin?: string | null;
  pcRec?: string | null;
  priceBrl?: string | null;
  /** Português do Brasil: interface, legendas, áudio e a fonte ("steam" ou "igdb"). null = sem informação. */
  languages?: { interface: boolean; legendas: boolean; audio: boolean; fonte: string } | null;
  /** Quando os dados da Steam foram consultados pela última vez (ISO). */
  steamSyncedAt?: string | null;
  /** Quando a ficha foi liberada para o Google (ISO). Com matéria publicada ela já é indexável, com ou sem isto. */
  indexFrom?: string | null;
}

export interface Release {
  game: Game;
  date: string;
  day: string;
  monthShort: string;
  weekday: string;
  /** Dias até o lançamento (0 = hoje). */
  daysLeft: number;
  /** Entre os 10 mais aguardados do calendário (hype no IGDB). */
  anticipated: boolean;
}

export interface FreeGame {
  name: string;
  store: string;
  platform: string;
  until: string; // ISO
  untilLabel: string;
  /** Dias até a oferta acabar, no calendário de Brasília (0 = acaba hoje). */
  daysLeft: number;
  /** Horas que faltam (arredondado para cima; útil quando acaba hoje). */
  hoursLeft: number;
  /** Horário de Brasília em que acaba ("13:00"). */
  untilTime: string;
  /** Página da oferta na loja (ou o redirecionamento da GamerPower). */
  url: string;
  /** Arte do jogo servida pelo site (/media/...). */
  image?: string | null;
  /** Preço normal ("R$ 47,49" na Epic, "$24.99" na GamerPower). */
  worth?: string | null;
  /** epic | gamerpower | manual — a GamerPower exige crédito. */
  source?: string;
  /** Matéria do Respawnou sobre a oferta, se houver. */
  postUrl?: string | null;
  /** Início (só nas ofertas que ainda vão começar). */
  startsAt?: string | null;
  startsLabel?: string | null;
}
