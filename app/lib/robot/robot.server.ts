// Robô de postagem do Respawnou. Chamado pelas rotas /api/cron/* (Cron Job da Hostinger).
// Regras de qualidade: docs/adsense.md. Arquitetura: docs/automacao.md.
import { enfileirar, tick as tickSocial } from "../../social/server/fila.server.ts";
import { escolherDoDia, limparArquivos as limparVideos, processarFilaNoServidor } from "../../video/fila.server.ts";
import { atualizarPecas } from "./atualizacoes.server.ts";
import { enrichGamesFromSteam, liberarFichas } from "./fichas.server.ts";
import { authorForSection } from "../site.ts";
import { diaBrasilia } from "../../visitas/core/dia.ts";
import { limparVisitas } from "../../visitas/server/limpeza.server.ts";
import { createHash } from "node:crypto";
import type { ResultSetHeader } from "mysql2";
import { db, json, query } from "../db.server.ts";
import { diagnose, generateJson, GeminiError } from "./gemini.server.ts";
import { youtubeCheck } from "./enrich.server.ts";
import { fetchFeed } from "./rss.server.ts";
import type { Review } from "../types.ts";
import { keywords, similarity, slugify } from "./text.ts";
import { dueCompilation, markCompilation, type CompilationKind } from "./compilations.server.ts";
import { guideCandidate, markGuide } from "./guides.server.ts";
import {
  consensusCandidate,
  consensusNumbers,
  consensusSources,
  gameKey,
  looksLikeReview,
  markConsensus,
  recordReview,
  refreshPublishedConsensus,
} from "./critics.server.ts";
import { gameIdFor, igdbCheck, igdbConfigured, syncGames, translateDescriptions } from "./igdb.server.ts";
import { fetchEpic, fetchGamerPower, markPromo, promoCandidate, promoSources, saveOffers, type Offer } from "./offers.server.ts";
import { localizeImages, writeArticle, writeFromSources, type BuiltArticle, type SourceItem } from "./writer.server.ts";

const TZ = "America/Sao_Paulo";

// ───────────── Configurações (tabela settings) ─────────────

interface Settings {
  enabled: boolean;
  postsPerDay: number;
  /** Teto das matérias reescritas da fila de fontes (promoções, consenso, compilações e guias não contam). */
  newsPerDay: number;
  sections: string[];
  minWords: number;
  /** Janela do dia (horário de Brasília) em que o robô publica. */
  startHour: number;
  endHour: number;
}

async function settings(): Promise<Settings> {
  const rows = await query<{ name: string; value: unknown }>("SELECT name, value FROM settings");
  const get = <T>(name: string, fallback: T) => json<T>(rows.find((r) => r.name === name)?.value, fallback);
  return {
    enabled: get("robot_enabled", false),
    postsPerDay: get("posts_per_day", 4),
    newsPerDay: get("news_per_day", 2),
    sections: get("robot_sections", ["noticias"]),
    minWords: get("robot_min_words", 300),
    startHour: get("robot_start_hour", 8),
    endHour: get("robot_end_hour", 22),
  };
}

// ───────────── Registro das execuções (cron_runs) ─────────────

const sqlNow = (d = new Date()) => d.toISOString().slice(0, 19).replace("T", " ");

async function startRun(job: string) {
  // Execução que ficou "running" por mais de 10 min foi interrompida (deploy/reinício do app).
  await db().query(
    "UPDATE cron_runs SET status = 'error', finished_at = UTC_TIMESTAMP(), message = 'Interrompida (o app reiniciou no meio, provavelmente por um deploy).' WHERE status = 'running' AND started_at < UTC_TIMESTAMP() - INTERVAL 10 MINUTE",
  );
  // Trava simples: outra execução do mesmo job há menos de 10 min ainda "rodando".
  const running = await query<{ id: number }>(
    "SELECT id FROM cron_runs WHERE job = ? AND status = 'running' AND started_at > UTC_TIMESTAMP() - INTERVAL 10 MINUTE LIMIT 1",
    [job],
  );
  if (running.length) return null;
  const [res] = await db().query<ResultSetHeader>("INSERT INTO cron_runs (job, status, started_at) VALUES (?, 'running', UTC_TIMESTAMP())", [job]);
  return res.insertId;
}

async function finishRun(id: number, status: "ok" | "error" | "skipped", message: string, stats: object = {}) {
  await db().query("UPDATE cron_runs SET status = ?, finished_at = UTC_TIMESTAMP(), message = ?, stats = ? WHERE id = ?", [
    status,
    message.slice(0, 1000),
    JSON.stringify(stats),
    id,
  ]);
}

export interface JobResult {
  status: "ok" | "error" | "skipped";
  message: string;
  stats?: Record<string, unknown>;
  post?: unknown;
}

async function runJob(job: string, fn: () => Promise<JobResult>): Promise<JobResult> {
  const id = await startRun(job);
  if (!id) return { status: "skipped", message: "Outra execução ainda está em andamento." };
  try {
    const result = await fn();
    // A rota responde antes de o job terminar (a CDN corta em ~1 min); o resultado completo,
    // inclusive o rascunho de um teste (dry), fica em cron_runs.stats para /api/cron/status.
    await finishRun(id, result.status, result.message, { ...result.stats, ...(result.post ? { post: result.post } : {}) });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await finishRun(id, "error", message);
    return { status: "error", message };
  }
}

/** Últimas execuções do robô (para /api/cron/status). */
export async function recentRuns(limit = 10) {
  const rows = await query<{ id: number; job: string; status: string; started_at: string; finished_at: string | null; message: string | null; stats: unknown }>(
    "SELECT id, job, status, started_at, finished_at, message, stats FROM cron_runs ORDER BY id DESC LIMIT ?",
    [limit],
  );
  return rows.map((r) => ({ ...r, stats: json<Record<string, unknown>>(r.stats, {}) }));
}

/** Diagnóstico das fontes: pautas por situação, pontuação e motivos de descarte (7 dias). */
export async function feedStats() {
  const byStatus = await query<{ feed: string; weight: number; status: string; n: number; avg_score: number }>(
    `SELECT f.name AS feed, f.weight, fi.status, COUNT(*) AS n, ROUND(AVG(fi.score)) AS avg_score FROM feed_items fi JOIN feeds f ON f.id = fi.feed_id
     WHERE fi.created_at > UTC_TIMESTAMP() - INTERVAL 7 DAY GROUP BY f.name, f.weight, fi.status ORDER BY f.weight DESC, f.name`,
  );
  const reasons = await query<{ feed: string; reason: string; n: number }>(
    `SELECT f.name AS feed, LEFT(COALESCE(fi.reason, ''), 60) AS reason, COUNT(*) AS n FROM feed_items fi JOIN feeds f ON f.id = fi.feed_id
     WHERE fi.created_at > UTC_TIMESTAMP() - INTERVAL 7 DAY AND fi.status IN ('skipped','failed') GROUP BY f.name, LEFT(COALESCE(fi.reason, ''), 60) ORDER BY n DESC LIMIT 60`,
  );
  const posts = await query<{ source_name: string; n: number }>(
    "SELECT source_name, COUNT(*) AS n FROM posts WHERE origin = 'auto' AND published_at > UTC_TIMESTAMP() - INTERVAL 7 DAY GROUP BY source_name ORDER BY n DESC",
  );
  return { byStatus, reasons, posts };
}

