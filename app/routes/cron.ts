// Rotas do robô, chamadas pelas tarefas agendadas do Coolify (antes, Cron Jobs da Hostinger):
//   GET /api/cron/coletar?token=...   lê os feeds e enche a fila de pautas
//   GET /api/cron/publicar?token=...  publica 1 matéria (respeita horário, limite e intervalo)
//   GET /api/cron/status?token=...    últimas execuções (com o rascunho dos testes dry=1)
//   GET /api/cron/fontes?token=...    pautas por fonte e situação nos últimos 7 dias (diagnóstico)
//   GET /api/cron/diag?token=...      testa os modelos do Gemini (resultado em /status)
//   GET /api/cron/ofertas?token=...   atualiza os jogos grátis (a coleta já faz isso a cada 3 h)
//   GET /api/cron/jogos?token=...     atualiza jogos e lançamentos do IGDB (a coleta já faz a cada 6 h)
// Parâmetros extras de publicar: dry=1 (gera sem gravar), force=1 (ignora horário/limite),
// refazer=<id do post> (reescreve um post do robô com as regras atuais, mesmo endereço),
// consenso=<nome do jogo> (só com dry=1: testa o consenso da crítica daquele jogo),
// compilacao=ofertas|resumo|gratis-mes|lancamentos (gera só essa compilação fora do dia dela; sem dry=1
// publica, respeitando horário/limite salvo com force=1 — o botão do painel usa force),
// guia=1 (só com dry=1: testa o guia de requisitos de PC, ignorando o limite diário).
//
// A CDN da Hostinger corta requisições com mais de ~1 min (devolve 307), e o Gemini pode levar
// mais que isso. Por isso coletar/publicar respondem 202 na hora e rodam em segundo plano;
// o resultado fica em cron_runs (veja /status). wait=1 espera o fim (uso local).
// Sem CRON_TOKEN configurado ou com token errado, responde 404 (a rota "não existe").
import { timingSafeEqual } from "node:crypto";
import type { Route } from "./+types/cron";
import { hasDatabase } from "~/lib/db.server";
import { tick as tickSocial } from "~/social/server/fila.server";
import { tickTikTok } from "~/social/server/tiktok-fila.server";
import { varrer as varrerPatrocinado } from "~/patrocinado/publicar.server";
import { collect, collectGames, collectOffers, diag, feedStats, publish, recentRuns, type JobResult } from "~/lib/robot/robot.server";

function authorized(request: Request) {
  const expected = process.env.CRON_TOKEN;
  if (!expected || expected.length < 24) return false;
  const url = new URL(request.url);
  const given = request.headers.get("x-cron-token") ?? url.searchParams.get("token") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const notFound = () => new Response("Not Found", { status: 404 });
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export async function loader({ request, params }: Route.LoaderArgs) {
  if (!authorized(request) || !hasDatabase()) return notFound();
  const url = new URL(request.url);
  const flag = (k: string) => url.searchParams.get(k) === "1";

  if (params.job === "status") return Response.json(await recentRuns(Number(url.searchParams.get("n")) || 10), { headers });
  if (params.job === "fontes") return Response.json(await feedStats(), { headers });
  // Fila do Instagram (app/social): decide e envia o próximo post agora.
  if (params.job === "social") return Response.json(await tickSocial(), { headers });
  // Fila do TikTok (docs/tiktok.md): decide e envia o próximo vídeo agora.
  if (params.job === "tiktok") return Response.json(await tickTikTok(), { headers });

  let job: () => Promise<JobResult>;
  if (params.job === "coletar") job = collect;
  else if (params.job === "diag") job = diag;
  else if (params.job === "ofertas") job = collectOffers;
  else if (params.job === "jogos") job = collectGames;
  else if (params.job === "publicar")
    job = () =>
      publish({
        dry: flag("dry"),
        force: flag("force"),
        redoPostId: Number(url.searchParams.get("refazer")) || undefined,
        consensusGame: url.searchParams.get("consenso") ?? undefined,
        compilation: (["ofertas", "resumo", "gratis-mes", "lancamentos"] as const).find((k) => k === url.searchParams.get("compilacao")),
        guide: flag("guia"),
      });
  else return notFound();

  // Uma linha por chamada do agendador nos logs do aplicativo (hPanel / API da Hostinger). Em 13/11 o
  // "publicar" deixou de rodar por 5 h sem rastro: assim dá para separar "o cron não chamou" de
  // "chamou e o site não respondeu". Só aqui, depois do token; não loga o token nem a URL.
  // Matérias patrocinadas (docs/patrocinado.md, PT10): prazos, pagamentos perdidos, agendadas e vencidas.
  if (params.job === "coletar") varrerPatrocinado().catch((e) => console.error("[patrocinado]", e));
  if (params.job === "coletar" || params.job === "publicar") console.log(`[cron] ${params.job} recebido (${flag("wait") ? "síncrono" : "202"})`);

  if (!flag("wait")) {
    // runJob já captura e registra os erros; o catch é só uma rede de segurança.
    job().catch((err) => console.error(`[robô] ${params.job}:`, err));
    return Response.json({ status: "started", message: "Rodando em segundo plano; veja /api/cron/status." }, { status: 202, headers });
  }
  const result = await job();
  return Response.json(result, { status: result.status === "error" ? 500 : 200, headers });
}
