// Fila do TikTok (docs/tiktok.md, TT9): só vídeos prontos de /admin/videos, linhas em social_posts com network='tiktok', kind='reel'.
// As decisões (status, erros, validade) são puras em core/tiktok.ts; aqui só se aplica no banco e se chama a API.
// Anti-duplicado (lição de 2026-11-26): publish_id gravado ANTES do upload e conferido antes de qualquer nova tentativa.
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { mediaDir } from "../../../server-paths.mjs";
import { perguntaDoFechamento, type Roteiro } from "../../video/roteiro";
import { TIKTOK } from "../config";
import { horaBR, podeEnviar } from "../core/agenda";
import { classificarTikTok, decidirErro, decidirStatus, legendaTikTok, linkDoPost, linkTikTokValido, MAX_LEGENDA, podeMandarRascunho, validadeDaLinha } from "../core/tiktok";
import { hashtagsMinusculas } from "../core/texto";
import { db, exec, hasDatabase, query } from "../db";
import { escolherModelo, lerEntrada } from "../site.server";
import type { Modelo } from "../tipos";
import { creatorInfo, enviarArquivo, ErroTikTok, iniciarVideo, statusPublicacao, type PostInfo } from "./tiktok.server";
import { getContaTikTok, marcarTikTokInvalido, pausarTikTok, tokenTikTok, type ContaTikTok } from "./tiktok-conta.server";

export type StatusLinhaTikTok = "pending" | "preview" | "sending" | "inbox" | "published" | "failed" | "skipped" | "expired";

export interface LinhaTikTok {
  id: number;
  post_id: number;
  model: Modelo;
  status: StatusLinhaTikTok;
  origin: "auto" | "manual";
  priority: number;
  payload: unknown;
  caption: string | null;
  container_id: string | null;
  media_id: string | null;
  permalink: string | null;
  error: string | null;
  attempts: number;
  next_try_at: string | null;
  expires_at: string | null;
  locked_at: string | null;
  created_at: string;
  published_at: string | null;
  title?: string;
  cover?: string | null;
  duration_s?: number | null;
}

const MODELOS: Modelo[] = ["N", "C-artigo", "C-review", "C-guia", "P1", "P2", "S"];
const COLUNAS = "s.id, s.post_id, s.model, s.status, s.origin, s.priority, s.payload, s.caption, s.container_id, s.media_id, s.permalink, s.error, s.attempts, s.next_try_at, s.expires_at, s.locked_at, s.created_at, s.published_at";
/** Espera entre consultas de status logo depois do upload (o teste local encurta). 18 × 10 s = 3 min. */
const esperaMs = () => Number(process.env.TIKTOK_ESPERA_MS ?? 10_000);
const ESPERA_VEZES = 18;
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sqlData = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");
const utc = (s: string | null | undefined) => (s ? new Date(`${String(s).replace(" ", "T")}Z`) : null);
const lerJson = <T,>(v: unknown, fb: T): T => {
  if (v == null) return fb;
  if (typeof v !== "string") return v as T;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fb;
  }
};
const msgDe = (e: unknown) => String((e as Error)?.message ?? e).slice(0, 400);

async function carregar(id: number): Promise<LinhaTikTok | null> {
  const [l] = await query<LinhaTikTok>(`SELECT ${COLUNAS} FROM social_posts s WHERE s.id = ? AND s.network = 'tiktok'`, [id]);
  return l ?? null;
}

/** Prioridade dos cortes de vídeo longo na fila: saem no dia marcado, na frente do que entrou depois. */
const PRIORIDADE_CORTE = 50;

// ─── Entrada na fila ───────────────────────────────────────────────────────────────────────────────────────────────