/** Teste dos modelos do Gemini; o resultado fica em cron_runs.stats (job "diag"). */
export function diag(): Promise<JobResult> {
  return runJob("diag", async () => {
    const stats = { ...(await diagnose()), youtube: await youtubeCheck(), igdb: await igdbCheck() };
    const ok = stats.tests.filter((t) => t.ok).map((t) => t.model);
    const yt = !stats.youtube.configured ? "YouTube: sem chave" : stats.youtube.ok ? "YouTube: ok" : `YouTube: erro ${stats.youtube.error ?? ""}`;
    const ig = !stats.igdb.configured ? "IGDB: sem chave" : stats.igdb.ok ? "IGDB: ok" : `IGDB: erro ${stats.igdb.error ?? ""}`;
    return { status: "ok", message: `${ok.length ? `Gemini respondendo: ${ok.join(", ")}` : "Nenhum modelo do Gemini respondeu"} · ${yt} · ${ig}`, stats };
  });
}

// ───────────── Coleta ─────────────

// Assuntos que não viram matéria automática (opinião, review de terceiros, sorteios, etc.).
const SKIP_PATTERNS: [RegExp, string][] = [
  [/\breview\b|\banalise\b|\bimpressions?\b|\bhands[- ]on\b|\bpreview\b/i, "review/impressões de terceiros (não reescrevemos opinião)"],
  [/\bquiz\b|\bpodcast\b|\bpoll\b|\bgiveaway\b|\bwin an?\b|\bsweepstakes\b/i, "quiz, podcast ou sorteio"],
  [/\b(best|cheapest)\b.*\b(deals?|prices?)\b|\bdeal of the day\b|\bblack friday\b.*\bdeals?\b|\bcyber monday\b/i, "lista de ofertas de loja"],
  // Oferta de varejo (Amazon/Walmart dos EUA, preço em dólar): pouco valor para o leitor brasileiro
  // e cara de afiliado. Promoções do site = jogo grátis, PS Plus, Game Pass, liquidação de loja digital.
  // ("Xbox signs deal with Riot" é notícia: "deal" sozinho não conta.)
  [
    /\bdeals? (on|for|at)\b|\bon sale\b|\b\d+% off\b|\bblack friday\b|\bprime day\b|\b(amazon|walmart|best buy|target)\b.*\b(price|discount|sale|cheap|deal)|\b(lowest|record[- ]low) price\b|\bprice (drop|cut)\b.*\b(amazon|walmart|best buy|target)\b/i,
    "oferta de varejo",
  ],
  [/\bwordle\b|\bconnections\b.*\bhints?\b|\bnyt\b|\bcrossword\b|\bstrands\b/i, "fora do tema (passatempos)"],
  [/\b(movies?|films?|tv series|tv shows?|netflix|hbo|disney\+|hulu|apple tv\+?|prime video|box office|oscars?|emmys?|golden globes?|showrunner|sitcom|miniseries|season \d+ (premiere|finale)|filmes?|bilheteria|temporada da s[ée]rie)\b/i, "cinema/TV"],
  [/\b(avengers|x-men|marvel studios|mcu|dc studios|dceu|doctor who|stranger things|game of thrones|house of the dragon|the boys|star trek|lord of the rings|harry potter|the mandalorian|andor|ahsoka|dune|justice league|fantastic four|deadpool)\b(?!.*\b(game|games|jogo|jogos|gameplay|playstation|xbox|steam|switch|pc)\b)/i, "cinema/TV (franquia sem jogo)"],
  [/\btalking point\b|\bopinion\b|\bfeature:|\bsoapbox\b|\bi (tried|played|feel|think|love|hate|spent|was)\b|\bwhy i\b|\bi'm\b/i, "texto de opinião"],
];

/** Seções que não são de games nos sites de origem (IGN, GameSpot, GamesRadar...). */
const URL_FORA_DO_TEMA = /\/(movies?|tv|television|film|films|comics?|entertainment|anime-manga|cinema|series)\//i;

const BOOST: [RegExp, number][] = [
  [/\b(announce[sd]?|reveal(ed|s)?|confirm(ed|s)?|launch(es|ed)?|release date|delay(ed|s)?|cancel(led|s|ed)?)\b/i, 15],
  [/\b(free|ps plus|game pass|epic games store)\b/i, 10],
  [/\b(update|patch|season|dlc|expansion|trailer|showcase|direct|state of play)\b/i, 8],
  [/\b(ps5|xbox|switch 2|switch|steam|nintendo|playstation)\b/i, 5],
];

function scoreItem(title: string, weight: number) {
  let score = weight * 10;
  for (const [re, pts] of BOOST) if (re.test(title)) score += pts;
  return score;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

export async function collect(): Promise<JobResult> {
  const result = await collectFeeds();
  if (!(await retryAfterGeminiOutage())) await catchUpMissedPublish();
  await limparVisitasDoDia();
  await atualizarPecasDaSemana();
  await rodarFilaSocial();
  await rodarVideoDoDia();
  return result;
}

/** Sábado: guias com dado novo na ficha ganham uma nota de atualização (sem Gemini). Falha não derruba a coleta. */
async function atualizarPecasDaSemana() {
  try {
    const r = await atualizarPecas();
    if (r.updated > 0) console.log(`[evergreen] ${r.updated} peça(s) atualizada(s)`);
  } catch (e) {
    console.error(`[evergreen] atualização falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`);
  }
}

/** Fila do Instagram (docs/instagram.md): decide e envia o próximo post. Falha não derruba a coleta. */
export async function rodarFilaSocial() {
  try {
    const r = await tickSocial();
    if (r.acao === "enviado") console.log(`[social] post ${r.postId} enviado ao Instagram`);
  } catch (e) {
    console.error(`[social] tick falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`);
  }
  // TikTok (docs/tiktok.md): sem await (o envio pode levar alguns minutos) e com falha isolada.
  void import("../../social/server/tiktok-fila.server.ts")
    .then((m) => m.tickTikTok())
    .then((r) => {
      if (r.postId) console.log(`[tiktok] matéria ${r.postId}: ${r.acao}`);
    })
    .catch((e) => console.error(`[tiktok] tick falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`));
}

/** Vídeos curtos (docs/instagram-stories-videos.md): escolhe a matéria do dia e limpa arquivos velhos. Falha não derruba a coleta. */
export async function rodarVideoDoDia() {
  try {
    const r = await escolherDoDia();
    if (/^job/.test(r)) console.log(`[video] ${r}`);
    await limparVideos();
    // Notícia quente (VH13): no máximo 1 por vez, dentro das regras (dias, limite da semana, trailer).
    await import("../../video/longo/quente.server.ts")
      .then((m) => m.rodarNoticiaQuente())
      .catch((e) => console.error(`[video] notícia quente falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`));
    void processarFilaNoServidor();
    // Vídeo longo (docs/video-horizontal.md, VH7): limpeza e a fila (só monta quando o vertical não está montando).
    void import("../../video/longo/fila-longo.server.ts")
      .then(async (m) => {
        await m.limparLongos();
        // Calendário (VH12): rascunhos do Resumo (sábado) e da Lista (quarta da semana A) e o prazo de aprovação.
        await import("../../video/longo/calendario.server.ts").then((c) => c.rodarCalendarioLongo()).catch((e) => console.error(`[longo] calendário falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`));
        await m.processarLongos();
      })
      .catch((e) => console.error(`[longo] ciclo falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`));
  } catch (e) {
    console.error(`[video] rotina diária falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`);
  }
}

let visitasLimpasEm = "";
/** Retenção das visitas (app/visitas): roda uma vez por dia, na primeira coleta depois da meia-noite de Brasília. Falha não derruba a coleta. */
async function limparVisitasDoDia() {
  const hoje = diaBrasilia();
  if (visitasLimpasEm === hoje) return;
  try {
    const r = await limparVisitas();
    visitasLimpasEm = hoje;
    if (Object.values(r).some((n) => n > 0)) console.log(`[visitas] limpeza: ${JSON.stringify(r)}`);
  } catch (e) {
    console.error(`[visitas] limpeza falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`);
  }
}

/**
 * Rede de segurança do agendador: em 2026-11-13 o Cron Job "publicar" da Hostinger deixou de
 * chamar o site por 5 h seguidas (19h05 a 23h05), enquanto a coleta rodava normalmente. Se a
 * última execução de "publicar" (qualquer resultado) tem mais de 75 min, a coleta chama a
 * publicação. publish() continua respeitando horário, limite diário e intervalo; com o cron
 * saudável (de hora em hora) isto nunca dispara.
 */
async function catchUpMissedPublish() {
  const [last] = await query<{ started_at: string }>("SELECT started_at FROM cron_runs WHERE job = 'publicar' ORDER BY id DESC LIMIT 1");
  const age = last ? Date.now() - new Date(String(last.started_at).replace(" ", "T") + "Z").getTime() : Infinity;
  if (age < 75 * 60_000) return null;
  console.warn(`[robô] "publicar" sem rodar há ${Math.round(age / 60_000)} min; a coleta assume.`);
  return publish();
}

/**
 * O Gemini devolve 503 ("high demand") com frequência, e a publicação só roda de hora em hora:
 * cada falha custava 1 h sem matéria. Se a última publicação falhou por instabilidade do Gemini
 * há menos de 45 min, a coleta seguinte (a cada 30 min) já tenta de novo. publish() continua
 * respeitando horário, limite diário e intervalo; a trava do job evita duas ao mesmo tempo.
 */
async function retryAfterGeminiOutage() {
  const [last] = await query<{ status: string; message: string | null }>(
    "SELECT status, message FROM cron_runs WHERE job = 'publicar' AND started_at > UTC_TIMESTAMP() - INTERVAL 45 MINUTE ORDER BY id DESC LIMIT 1",
  );
  if (last?.status !== "error" || !last.message?.startsWith(GEMINI_DOWN)) return null;
  return publish();
}

const GEMINI_DOWN = "Gemini indisponível";

function collectFeeds(): Promise<JobResult> {
  return runJob("coletar", async () => {
    const feeds = await query<{ id: number; name: string; url: string; weight: number }>("SELECT id, name, url, weight FROM feeds WHERE active = 1");
    const cutoff = Date.now() - 48 * 3600_000;
    let added = 0;
    let skipped = 0;
    const errors: string[] = [];
    // Análises de outros veículos não viram notícia: a nota alimenta o consenso da crítica.
    const toRead: { itemId: number; feedId: number; feedName: string; title: string; url: string; publishedAt: Date }[] = [];

    for (const feed of feeds) {
      try {
        const items = await fetchFeed(feed.url);
        for (const it of items) {
          const review = looksLikeReview(it.title);
          // Análise vale por mais tempo: as notas do mesmo jogo saem ao longo de dias.
          const oldest = review ? Date.now() - 21 * 86400_000 : cutoff;
          if (!it.publishedAt || it.publishedAt.getTime() < oldest || it.publishedAt.getTime() > Date.now() + 3600_000) continue;
          const skip: [RegExp, string] | undefined = review ? [/./, "análise de outro veículo (vai para o consenso da crítica)"] : (URL_FORA_DO_TEMA.test(it.url) ? ([/./, "fora do tema (seção de cinema/TV/quadrinhos do site de origem)"] as [RegExp, string]) : SKIP_PATTERNS.find(([re]) => re.test(it.title)));
          const [res] = await db().query<ResultSetHeader>(
            `INSERT IGNORE INTO feed_items (feed_id, guid_hash, title, url, summary, media, published_at, status, score, reason)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              feed.id,
              hash(it.guid || it.url),
              it.title.slice(0, 400),
              it.url.slice(0, 600),
              it.summary.slice(0, 20000),
              JSON.stringify(it.media),
              sqlNow(it.publishedAt),
              skip ? "skipped" : "new",
              scoreItem(it.title, feed.weight),
              skip ? skip[1] : null,
            ],
          );
          if (res.affectedRows) skip ? skipped++ : added++;
          if (res.affectedRows && review) toRead.push({ itemId: res.insertId, feedId: feed.id, feedName: feed.name, title: it.title, url: it.url, publishedAt: it.publishedAt });
        }
        await db().query("UPDATE feeds SET last_fetched_at = UTC_TIMESTAMP(), last_error = NULL WHERE id = ?", [feed.id]);
      } catch (err) {
        // "fetch failed" sozinho não diz nada: inclui a causa (DNS, TLS, conexão recusada...).
        const cause = err instanceof Error && err.cause instanceof Error ? ` (${(err.cause as Error & { code?: string }).code ?? ""} ${err.cause.message})` : "";
        const msg = `${err instanceof Error ? err.message : String(err)}${cause}`;
        errors.push(`${feed.name}: ${msg}`);
        await db().query("UPDATE feeds SET last_fetched_at = UTC_TIMESTAMP(), last_error = ? WHERE id = ?", [msg.slice(0, 500), feed.id]);
      }
    }

    // Notas das análises novas (até 40 por coleta; o resto fica para a próxima vez que aparecer no feed).
    let reviews = 0;
    for (const r of toRead.slice(0, 40)) {
      const res = await recordReview(r).catch((err) => ({ ok: false, reason: `análise: erro ${err instanceof Error ? err.message : err}` }));
      if (res.ok) reviews++;
      await db().query("UPDATE feed_items SET reason = ? WHERE id = ?", [res.reason.slice(0, 500), r.itemId]);
    }
    const refreshed = await refreshPublishedConsensus();

    // Jogos grátis (Epic + GamerPower): no máximo a cada 3 h, registrado como job "ofertas".
    const offers = await maybeCollectOffers();
    // Jogos e lançamentos (IGDB): no máximo a cada 6 h, registrado como job "jogos".
    const games = await maybeCollectGames();

    // Itens velhos que nunca foram usados saem da fila.
    await db().query("UPDATE feed_items SET status = 'skipped', reason = 'expirou (mais de 48 h)' WHERE status = 'new' AND published_at < UTC_TIMESTAMP() - INTERVAL 48 HOUR");

    return {
      status: errors.length === feeds.length && feeds.length ? "error" : "ok",
      message: `${added} novos na fila, ${skipped} descartados${reviews ? `, ${reviews} nota(s) de análise para o consenso` : ""}${refreshed ? `, ${refreshed} consenso(s) atualizado(s)` : ""}${errors.length ? `; falhas: ${errors.join(" | ")}` : ""}${offers ? ` · ofertas: ${offers.message}` : ""}${games ? ` · jogos: ${games.message}` : ""}`,
      stats: { feeds: feeds.length, added, skipped, reviews, refreshed, errors: errors.length },
    };
  });
}

// ───────────── Ofertas (jogos grátis) ─────────────

/** Busca os jogos grátis na Epic e na GamerPower e atualiza free_games. */
export function collectOffers(): Promise<JobResult> {
  return runJob("ofertas", async () => {
    const settle = async (source: Offer["source"], fn: () => Promise<Offer[]>) => {
      try {
        return { source, offers: await fn(), ok: true };
      } catch {
        return { source, offers: [] as Offer[], ok: false };
      }
    };
    const results = await Promise.all([settle("epic", fetchEpic), settle("gamerpower", fetchGamerPower)]);
    // Só encerra ofertas "sumidas" de uma origem que respondeu (falha de rede não apaga nada).
    const answered = results.filter((r) => r.ok && r.offers.length).map((r) => r.source);
    const offers = results.flatMap((r) => r.offers);
    const added = await saveOffers(offers, answered);
    const epic = results[0].offers;
    const now = Date.now();
    const freeNow = epic.filter((o) => o.startsAt && o.startsAt.getTime() <= now).map((o) => o.name);
    const failed = results.filter((r) => !r.ok || !r.offers.length).map((r) => r.source);
    return {
      status: failed.length === results.length ? "error" : "ok",
      message: `${offers.length} oferta(s), ${added} nova(s). Epic grátis agora: ${freeNow.join(", ") || "nenhum"}${failed.length ? `; sem resposta: ${failed.join(", ")}` : ""}`,
      stats: { total: offers.length, added, epic: epic.map((o) => ({ name: o.name, from: o.startsAt, to: o.endsAt })), failed },
    };
  });
}

/** Lançamentos do IGDB → tabela games; depois traduz as descrições que faltam (1 pedido ao Gemini). */
export function collectGames(): Promise<JobResult> {
  return runJob("jogos", async () => {
    if (!igdbConfigured()) return { status: "skipped", message: "IGDB sem chave (IGDB_CLIENT_ID / IGDB_CLIENT_SECRET)." };
    const sync = await syncGames();
    let translated = 0;
    let translateError = "";
    try {
      translated = await translateDescriptions();
    } catch (err) {
      // Gemini fora do ar não perde a sincronização; as descrições ficam para a próxima vez.
      translateError = err instanceof Error ? err.message.slice(0, 200) : String(err);
    }
    // Fichas: requisitos/preço/idiomas pela Steam e liberação para o Google (docs/crescimento.md, frente 2).
    let steam = { checked: 0, found: 0, missing: 0 };
    let index = { released: 0, candidates: 0, cap: 0 };
    let ficheError = "";
    try {
      steam = await enrichGamesFromSteam();
      index = await liberarFichas();
    } catch (err) {
      ficheError = err instanceof Error ? err.message.slice(0, 200) : String(err);
    }
    return {
      status: "ok",
      message: `${sync.fetched} do IGDB: ${sync.created} novos, ${sync.updated} atualizados, ${sync.skipped} ignorados, ${sync.removed} removidos; ${translated} descrição(ões) em português${translateError ? ` (tradução falhou: ${translateError})` : ""}; extras ${sync.extras}${sync.extrasError ? ` (falhou: ${sync.extrasError})` : ""}; Steam ${steam.found}/${steam.checked}; fichas liberadas: ${index.released}${ficheError ? ` (fichas falharam: ${ficheError})` : ""}`,
      stats: { ...sync, translated, steam, index },
    };
  });
}

async function maybeCollectGames() {
  if (!igdbConfigured()) return null;
  const recent = await query<{ id: number }>(
    "SELECT id FROM cron_runs WHERE job = 'jogos' AND status IN ('ok','running') AND started_at > UTC_TIMESTAMP() - INTERVAL 6 HOUR LIMIT 1",
  );
  return recent.length ? null : collectGames();
}

async function maybeCollectOffers() {
  const recent = await query<{ id: number }>(
    "SELECT id FROM cron_runs WHERE job = 'ofertas' AND status IN ('ok','running') AND started_at > UTC_TIMESTAMP() - INTERVAL 3 HOUR LIMIT 1",
  );
  return recent.length ? null : collectOffers();
}

// ───────────── Publicação ─────────────

/** Dia de hoje no fuso de Brasília, como intervalo UTC para o banco. */
function todayRangeUTC() {
  const now = new Date();
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
  // Brasília é UTC-3 (sem horário de verão desde 2019).
  const start = new Date(`${ymd}T03:00:00Z`);
  return { start: sqlNow(start), hour: Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }).format(now)) };
}

async function uniqueSlug(section: string, base: string) {
  const slug = base || "materia";
  const rows = await query<{ slug: string }>("SELECT slug FROM posts WHERE section = ? AND (slug = ? OR slug LIKE ?)", [section, slug, `${slug}-%`]);
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(slug)) return slug;
  for (let i = 2; ; i++) if (!taken.has(`${slug}-${i}`)) return `${slug}-${i}`;
}

/** Matérias do site para link interno: as que dividem palavras com o assunto vêm primeiro. */
async function relatedPosts(titles: string[], excludeId?: number) {
  const rows = await query<{ id: number; section: string; slug: string; title: string }>(
    `SELECT id, section, slug, title FROM posts WHERE status = 'published' AND published_at <= UTC_TIMESTAMP() AND sponsor_order_id IS NULL
     AND published_at > UTC_TIMESTAMP() - INTERVAL 120 DAY ORDER BY published_at DESC LIMIT 200`,
  );
  const kw = new Set(titles.flatMap((t) => [...keywords(t)]));
  return rows
    .filter((r) => r.id !== excludeId)
    .map((r, i) => ({ r, score: [...keywords(r.title)].filter((w) => kw.has(w)).length * 10 - i / 100 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ r }) => ({ title: r.title, url: `/${r.section}/${r.slug}` }));
}

/**
 * Fila de pautas em ordem de escolha. A pontuação da coleta (peso da fonte × 10 + tipo de notícia)
 * favorecia sempre IGN e GameSpot: o resto expirava na fila. Agora (2026-11-12) conta mais o assunto:
 *   + tipo de notícia (anúncio, data, adiamento...), como na coleta
 *   + peso da fonte, mas só ×3 (diferença máxima de ~12 pontos, antes 40)
 *   + 10 por outro veículo cobrindo o mesmo assunto (sinal de notícia importante)
 *   + 8 se saiu nas últimas 6 h
 *   − 12 por matéria que a mesma fonte já rendeu nas últimas 24 h (rodízio)
 */
async function rankedQueue() {
  const rows = await query<SourceItem & { score: number; weight: number }>(
    `SELECT ${ITEM_COLS}, fi.score, f.weight FROM feed_items fi JOIN feeds f ON f.id = fi.feed_id
     WHERE fi.status = 'new' AND fi.published_at > UTC_TIMESTAMP() - INTERVAL 48 HOUR
     ORDER BY fi.published_at DESC LIMIT 200`,
  );
  const used = await query<{ source_name: string; n: number }>(
    "SELECT source_name, COUNT(*) AS n FROM posts WHERE origin = 'auto' AND published_at > UTC_TIMESTAMP() - INTERVAL 24 HOUR GROUP BY source_name",
  );
  const usedBy = new Map(used.map((u) => [u.source_name, Number(u.n)]));
  const kws = rows.map((r) => keywords(r.title));
  const now = Date.now();
  const ranked = rows.map((r, i) => {
    const topicBoost = Number(r.score) - Number(r.weight) * 10; // o que a coleta somou pelo tipo de notícia
    const others = new Set(rows.filter((o, j) => j !== i && o.feed_id !== r.feed_id && similarity(kws[i], kws[j]) >= 0.5).map((o) => o.feed_id)).size;
    const fresh = now - new Date(String(r.published_at).replace(" ", "T") + (String(r.published_at).includes("Z") ? "" : "Z")).getTime() < 6 * 3600_000;
    const rank = topicBoost + Number(r.weight) * 3 + others * 10 + (fresh ? 8 : 0) - (usedBy.get(r.feed_name) ?? 0) * 12;
    return { item: r as SourceItem, rank };
  });
  return ranked.sort((a, b) => b.rank - a.rank).map((x) => x.item);
}

/**
 * Dois títulos falam do mesmo fato: metade das palavras significativas em comum (do menor)
 * e um mínimo absoluto de palavras, para títulos curtos da mesma franquia não colidirem.
 */
export function sameStory(a: Set<string>, b: Set<string>, minShared = 2) {
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n >= minShared && n / Math.min(a.size, b.size) >= 0.5;
}

/**
 * Assunto que já virou matéria nos últimos 4 dias não vira outra. A trava da publicação só
 * pegava o que estava na fila naquela hora; em 2026-11-14 a saída do Jensen Huang saiu duas
 * vezes, com um dia de diferença. Compara com os títulos das fontes já usadas (mesmo idioma
 * das pautas) e tira da fila; fora do teste, marca como descartada.
 */
async function dropCovered(queue: SourceItem[], dry: boolean) {
  const used = await query<{ title: string; post_id: number | null; reason: string | null }>(
    `SELECT fi.title, fi.post_id, fi.reason FROM feed_items fi
     WHERE fi.published_at > UTC_TIMESTAMP() - INTERVAL 4 DAY
       AND ((fi.status = 'used' AND fi.post_id IS NOT NULL) OR (fi.status = 'skipped' AND fi.reason LIKE 'mesmo assunto do post #%'))`,
  );
  if (!used.length) return queue;
  const covered = used.map((u) => ({ kw: keywords(u.title), post: u.post_id ?? Number(/#(\d+)/.exec(u.reason ?? "")?.[1]) }));
  const keep: SourceItem[] = [];
  const drop = new Map<number, number[]>();
  for (const item of queue) {
    const kw = keywords(item.title);
    const hit = covered.find((c) => sameStory(kw, c.kw));
    if (!hit) keep.push(item);
    else drop.set(hit.post, [...(drop.get(hit.post) ?? []), item.id]);
  }
  if (!dry) for (const [post, ids] of drop) await markItems(ids, "skipped", `assunto já publicado (post #${post})`);
  return keep;
}

/** Fontes do mesmo assunto (outros veículos) entram juntas: mais contexto, texto mais original. */
function groupFor(item: SourceItem, queue: SourceItem[]) {
  const kw = keywords(item.title);
  return [item, ...queue.filter((q) => q.id !== item.id && q.feed_id !== item.feed_id && similarity(kw, keywords(q.title)) >= 0.5).slice(0, 2)];
}

export interface PublishOptions {
  /** Gera e devolve a matéria sem gravar nada (teste). */
  dry?: boolean;
  /** Ignora horário, limite diário e intervalo (não ignora robot_enabled, exceto em dry). */
  force?: boolean;
  /** Reescreve um post já publicado (mesmo endereço) com as regras atuais. */
  redoPostId?: number;
  /** Só com dry: testa o consenso da crítica de um jogo (nome), mesmo abaixo do mínimo de análises. */
  consensusGame?: string;
  /** Gera essa compilação fora do dia dela (e só ela). Sem dry, publica (botão do painel, com force). */
  compilation?: CompilationKind;
  /** Só com dry: testa o guia de requisitos de PC (ignora o limite diário). */
  guide?: boolean;
}

const ITEM_COLS = `fi.id, fi.feed_id, f.name AS feed_name, fi.title, fi.url, fi.summary, fi.media, fi.published_at`;

function geminiFailure(err: unknown): JobResult | null {
  // Limite do plano gratuito ou instabilidade: não queima a pauta; tenta de novo na próxima execução.
  if (err instanceof GeminiError && err.isRateLimit) return { status: "error", message: `Limite do Gemini atingido; nova tentativa na próxima execução. (${err.message})` };
  if (err instanceof GeminiError && err.isTransient) return { status: "error", message: `${GEMINI_DOWN}; nova tentativa na próxima coleta (até 30 min). (${err.message})` };
  return null;
}

/** Resumo do que foi gerado (para o teste dry e o registro em cron_runs). */
function summary(a: BuiltArticle, slug: string) {
  return {
    url: `/${a.section}/${slug}`,
    title: a.title,
    focusKeyword: a.focusKeyword,
    metaDescription: a.metaDescription,
    excerpt: a.excerpt,
    tags: a.tags,
    platforms: a.platforms,
    cover: { url: a.cover.url, size: `${a.cover.width}x${a.cover.height}`, sharpness: a.cover.sharpness },
    images: a.bodyImages.length,
    video: a.video?.youtubeId ?? null,
    words: a.words,
    model: a.model,
    attempts: a.attempts,
    fixes: a.fixes,
    sources: a.sources.map((s) => s.name),
    body: a.body,
  };
}

export function publish(opts: PublishOptions = {}): Promise<JobResult> {
  const job = opts.dry ? "publicar-teste" : opts.redoPostId ? "refazer" : "publicar";
  return runJob(job, async () => {
    const cfg = await settings();
    if (opts.redoPostId) return redo(opts.redoPostId, cfg, Boolean(opts.dry));
    if (!cfg.enabled && !opts.dry) return { status: "skipped", message: "Robô desligado (settings.robot_enabled)." };

    if (!opts.force && !opts.dry) {
      const { start, hour } = todayRangeUTC();
      if (hour < cfg.startHour || hour >= cfg.endHour) return { status: "skipped", message: `Fora do horário de publicação (${hour}h).` };
      const [{ total }] = await query<{ total: number }>("SELECT COUNT(*) AS total FROM posts WHERE origin = 'auto' AND published_at >= ?", [start]);
      if (Number(total) >= cfg.postsPerDay) return { status: "skipped", message: `Limite diário atingido (${total}/${cfg.postsPerDay}).` };
      // Espalha os posts pelo dia: intervalo mínimo entre publicações automáticas.
      const gapHours = Math.max(1, Math.floor((cfg.endHour - cfg.startHour) / cfg.postsPerDay));
      const recent = await query<{ id: number }>("SELECT id FROM posts WHERE origin = 'auto' AND published_at > UTC_TIMESTAMP() - INTERVAL ? HOUR LIMIT 1", [gapHours]);
      if (recent.length) return { status: "skipped", message: `Aguardando o intervalo de ${gapHours} h entre posts.` };
    }

    const recentTitles = (
      await query<{ title: string }>("SELECT title FROM posts WHERE status = 'published' AND published_at > UTC_TIMESTAMP() - INTERVAL 5 DAY ORDER BY published_at DESC LIMIT 40")
    ).map((r) => r.title);
    const tried: string[] = [];

    // 1º: jogo grátis da Epic que ainda não virou matéria (é pauta com hora para acabar).
    const testing = Boolean(opts.compilation || (opts.dry && (opts.consensusGame || opts.guide)));
    const promo = testing ? null : await promoCandidate();
    if (promo) {
      let result;
      try {
        const prepared = await promoSources(promo);
        result = await writeFromSources(prepared, {
          sections: ["promocoes"],
          minWords: cfg.minWords,
          recentTitles,
          related: await relatedPosts([promo.name]),
        });
      } catch (err) {
        const fail = geminiFailure(err);
        if (fail) return { ...fail, stats: { tried } };
        throw err;
      }
      if (result.ok) {
        const a = { ...result.article, section: "promocoes", platforms: ["pc"] };
        const slug = await uniqueSlug(a.section, slugify(a.title));
        if (opts.dry) return { status: "ok", message: `Teste: matéria de promoção gerada (${a.words} palavras), nada foi gravado.`, post: summary(a, slug), stats: { tried } };
        const postId = await insertPost(a, slug, { name: promo.store, url: promo.url, art: "abcd"[promo.id % 4] });
        await markPromo(promo.id, "used", null, postId);
        return {
          status: "ok",
          message: `Publicado: /${a.section}/${slug} (grátis: ${promo.name}; ${a.words} palavras, ${a.bodyImages.length + 1} imagens${a.video ? ", vídeo" : ""})`,
          stats: { postId, words: a.words, model: a.model, attempts: a.attempts, fixes: a.fixes, tried },
        };
      }
      tried.push(`grátis "${promo.name}": ${result.reason}`);
      if (!opts.dry) await markPromo(promo.id, result.status, result.reason);
    }

    // 2º: consenso da crítica de um jogo que juntou análises suficientes.
    const cons = opts.compilation || (opts.dry && opts.guide) ? null : await consensusCandidate(opts.dry ? opts.consensusGame : undefined);
    if (cons) {
      const prepared = await consensusSources(cons);
      let result;
      if (prepared.usable < 3) {
        result = { ok: false as const, status: "skipped" as const, reason: `só ${prepared.usable} análise(s) com texto legível` };
      } else {
        try {
          result = await writeFromSources(prepared, { sections: ["reviews"], minWords: cfg.minWords, recentTitles, related: await relatedPosts([cons.name]) });
        } catch (err) {
          const fail = geminiFailure(err);
          if (fail) return { ...fail, stats: { tried } };
          throw err;
        }
      }
      if (result.ok) {
        const a = { ...result.article, section: "reviews" };
        const nums = consensusNumbers(cons.rows);
        const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
        const review: Review = { score: nums.score, verdict: String(a.extra.verdict ?? ""), pros: list(a.extra.pros), cons: list(a.extra.cons), critics: nums.critics };
        const slug = await uniqueSlug(a.section, slugify(a.title));
        if (opts.dry)
          return { status: "ok", message: `Teste: consenso da crítica gerado (${cons.name}, ${cons.rows.length} análises, ${a.words} palavras), nada foi gravado.`, post: { ...summary(a, slug), review }, stats: { tried } };
        const outlets = cons.rows.map((r) => r.outlet);
        const sourceName = outlets.length > 3 ? `${outlets.slice(0, 3).join(", ")} e outros` : outlets.join(", ");
        const postId = await insertPost(a, slug, { name: sourceName, url: cons.rows[0].url, art: "abcd"[cons.rows.length % 4] }, { review });
        await markConsensus(cons, "used", null, postId);
        return {
          status: "ok",
          message: `Publicado: /${a.section}/${slug} (consenso: ${cons.name}, média ${nums.score} de ${cons.rows.length} análises; ${a.words} palavras)`,
          stats: { postId, words: a.words, model: a.model, attempts: a.attempts, fixes: a.fixes, tried },
        };
      }
      tried.push(`consenso "${cons.name}": ${result.reason}`);
      if (!opts.dry) await markConsensus(cons, result.status, result.reason);
    }

    // 3º: artigo de compilação no dia dele (ofertas na sexta, resumo no domingo, grátis do mês no dia 1º).
    const comp = opts.consensusGame || (opts.dry && opts.guide) ? null : await dueCompilation(opts.compilation);
    if (comp) {
      let result;
      try {
        result = await writeFromSources(comp.prepared, {
          sections: [comp.section],
          minWords: cfg.minWords,
          recentTitles,
          related: comp.kind === "resumo" ? [] : await relatedPosts([comp.tag, comp.kind === "ofertas" ? "promoção Steam desconto" : comp.kind === "gratis-mes" ? "jogos grátis" : "lançamentos jogos"]),
        });
      } catch (err) {
        const fail = geminiFailure(err);
        if (fail) return { ...fail, stats: { tried } };
        throw err;
      }
      if (result.ok) {
        const a = { ...result.article, section: comp.section, platforms: comp.kind === "ofertas" ? ["pc"] : result.article.platforms };
        const slug = await uniqueSlug(a.section, slugify(a.title));
        if (opts.dry) return { status: "ok", message: `Teste: compilação "${comp.kind}" gerada (${a.words} palavras), nada foi gravado.`, post: summary(a, slug), stats: { tried } };
        const postId = await insertPost(a, slug, { ...comp.source, art: "abcd"[a.words % 4] }, { tag: comp.tag, draft: comp.draft, social: comp.social });
        await markCompilation(comp.kind, comp.period);
        return {
          status: "ok",
          message: comp.draft
            ? `Rascunho para revisar: /${a.section}/${slug} (peça da semana ${comp.period}; ${a.words} palavras). Revise em /admin/materias e publique.`
            : `Publicado: /${a.section}/${slug} (compilação ${comp.kind}, ${comp.period}; ${a.words} palavras)`,
          stats: { postId, words: a.words, model: a.model, attempts: a.attempts, fixes: a.fixes, tried },
        };
      }
      tried.push(`compilação ${comp.kind}: ${result.reason}`);
      // Não insiste a cada hora: o período fica marcado e a próxima sai no período seguinte.
      // (Pedido manual que falhou não marca: o automático do dia ainda pode sair.)
      if (!opts.dry && !opts.compilation) await markCompilation(comp.kind, comp.period);
    }
    if (opts.compilation)
      return {
        status: "skipped",
        message: comp ? `Compilação "${opts.compilation}" não saiu: ${tried.at(-1)}` : `Sem dados para a compilação "${opts.compilation}" agora.`,
        stats: { tried },
      };

    // 4º: guia de requisitos de PC de um jogo grande que está saindo (no máximo 1 por dia).
    const guide = (opts.dry && (opts.consensusGame || opts.compilation)) ? null : await guideCandidate(Boolean(opts.dry && opts.guide));
    if (guide) {
      let result;
      try {
        result = await writeFromSources(guide.prepared, { sections: ["guias"], minWords: cfg.minWords, recentTitles, related: await relatedPosts([guide.name]) });
      } catch (err) {
        const fail = geminiFailure(err);
        if (fail) return { ...fail, stats: { tried } };
        throw err;
      }
      if (result.ok) {
        const a = { ...result.article, section: "guias", platforms: ["pc"] };
        const slug = await uniqueSlug(a.section, slugify(a.title));
        if (opts.dry) return { status: "ok", message: `Teste: guia de requisitos gerado (${guide.name}, ${a.words} palavras), nada foi gravado.`, post: summary(a, slug), stats: { tried } };
        const postId = await insertPost(a, slug, { name: "Steam", url: guide.storeUrl, art: "abcd"[guide.gameId % 4] }, { tag: "Requisitos", gameId: guide.gameId });
        await markGuide(guide.gameId, `publicado #${postId}`);
        return {
          status: "ok",
          message: `Publicado: /${a.section}/${slug} (guia de requisitos: ${guide.name}; ${a.words} palavras)`,
          stats: { postId, words: a.words, model: a.model, attempts: a.attempts, fixes: a.fixes, tried },
        };
      }
      tried.push(`guia "${guide.name}": ${result.reason}`);
      if (!opts.dry) await markGuide(guide.gameId, result.reason);
    }
    if (opts.dry && opts.guide) return { status: "skipped", message: `Teste: nenhum guia gerado. ${tried.join(" · ") || "Nenhum jogo de PC saindo agora com requisitos mínimo e recomendado na Steam."}`, stats: { tried } };

    if (!opts.force && !opts.dry) {
      const [{ total }] = await query<{ total: number }>(
        "SELECT COUNT(*) AS total FROM posts p WHERE p.origin = 'auto' AND p.published_at >= ? AND EXISTS (SELECT 1 FROM feed_items fi WHERE fi.post_id = p.id)",
        [todayRangeUTC().start],
      );
      if (Number(total) >= cfg.newsPerDay)
        return { status: "skipped", message: `Limite de matérias reescritas atingido (${total}/${cfg.newsPerDay}).${tried.length ? ` ${tried.join(" · ")}` : ""}`, stats: { tried } };
    }

    const queue = await dropCovered(await rankedQueue(), Boolean(opts.dry));
    if (!queue.length) return { status: "skipped", message: `Fila vazia: nenhuma pauta nova.${tried.length ? ` ${tried.join(" · ")}` : ""}`, stats: { tried } };
    // Até 3 pautas por execução: se uma for descartada, tenta a próxima.
    for (const item of queue.slice(0, 3)) {
      const group = groupFor(item, queue);
      let result;
      try {
        result = await writeArticle(group, {
          sections: cfg.sections,
          minWords: cfg.minWords,
          recentTitles,
          related: await relatedPosts(group.map((g) => g.title)),
        });
      } catch (err) {
        const fail = geminiFailure(err);
        if (fail) return { ...fail, stats: { tried } };
        throw err;
      }
      if (!result.ok) {
        tried.push(`#${item.id}: ${result.reason}`);
        if (!opts.dry) await markItems([item.id], result.status, result.reason);
        continue;
      }
      const a = result.article;
      // Segunda trava: a fonte pode ter título que não entrega o assunto (piada, trocadilho).
      // O título já escrito em português é comparado com o que saiu nos últimos 5 dias.
      const twin = recentTitles.find((t) => sameStory(keywords(a.title), keywords(t), 3));
      if (twin) {
        const reason = `assunto já publicado: "${twin}"`;
        tried.push(`#${item.id}: ${reason}`);
        if (!opts.dry) await markItems(group.map((g) => g.id), "skipped", reason);
        continue;
      }
      const slug = await uniqueSlug(a.section, slugify(a.title));
      if (opts.dry) return { status: "ok", message: `Teste: matéria gerada (${a.words} palavras), nada foi gravado.`, post: summary(a, slug), stats: { tried } };

      const postId = await insertPost(a, slug, { name: item.feed_name, url: item.url, art: "abcd"[item.id % 4] });
      const res = { insertId: postId };
      await markItems([item.id], "used", null, postId);
      // O mesmo assunto em outros veículos não vira outro post: marca tudo que se parece
      // com qualquer fonte do grupo (pega também quem só se parece com uma fonte relacionada).
      const groupKw = group.map((g) => keywords(g.title));
      const sameTopic = queue.filter((q) => q.id !== item.id && groupKw.some((k) => similarity(k, keywords(q.title)) >= 0.5));
      await markItems(sameTopic.map((r) => r.id), "skipped", `mesmo assunto do post #${res.insertId}`);
      return {
        status: "ok",
        message: `Publicado: /${a.section}/${slug} (${a.words} palavras, ${a.bodyImages.length + 1} imagens${a.video ? ", vídeo" : ""}, fontes: ${a.sources.map((s) => s.name).join(", ")})`,
        stats: { postId: res.insertId, words: a.words, model: a.model, attempts: a.attempts, fixes: a.fixes, tried },
      };
    }
    return { status: "skipped", message: `Nenhuma pauta aproveitada nesta execução. ${tried.join(" · ")}`, stats: { tried } };
  }).then(async (r) => {
    // Assim que algo é publicado, a fila do Instagram já decide se pode sair agora (o intervalo mínimo é respeitado).
    if (!opts.dry && r.status === "ok" && /^Publicado:/.test(r.message ?? "")) await rodarFilaSocial();
    return r;
  });
}

/** Grava a matéria (imagens já baixadas para /media) e devolve o id. */
async function insertPost(a: BuiltArticle, slug: string, source: { name: string; url: string; art: string }, extra: { review?: Review; tag?: string; gameId?: number; draft?: boolean; social?: import("../../social/site.server.ts").DicaSocial } = {}) {
  const { review, tag } = extra;
  // Peça para revisão: rascunho sem data (não conta no limite diário nem aparece no site até o dono publicar).
  const status = extra.draft ? "draft" : "published";
  const publishedAt = extra.draft ? "NULL" : "UTC_TIMESTAMP()";
  const local = await localizeImages(a, slug);
  // Ficha do jogo (/jogos/:slug): liga quando a palavra-chave é o nome de um jogo do IGDB.
  const gameId = extra.gameId ?? (await gameIdFor(a.focusKeyword, gameKey).catch(() => null));
  const [res] = await db().query<ResultSetHeader>(
    `INSERT INTO posts (section, slug, status, origin, title, excerpt, meta_description, focus_keyword, tags, platforms, author, read_minutes, art,
       image_url, image_alt, image_credit, body, source_name, source_url, review, tag, game_id, noindex, published_at)
     VALUES (?, ?, ?, 'auto', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${publishedAt})`,
    [
      a.section,
      slug,
      status,
      a.title,
      a.excerpt,
      a.metaDescription,
      a.focusKeyword,
      JSON.stringify(a.tags),
      JSON.stringify(a.platforms),
      authorForSection(a.section)?.name ?? "Redação Respawnou",
      a.readMinutes,
      source.art,
      local.cover.src,
      a.coverAlt,
      local.coverCredit,
      JSON.stringify(local.body),
      source.name,
      source.url,
      review ? JSON.stringify(review) : null,
      tag ?? null,
      gameId,
      tag === "Requisitos" ? 1 : 0, // guias em molde ficam no site, fora do Google (docs/revisao-materias.md)
    ],
  );
  // Instagram: só matéria publicada entra na fila (rascunho não); a arte e o envio saem no próximo tick.
  if (!extra.draft) await enfileirar(res.insertId, extra.social);
  return res.insertId;
}

/** Reescreve um post (mesmo endereço e data) a partir das pautas que o originaram. */
async function redo(postId: number, cfg: Settings, dry: boolean): Promise<JobResult> {
  const [post] = await query<{ id: number; section: string; slug: string }>("SELECT id, section, slug FROM posts WHERE id = ?", [postId]);
  if (!post) return { status: "error", message: `Post #${postId} não existe.` };
  const items = await query<SourceItem & { status: string }>(
    `SELECT ${ITEM_COLS}, fi.status FROM feed_items fi JOIN feeds f ON f.id = fi.feed_id
     WHERE fi.post_id = ? OR fi.reason = ? ORDER BY fi.status = 'used' DESC, fi.score DESC`,
    [postId, `mesmo assunto do post #${postId}`],
  );
  const main = items.find((i) => i.status === "used");
  if (!main) return { status: "error", message: `Post #${postId} não tem pauta de origem (não foi feito pelo robô).` };
  const group = groupFor(main, items);
  let result;
  try {
    result = await writeArticle(group, {
      sections: [post.section],
      minWords: cfg.minWords,
      recentTitles: [],
      related: await relatedPosts(group.map((g) => g.title), postId),
    });
  } catch (err) {
    const fail = geminiFailure(err);
    if (fail) return fail;
    throw err;
  }
  if (!result.ok) return { status: "error", message: `Não deu para refazer: ${result.reason}` };
  const a = result.article;
  if (dry) return { status: "ok", message: `Teste: post #${postId} refeito (${a.words} palavras), nada foi gravado.`, post: summary(a, post.slug) };
  const local = await localizeImages(a, post.slug);
  await db().query(
    `UPDATE posts SET title = ?, excerpt = ?, meta_description = ?, focus_keyword = ?, tags = ?, platforms = ?, read_minutes = ?,
       image_url = ?, image_alt = ?, image_credit = ?, body = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
    [
      a.title,
      a.excerpt,
      a.metaDescription,
      a.focusKeyword,
      JSON.stringify(a.tags),
      JSON.stringify(a.platforms),
      a.readMinutes,
      local.cover.src,
      a.coverAlt,
      local.coverCredit,
      JSON.stringify(local.body),
      postId,
    ],
  );
  return {
    status: "ok",
    message: `Refeito: /${post.section}/${post.slug} (${a.words} palavras, ${a.bodyImages.length + 1} imagens${a.video ? ", vídeo" : ""})`,
    stats: { postId, words: a.words, model: a.model, attempts: a.attempts, fixes: a.fixes },
  };
}

async function markItems(ids: number[], status: "used" | "skipped" | "failed", reason: string | null, postId?: number) {
  if (!ids.length) return;
  await db().query(`UPDATE feed_items SET status = ?, reason = ?, post_id = ? WHERE id IN (${ids.map(() => "?").join(",")})`, [
    status,
    reason?.slice(0, 500) ?? null,
    postId ?? null,
    ...ids,
  ]);
}
