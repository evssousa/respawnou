// NÚCLEO (copiar igual para outro site; números e dias em MARCA.video.quente)
// Notícia quente (docs/video-horizontal.md, VH13): o robô acha a notícia que bombou nas primeiras horas (ou o dono aperta
// "Notícia quente" na matéria), cria o vertical com o trailer da Steam, confere o roteiro com a validação rígida e aprova
// SOZINHO. O painel mostra "Saiu sem revisão" e "Tirar do ar". Falha aqui nunca derruba a coleta.
import { horaBR } from "~/social/core/agenda";
import { MARCA } from "~/marca";
import { lerEntrada } from "~/social/site.server";
import { exec, hasDatabase, query } from "../db";
import { aprovar, criarJob, descartar, falhar, obterJob } from "../fila.server";
import { domingoDe, instanteBR } from "./calendario";
import { podeSairQuente, validarQuente } from "./quente";

export const SERIE_QUENTE = "quente";
const sql = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

/** Quantas notícias quentes já saíram (foram criadas) nesta semana, de domingo a sábado. */
async function quentesDaSemana(dia: string): Promise<number> {
  const [r] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM video_jobs WHERE serie = ? AND status <> 'descartado' AND created_at >= ?", [SERIE_QUENTE, sql(instanteBR(domingoDe(dia), 0))]);
  return Number(r?.n ?? 0);
}

/** Robô (a cada coleta): cria no máximo 1 notícia quente por vez, dentro das regras. Devolve o que fez (para o log). */
export async function rodarNoticiaQuente(agora = new Date()): Promise<string> {
  const q = MARCA.video.quente;
  if (!hasDatabase()) return "sem banco";
  const br = horaBR(agora);
  if (!podeSairQuente(br, q, MARCA.video.longo.calendario)) return "fora do dia/horário";
  if ((await quentesDaSemana(br.dia)) >= q.maxSemana) return "limite da semana";
  type Linha = { id: number; title: string; v: number | null };
  const cands = await query<Linha>(
    `SELECT p.id, p.title,
            (SELECT SUM(vp.views) FROM visit_pages vp WHERE vp.day >= DATE(CONVERT_TZ(p.published_at, '+00:00', '-03:00')) AND vp.path = CONCAT('/', p.section, '/', p.slug)) AS v
       FROM posts p
      WHERE p.section = 'noticias' AND p.status = 'published' AND p.sponsor_order_id IS NULL
        AND p.published_at <= UTC_TIMESTAMP() AND p.published_at > UTC_TIMESTAMP() - INTERVAL ? HOUR
        AND NOT EXISTS (SELECT 1 FROM video_jobs j WHERE j.post_id = p.id AND j.longo_id IS NULL)
      HAVING v >= ? ORDER BY v DESC LIMIT 3`,
    [q.horas, q.visitas],
  ).catch(() => [] as Linha[]);
  const { appidDoPost } = await import("../fontes/steam.server");
  for (const c of cands) {
    if (!(await appidDoPost(c.id).catch(() => null))) continue; // sem jogo na Steam: sem trailer, não vale
    const r = await criarJob(c.id, "auto", SERIE_QUENTE);
    if ("erro" in r) continue;
    console.log(`[video] notícia quente: job ${r.id} (matéria ${c.id}, ${Number(c.v ?? 0)} visitas)`);
    return `job ${r.id}`;
  }
  return "nenhuma notícia quente agora";
}

/** Botão "Notícia quente" na matéria: o dono escolheu (vale fora dos dias do calendário, mas conta no limite da semana). */
export async function marcarNoticiaQuente(postId: number): Promise<{ id: number } | { erro: string }> {
  const q = MARCA.video.quente;
  if (!q.ligado) return { erro: "a notícia quente está desligada neste site" };
  if ((await quentesDaSemana(horaBR(new Date()).dia)) >= q.maxSemana) return { erro: `já saíram ${q.maxSemana} notícias quentes nesta semana (o limite)` };
  const { appidDoPost } = await import("../fontes/steam.server");
  if (!(await appidDoPost(postId).catch(() => null))) return { erro: "esta matéria não tem jogo ligado na Steam (a notícia quente precisa do trailer)" };
  return criarJob(postId, "manual", SERIE_QUENTE);
}

/**
 * Depois do 1º roteiro (e da tentativa de trailer): validação rígida e aprovação automática. Sem trailer ou com número que a
 * matéria não tem / rumor dito como confirmado, fica `falhou` com o motivo e o dono decide no painel.
 */
export async function aprovarQuente(id: number): Promise<void> {
  try {
    const j = await obterJob(id);
    if (!j?.script || j.status !== "aguardando") return;
    if (j.script.layout !== "dividido" || !j.images.some((x) => x.steam)) {
      await falhar(id, "Notícia quente: a Steam não deu o trailer; não saiu sozinha. Revise e aprove à mão se quiser.");
      return;
    }
    const e = await lerEntrada(j.post_id);
    if (!e) return;
    const texto = e.corpo.map((b) => ("text" in b ? String((b as { text: string }).text) : "")).join(" ");
    const fonte = `${e.titulo} ${e.excerpt} ${texto} ${JSON.stringify(j.facts ?? {})}`;
    const rumor = /rumor|vazamento|vazou/i.test(`${e.titulo} ${e.tags.join(" ")}`);
    const erros = validarQuente([j.script.gancho, ...j.script.cenas.map((c) => c.fala)], fonte, rumor);
    if (erros.length) {
      await falhar(id, `Notícia quente recusada na conferência (não saiu sozinha): ${erros.join("; ")}. Revise e aprove à mão se quiser.`);
      return;
    }
    const a = await aprovar(id);
    if (a.ok) console.log(`[video] notícia quente ${id}: aprovada sem revisão`);
  } catch (err) {
    console.warn(`[video] notícia quente ${id}: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
  }
}

/**
 * "Tirar do ar": exclui o vídeo e tira da fila do TikTok o que ainda não saiu. O que já foi publicado no TikTok ou no
 * Instagram precisa ser apagado no app (a API não apaga). Devolve a mensagem para o painel.
 */
export async function tirarQuenteDoAr(id: number): Promise<string> {
  const [pub] = await query<{ n: number }>(
    "SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status IN ('published','inbox','sending') AND CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.videoJobId')) AS UNSIGNED) = ?",
    [id],
  );
  await exec("DELETE FROM social_posts WHERE network = 'tiktok' AND status IN ('pending','preview','failed','skipped') AND CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.videoJobId')) AS UNSIGNED) = ?", [id]);
  const j = await obterJob(id);
  const ig = j?.ig_status === "publicado";
  if (!(await descartar(id))) return "Não deu para tirar agora (o vídeo está sendo montado). Tente de novo em alguns minutos.";
  const resto = [Number(pub?.n ?? 0) ? "no TikTok" : "", ig ? "no Instagram" : ""].filter(Boolean);
  return resto.length ? `Tirado da fila e excluído daqui. Ele já tinha saído ${resto.join(" e ")}: apague por lá, no app.` : "ok";
}