/** Vídeo ficou pronto: entra na fila do TikTok (se a conta estiver ligada ou em teste). Nunca derruba quem chamou. */
export async function enfileirarVideo(jobId: number, origem: "auto" | "manual" = "auto"): Promise<{ ok: boolean; motivo?: string }> {
  try {
    if (!hasDatabase()) return { ok: false, motivo: "sem banco" };
    const conta = await getContaTikTok();
    if (!conta.enabled && !conta.test_mode && origem === "auto") return { ok: false, motivo: "TikTok desligado" };
    const [job] = await query<{ id: number; post_id: number; status: string; video: string | null; script: unknown; model: string | null; longo_id: number | null; publish_at: string | null }>(
      "SELECT id, post_id, status, video, script, model, longo_id, DATE_FORMAT(publish_at, '%Y-%m-%d %H:%i:%s') AS publish_at FROM video_jobs WHERE id = ?",
      [jobId],
    );
    if (!job || job.status !== "pronto" || !job.video) return { ok: false, motivo: "vídeo não está pronto" };
    const e = await lerEntrada(job.post_id);
    if (!e) return { ok: false, motivo: "matéria não encontrada" };
    const modelo = (MODELOS.includes(job.model as Modelo) ? job.model : escolherModelo(e)) as Modelo;
    const roteiro = lerJson<Roteiro | null>(job.script, null);
    const caption = legendaTikTok(e, modelo, roteiro ? { gancho: roteiro.gancho, pergunta: perguntaDoFechamento(roteiro) } : undefined);
    const [pub] = await query<{ published_at: string | null }>("SELECT published_at FROM posts WHERE id = ?", [job.post_id]);
    const [oferta] = modelo === "P1" ? await query<{ ends_at: string }>("SELECT ends_at FROM free_games WHERE post_id = ? LIMIT 1", [job.post_id]) : [];
    // Corte de vídeo longo (VH12): sai na data do calendário (`publish_at`), mesmo com a notícia de dias atrás; vale 3 dias
    // a partir dessa data. O vertical normal segue a validade do modelo.
    const quando = job.longo_id ? utc(job.publish_at) : null;
    const expira = job.longo_id
      ? new Date(Math.max(Date.now(), quando?.getTime() ?? 0) + 3 * 86_400_000)
      : validadeDaLinha(modelo, new Date(), { publicadaEm: utc(pub?.published_at), ofertaAte: utc(oferta?.ends_at) });
    if (expira <= new Date() && origem === "auto") return { ok: false, motivo: "fora da validade" };
    const r = await exec(
      // Corte de vídeo longo (VH10): variante = id do vídeo, para conviver com o vertical normal e com os outros cortes da matéria.
      // `next_try_at` numa linha pendente = "não antes de" (o corte espera o dia dele); prioridade alta para sair no dia certo.
      `INSERT IGNORE INTO social_posts (post_id, network, kind, variante, model, status, origin, priority, payload, caption, expires_at, next_try_at)
       VALUES (?, 'tiktok', 'reel', ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
      [
        job.post_id,
        job.longo_id ? job.id : 0,
        modelo,
        origem,
        job.longo_id ? PRIORIDADE_CORTE : (TIKTOK.fila[modelo]?.prioridade ?? 10),
        JSON.stringify({ videoJobId: job.id }),
        caption,
        origem === "manual" ? null : sqlData(expira),
        quando && quando > new Date() ? sqlData(quando) : null,
      ],
    );
    if (r.affected) console.log(`[tiktok] na fila: matéria ${job.post_id} (vídeo ${job.id}, ${modelo}, ${origem})`);
    return r.affected ? { ok: true } : { ok: false, motivo: "já estava na fila" };
  } catch (err) {
    console.warn(`[tiktok] enfileirar vídeo ${jobId} falhou: ${msgDe(err).slice(0, 160)}`);
    return { ok: false, motivo: msgDe(err) };
  }
}

// ─── Aplicar decisões no banco ─────────────────────────────────────────────────────────────────────────────────────

async function marcarPublicado(l: LinhaTikTok, conta: ContaTikTok, postId: string | null, como: string) {
  const link = postId && conta.username ? linkDoPost(conta.username, postId) : null;
  await exec(
    "UPDATE social_posts SET status = 'published', media_id = COALESCE(?, media_id), permalink = COALESCE(?, permalink), published_at = COALESCE(published_at, UTC_TIMESTAMP()), locked_at = NULL, error = NULL WHERE id = ?",
    [postId, link, l.id],
  );
  console.log(`[tiktok] publicado: linha ${l.id} (matéria ${l.post_id}) ${como}${postId ? ` id=${postId}` : ""}`);
}

async function marcarInbox(l: LinhaTikTok) {
  // published_at marca a hora do envio: conta no limite do dia e no intervalo, como um post.
  await exec("UPDATE social_posts SET status = 'inbox', published_at = COALESCE(published_at, UTC_TIMESTAMP()), locked_at = NULL, error = NULL WHERE id = ?", [l.id]);
  console.log(`[tiktok] na caixa de entrada do app: linha ${l.id} (matéria ${l.post_id})`);
}

/**
 * A linha tem um publish_id de tentativa anterior: o que aconteceu com ele?
 * "resolvida" = virou published/inbox/continua processando (não manda de novo); "pode" = pode mandar; "incerto" = não deu para conferir.
 */
async function conferirAnterior(l: LinhaTikTok, conta: ContaTikTok, token: string): Promise<"resolvida" | "pode" | "incerto"> {
  if (!l.container_id) return "pode";
  try {
    const s = await statusPublicacao(token, l.container_id);
    const d = decidirStatus(s.status, s);
    console.log(`[tiktok] conferência linha ${l.id} (matéria ${l.post_id}) publish_id=${l.container_id}: ${s.status}`);
    if (d.estado === "published") await marcarPublicado(l, conta, d.postId, "(tentativa anterior)");
    else if (d.estado === "inbox") await marcarInbox(l);
    else if (d.estado === "processando") await exec("UPDATE social_posts SET status = 'sending', locked_at = UTC_TIMESTAMP() WHERE id = ?", [l.id]);
    else if (d.estado === "falhou") {
      await exec("UPDATE social_posts SET container_id = NULL WHERE id = ?", [l.id]);
      return "pode";
    } else return "incerto";
    return "resolvida";
  } catch {
    return "incerto";
  }
}

async function adiarIncerto(l: LinhaTikTok) {
  await exec("UPDATE social_posts SET status = 'failed', attempts = attempts + 1, error = ?, next_try_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE), locked_at = NULL WHERE id = ?", [
    l.attempts + 1 >= 3 ? "não consegui conferir se já foi publicada: veja no app do TikTok e use Postar agora se não estiver lá" : "não deu para conferir a tentativa anterior; confiro de novo em 30 min",
    l.id,
  ]);
}

/** Aplica a decisão de erro na linha e na conta. */
async function aplicarErro(l: LinhaTikTok, err: unknown) {
  const msg = msgDe(err);
  const c = err instanceof ErroTikTok ? classificarTikTok(err.codigo, err.http) : classificarTikTok(null, 0);
  const d = decidirErro(c, l.attempts);
  const nota = c.aviso ? `${c.aviso} (${msg.slice(0, 200)})` : msg;
  if (d.conta.acao === "renovar") {
    const novo = await tokenTikTok({ forcar: true });
    if (!novo) await marcarTikTokInvalido("O acesso ao TikTok venceu ou foi revogado: reconecte em /admin/tiktok.");
  } else if (d.conta.acao === "token") await marcarTikTokInvalido(c.aviso ?? "Reconecte o TikTok em /admin/tiktok.");
  else if (d.conta.acao === "pausar") await pausarTikTok(d.conta.pausa === "dia" ? "amanha" : Number(d.conta.pausa ?? 1440) / 60, c.aviso ?? msg);
  await exec(
    `UPDATE social_posts SET status = ?, attempts = ?, error = ?, next_try_at = ${d.linha.esperaMin === null ? "NULL" : "DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE)"}, locked_at = NULL WHERE id = ?`,
    d.linha.esperaMin === null ? [d.linha.status, d.linha.tentativas, nota.slice(0, 900), l.id] : [d.linha.status, d.linha.tentativas, nota.slice(0, 900), d.linha.esperaMin, l.id],
  );
  console.warn(`[tiktok] erro na linha ${l.id} (matéria ${l.post_id}): ${err instanceof ErroTikTok ? err.codigo : "?"} → ${c.acao}`);
}

// ─── Envio ─────────────────────────────────────────────────────────────────────────────────────────────────────────

type Envio = { modo: "rascunho" } | { modo: "direto"; postInfo: Omit<PostInfo, "title"> };

/** post_info do automático (fase B) a partir das opções salvas; null = falta a privacidade (não envia). */
function postInfoDasOpcoes(conta: ContaTikTok): Omit<PostInfo, "title"> | null {
  const o = conta.options;
  if (!o.privacidade) return null;
  return {
    privacy_level: o.auditado ? o.privacidade : "SELF_ONLY",
    disable_comment: !o.comentarios,
    disable_duet: !o.dueto,
    disable_stitch: !o.costura,
    video_cover_timestamp_ms: o.capaMs,
    brand_content_toggle: false,
    brand_organic_toggle: false,
    is_aigc: o.ia,
  };
}

/** Envia uma linha já travada em `sending`. Atualiza o estado conforme o resultado. */
async function enviarLinha(l: LinhaTikTok, conta: ContaTikTok, token: string, envio: Envio): Promise<string> {
  const antes = await conferirAnterior(l, conta, token);
  if (antes === "resolvida") return "já tinha sido enviado (conferido)";
  if (antes === "incerto") {
    await adiarIncerto(l);
    return "não deu para conferir a tentativa anterior; confiro em 30 min";
  }

  // O vídeo ainda existe?
  const jobId = lerJson<{ videoJobId?: number }>(l.payload, {}).videoJobId;
  const [job] = jobId ? await query<{ video: string | null; duration_s: number | null }>("SELECT video, duration_s FROM video_jobs WHERE id = ?", [jobId]) : [];
  // Preferência: a versão sem a música de fundo (o som em alta entra no app); vídeos antigos só têm o principal.
  const local = (src: string) => join(mediaDir(), src.slice("/media/".length));
  const candidatos = job?.video?.startsWith("/media/") ? [local(job.video.replace(/\.mp4$/, "-tiktok.mp4")), local(job.video)] : [];
  let caminho: string | null = null;
  let tamanho = 0;
  for (const c of candidatos) {
    tamanho = await stat(c).then((s) => s.size).catch(() => 0);
    if (tamanho) {
      caminho = c;
      break;
    }
  }
  if (caminho) console.log(`[tiktok] linha ${l.id}: enviando ${caminho.endsWith("-tiktok.mp4") ? "a versão sem música" : "o vídeo principal (sem versão sem música)"}`);
  if (!caminho || !tamanho) {
    await exec("UPDATE social_posts SET status = 'skipped', error = 'vídeo apagado ou não encontrado', locked_at = NULL WHERE id = ?", [l.id]);
    return "vídeo não encontrado";
  }

  let postInfo: PostInfo | undefined;
  if (envio.modo === "direto") {
    try {
      const ci = await creatorInfo(token);
      if (job?.duration_s && Number(job.duration_s) > ci.max_video_post_duration_sec) {
        await exec("UPDATE social_posts SET status = 'failed', attempts = 3, error = ?, locked_at = NULL WHERE id = ?", [`vídeo de ${job.duration_s} s passa do máximo da conta (${ci.max_video_post_duration_sec} s)`, l.id]);
        return "vídeo longo demais para a conta";
      }
      if (!ci.privacy_level_options.includes(envio.postInfo.privacy_level)) {
        await exec("UPDATE social_posts SET status = 'pending', error = ?, locked_at = NULL WHERE id = ?", [`a privacidade "${envio.postInfo.privacy_level}" não é permitida para esta conta agora; escolha outra no painel`, l.id]);
        return "privacidade não permitida";
      }
      postInfo = {
        ...envio.postInfo,
        title: hashtagsMinusculas(l.caption ?? "").slice(0, MAX_LEGENDA),
        // Chave travada pela conta = desligada (diretrizes do TikTok).
        disable_comment: envio.postInfo.disable_comment || ci.comment_disabled,
        disable_duet: envio.postInfo.disable_duet || ci.duet_disabled,
        disable_stitch: envio.postInfo.disable_stitch || ci.stitch_disabled,
      };
    } catch (err) {
      await aplicarErro(l, err);
      return `erro: ${msgDe(err).slice(0, 120)}`;
    }
  }

  let publishId: string | null = null;
  let uploadCompleto = false;
  try {
    const init = await iniciarVideo(token, { modo: envio.modo, tamanho, postInfo });
    publishId = init.publishId;
    await exec("UPDATE social_posts SET container_id = ?, locked_at = UTC_TIMESTAMP() WHERE id = ?", [publishId, l.id]);
    console.log(`[tiktok] linha ${l.id} (matéria ${l.post_id}): init ${envio.modo} publish_id=${publishId}`);
    await enviarArquivo(init.uploadUrl, caminho, tamanho);
    uploadCompleto = true;
    for (let i = 0; i < ESPERA_VEZES; i++) {
      await dormir(esperaMs());
      const s = await statusPublicacao(token, publishId);
      const d = decidirStatus(s.status, s);
      if (d.estado === "published") {
        await marcarPublicado(l, conta, d.postId, "");
        return "publicado";
      }
      if (d.estado === "inbox") {
        await marcarInbox(l);
        return "enviado para a caixa de entrada do app";
      }
      if (d.estado === "falhou") throw new ErroTikTok(`o TikTok recusou o vídeo: ${d.motivo ?? "sem motivo"}`, d.motivo ?? "invalid_params", 200);
    }
    // Ainda processando: continua `sending`; o próximo tick confere pelo publish_id.
    await exec("UPDATE social_posts SET locked_at = UTC_TIMESTAMP() WHERE id = ?", [l.id]);
    return "ainda processando no TikTok; confiro no próximo ciclo";
  } catch (err) {
    // Upload incompleto: com FILE_UPLOAD o TikTok só publica com todos os bytes, então não saiu; a próxima tentativa faz um init novo.
    if (publishId && !uploadCompleto) await exec("UPDATE social_posts SET container_id = NULL WHERE id = ?", [l.id]);
    // Erro depois do upload completo: confere na hora antes de marcar falha (pode ter saído mesmo assim).
    else if (publishId) {
      const atual = await carregar(l.id);
      const conf = atual ? await conferirAnterior(atual, conta, token) : "incerto";
      console.warn(`[tiktok] erro na linha ${l.id} depois do init (${msgDe(err).slice(0, 120)}); conferência: ${conf}`);
      if (conf === "resolvida") return "deu erro, mas saiu (conferido)";
      if (conf === "incerto") {
        await adiarIncerto(l);
        return "erro sem confirmação; confiro em 30 min";
      }
    }
    await aplicarErro((await carregar(l.id)) ?? l, err);
    return `erro: ${msgDe(err).slice(0, 120)}`;
  }
}

// ─── Ciclo automático ──────────────────────────────────────────────────────────────────────────────────────────────

/** Linhas presas em `sending` há mais de 20 min: confere pelo publish_id (nunca manda de novo sem conferir). */
async function recuperarPresasTikTok(conta: ContaTikTok, token: string | null) {
  const presas = await query<LinhaTikTok>(`SELECT ${COLUNAS} FROM social_posts s WHERE s.network = 'tiktok' AND s.status = 'sending' AND s.locked_at < UTC_TIMESTAMP() - INTERVAL 20 MINUTE`);
  for (const l of presas) {
    if (!l.container_id) {
      await exec("UPDATE social_posts SET status = 'pending', locked_at = NULL WHERE id = ?", [l.id]);
      continue;
    }
    if (!token) {
      await adiarIncerto(l);
      continue;
    }
    const r = await conferirAnterior(l, conta, token);
    if (r === "pode") await exec("UPDATE social_posts SET status = 'pending', locked_at = NULL WHERE id = ?", [l.id]);
    else if (r === "incerto") await adiarIncerto(l);
  }
}

/** Início do dia de Brasília em UTC. */
function inicioDoDia(): string {
  return sqlData(new Date(`${horaBR(new Date()).dia}T03:00:00Z`));
}

async function contadores() {
  const [hoje] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status IN ('published','inbox') AND published_at >= ?", [inicioDoDia()]);
  const [ult] = await query<{ t: string | null }>("SELECT MAX(published_at) AS t FROM social_posts WHERE network = 'tiktok' AND status IN ('published','inbox')");
  const [inbox] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status = 'inbox' AND published_at > UTC_TIMESTAMP() - INTERVAL 24 HOUR");
  return { hoje: Number(hoje?.n ?? 0), ultimo: utc(ult?.t), inbox24h: Number(inbox?.n ?? 0) };
}

/** Roda a cada coleta (30 min) e quando um vídeo fica pronto. Uma instância por vez. Envia no máximo 1 vídeo. */
export async function tickTikTok(): Promise<{ acao: string; postId?: number }> {
  if (!hasDatabase()) return { acao: "sem banco" };
  const conn = await db().getConnection();
  try {
    const [[lock]] = (await conn.query("SELECT GET_LOCK('tiktok_tick', 0) AS ok")) as unknown as [[{ ok: number }]];
    if (!lock?.ok) return { acao: "outra execução em andamento" };
    try {
      await exec("UPDATE social_posts SET status = 'expired' WHERE network = 'tiktok' AND status IN ('pending','failed') AND expires_at < UTC_TIMESTAMP()");
      let conta = await getContaTikTok();
      if (!conta.enabled && !conta.test_mode) return { acao: "desligado" };
      const token = conta.hasToken && conta.token_status === "ok" ? await tokenTikTok() : null;
      await recuperarPresasTikTok(conta, token);

      if (conta.test_mode) {
        const r = await exec("UPDATE social_posts SET status = 'preview' WHERE network = 'tiktok' AND status = 'pending' ORDER BY priority DESC, created_at DESC LIMIT 2");
        return { acao: `modo de teste: ${r.affected} prévia(s)` };
      }

      conta = await getContaTikTok(); // a renovação pode ter mudado o estado
      const c = await contadores();
      const lim = { limiteDia: conta.daily_limit, intervaloMin: conta.min_gap_minutes, inicioHora: conta.start_hour, fimHora: conta.end_hour };
      const decisao = podeEnviar(lim, { agora: new Date(), publicadosHoje: c.hoje, ultimoPublicado: c.ultimo, pausadoAte: utc(conta.paused_until), tokenOk: conta.token_status === "ok" && !!token });
      if (!decisao.pode) return { acao: decisao.motivo };
      const envio = envioDaConta(conta);
      if ("motivo" in envio) return { acao: envio.motivo };
      if (envio.modo === "rascunho" && !podeMandarRascunho(c.inbox24h)) return { acao: "rascunhos demais esperando no app" };

      const [l] = await query<LinhaTikTok>(
        `SELECT ${COLUNAS} FROM social_posts s WHERE s.network = 'tiktok' AND s.kind = 'reel' AND s.origin = 'auto'
           AND ((s.status = 'pending' AND (s.next_try_at IS NULL OR s.next_try_at <= UTC_TIMESTAMP())) OR (s.status = 'failed' AND s.attempts < 3 AND s.next_try_at <= UTC_TIMESTAMP()))
         ORDER BY s.priority DESC, s.created_at DESC LIMIT 1`,
      );
      if (!l) return { acao: "fila vazia" };
      const r = await exec("UPDATE social_posts SET status = 'sending', locked_at = UTC_TIMESTAMP() WHERE id = ? AND status IN ('pending','failed')", [l.id]);
      if (!r.affected) return { acao: "outra execução pegou" };
      return { acao: await enviarLinha(l, conta, token!, envio), postId: l.post_id };
    } finally {
      await conn.query("SELECT RELEASE_LOCK('tiktok_tick')");
    }
  } finally {
    conn.release();
  }
}

function envioDaConta(conta: ContaTikTok): Envio | { motivo: string } {
  if (conta.options.modo === "rascunho") return { modo: "rascunho" };
  const pi = postInfoDasOpcoes(conta);
  return pi ? { modo: "direto", postInfo: pi } : { motivo: "escolha a privacidade no painel para publicar direto" };
}

// ─── Ações do painel ───────────────────────────────────────────────────────────────────────────────────────────────

async function prepararManual(id: number): Promise<{ l: LinhaTikTok; conta: ContaTikTok; token: string } | { erro: string }> {
  const conta = await getContaTikTok();
  const token = conta.hasToken && conta.token_status === "ok" ? await tokenTikTok() : null;
  if (!token) return { erro: "TikTok não conectado (ou o acesso venceu): conecte em /admin/tiktok." };
  const pausa = utc(conta.paused_until);
  if (pausa && pausa > new Date()) return { erro: `Pausado até ${conta.paused_until} (UTC): ${conta.note ?? ""}`.trim() };
  const r = await exec("UPDATE social_posts SET status = 'sending', locked_at = UTC_TIMESTAMP(), origin = 'manual' WHERE id = ? AND network = 'tiktok' AND status IN ('pending','preview','failed','skipped')", [id]);
  if (!r.affected) return { erro: "Esta linha já foi enviada ou está sendo enviada." };
  const l = await carregar(id);
  return l ? { l, conta, token } : { erro: "linha não existe" };
}

/** "Enviar agora" no modo da conta (ignora janela, limite e intervalo; respeita pausa, token e o teto de rascunhos). */
export async function postarAgoraTikTok(id: number): Promise<string> {
  const conta = await getContaTikTok();
  const envio = envioDaConta(conta);
  if ("motivo" in envio) return envio.motivo;
  if (envio.modo === "rascunho" && !podeMandarRascunho((await contadores()).inbox24h)) return "Já há rascunhos demais esperando no app: publique ou apague alguns no celular.";
  const p = await prepararManual(id);
  if ("erro" in p) return p.erro;
  return enviarLinha(p.l, p.conta, p.token, envio);
}

export interface EscolhasDireto {
  privacidade: string;
  comentarios: boolean;
  dueto: boolean;
  costura: boolean;
  ia: boolean;
  /** Conteúdo comercial (diretrizes do TikTok): marca própria e/ou parceria paga. */
  marcaPropria?: boolean;
  parceriaPaga?: boolean;
}

/** Publicação direta com as escolhas feitas na hora (fase B). Valida contra o creator_info antes de enviar. */
export async function publicarDireto(id: number, e: EscolhasDireto): Promise<string> {
  if (!e.privacidade) return "Escolha quem pode ver.";
  const conta = await getContaTikTok();
  const token = conta.hasToken && conta.token_status === "ok" ? await tokenTikTok() : null;
  if (!token) return "TikTok não conectado.";
  const ci = await creatorInfo(token).catch((err) => err as Error);
  if (ci instanceof Error) return `Não deu para consultar a conta no TikTok: ${ci.message}`;
  if (!ci.privacy_level_options.includes(e.privacidade)) return "Essa privacidade não está disponível para a conta agora.";
  if (e.parceriaPaga && e.privacidade === "SELF_ONLY") return "Conteúdo de marca (parceria paga) não pode ser \"Só eu\".";
  const p = await prepararManual(id);
  if ("erro" in p) return p.erro;
  return enviarLinha(p.l, p.conta, p.token, {
    modo: "direto",
    postInfo: {
      privacy_level: e.privacidade,
      disable_comment: !e.comentarios,
      disable_duet: !e.dueto,
      disable_stitch: !e.costura,
      video_cover_timestamp_ms: conta.options.capaMs,
      brand_organic_toggle: !!e.marcaPropria,
      brand_content_toggle: !!e.parceriaPaga,
      is_aigc: e.ia,
    },
  });
}

export const pularTikTok = (id: number) => exec("UPDATE social_posts SET status = 'skipped', locked_at = NULL WHERE id = ? AND network = 'tiktok' AND status NOT IN ('published','sending','inbox')", [id]);

/** Rascunho publicado pelo dono no celular: inbox → published (com o link, se for do tiktok.com). */
export async function marcarPostadoNoApp(id: number, link?: string | null): Promise<string> {
  const valido = linkTikTokValido(link);
  if (link && !valido) return "O link precisa ser do tiktok.com (https).";
  const r = await exec("UPDATE social_posts SET status = 'published', permalink = COALESCE(?, permalink), published_at = UTC_TIMESTAMP(), error = NULL WHERE id = ? AND network = 'tiktok' AND status = 'inbox'", [valido, id]);
  return r.affected ? "Marcado como publicado." : "Só dá para marcar o que está na caixa de entrada do app.";
}

/** "Conferir agora": status do publish_id da linha (inbox que virou publicado, envio preso etc.). */
export async function conferirTikTok(id: number): Promise<string> {
  const l = await carregar(id);
  if (!l?.container_id) return "Esta linha ainda não foi enviada.";
  const conta = await getContaTikTok();
  const token = conta.hasToken ? await tokenTikTok() : null;
  if (!token) return "TikTok não conectado.";
  try {
    const s = await statusPublicacao(token, l.container_id);
    const d = decidirStatus(s.status, s);
    if (d.estado === "published") {
      await marcarPublicado(l, conta, d.postId, "(conferido no painel)");
      return "Publicado no TikTok.";
    }
    if (d.estado === "inbox") {
      if (l.status !== "inbox" && l.status !== "published") await marcarInbox(l);
      return "Está na caixa de entrada do app, esperando você publicar.";
    }
    if (d.estado === "processando") return "Ainda processando no TikTok.";
    if (d.estado === "falhou") return `O TikTok recusou: ${d.motivo ?? "sem motivo"}.`;
    return `Status desconhecido: ${s.status}`;
  } catch (err) {
    return `Não deu para conferir: ${msgDe(err).slice(0, 150)}`;
  }
}

/** Edita a legenda antes do envio (até 2.200 caracteres). */
export async function salvarLegendaTikTok(id: number, texto: string): Promise<string> {
  const t = texto.trim();
  if (!t) return "A legenda não pode ficar vazia.";
  if (t.length > MAX_LEGENDA) return `A legenda passa de ${MAX_LEGENDA} caracteres (${t.length}).`;
  const r = await exec("UPDATE social_posts SET caption = ? WHERE id = ? AND network = 'tiktok' AND status IN ('pending','preview','failed','skipped')", [t, id]);
  return r.affected ? "Legenda salva." : "Esta linha já foi enviada: a legenda não muda mais.";
}

/** Lista do painel: "fila" (ainda não publicadas, inclusive as que esperam no app) ou "enviados" (inbox e publicados). Traz título, capa e duração do vídeo. */
export async function listarTikTok(aba: "fila" | "enviados" = "fila", limite = 50): Promise<LinhaTikTok[]> {
  const filtro = aba === "enviados" ? "s.status IN ('inbox','published')" : "s.status IN ('inbox','pending','preview','sending','failed','skipped')";
  const ordem = aba === "enviados" ? "s.published_at DESC" : "s.priority DESC, s.created_at DESC";
  return query<LinhaTikTok>(
    `SELECT ${COLUNAS}, p.title, v.cover, v.duration_s FROM social_posts s
       JOIN posts p ON p.id = s.post_id
       LEFT JOIN video_jobs v ON v.id = CAST(JSON_UNQUOTE(JSON_EXTRACT(s.payload, '$.videoJobId')) AS UNSIGNED)
      WHERE s.network = 'tiktok' AND ${filtro} ORDER BY ${ordem} LIMIT ?`,
    [limite],
  );
}

/** Estado no TikTok de cada vídeo (para o /admin/videos): id do vídeo → linha da fila. */
export async function estadoDosVideos(jobIds: number[]): Promise<Record<number, { id: number; status: StatusLinhaTikTok; permalink: string | null }>> {
  if (!jobIds.length) return {};
  const linhas = await query<{ id: number; status: StatusLinhaTikTok; permalink: string | null; job: number }>(
    `SELECT id, status, permalink, CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.videoJobId')) AS UNSIGNED) AS job
       FROM social_posts WHERE network = 'tiktok' AND kind = 'reel' AND CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.videoJobId')) AS UNSIGNED) IN (${jobIds.map(() => "?").join(",")})`,
    jobIds,
  );
  return Object.fromEntries(linhas.map((l) => [Number(l.job), { id: l.id, status: l.status, permalink: l.permalink }]));
}

/** Números do topo do painel. */
export async function resumoTikTok(): Promise<{ hoje: number; naFila: number; inbox24h: number; ultimo: Date | null }> {
  const c = await contadores();
  const [f] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status IN ('pending','preview','failed')");
  return { hoje: c.hoje, naFila: Number(f?.n ?? 0), inbox24h: c.inbox24h, ultimo: c.ultimo };
}
