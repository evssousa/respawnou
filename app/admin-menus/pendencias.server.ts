// DO SITE: o que "precisa de você", por grupo do painel. Só COUNTs, cada um com proteção; teto de 1,5 s no total.
import { query } from "~/lib/db.server";
import { getSettings } from "~/lib/admin/data.server";
import { contagens, contarSiteAbertos } from "~/patrocinado/pedidos.server";
import type { Pendencia } from "./tipos";

const n = async (sql: string) => Number((await query<{ n: number }>(sql))[0]?.n ?? 0);
const pl = (k: number, um: string, varios: string) => `${k} ${k === 1 ? um : varios}`;

async function calcular(): Promise<Pendencia[]> {
  const [analise, doSite, videos, longos, inbox, igErro, roboOff, reprov, fontes] = await Promise.all([
    contagens().then((c) => c.em_analise ?? 0).catch(() => 0),
    contarSiteAbertos().catch(() => 0),
    n("SELECT COUNT(*) AS n FROM video_jobs WHERE status = 'aguardando'").catch(() => 0),
    n("SELECT COUNT(*) AS n FROM video_longos WHERE status = 'aguardando'").catch(() => 0),
    n("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status = 'inbox'").catch(() => 0),
    n("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'instagram' AND status = 'failed'").catch(() => 0),
    getSettings().then((s) => !s.robot_enabled).catch(() => false),
    n("SELECT COUNT(*) AS n FROM feed_items WHERE status = 'failed' AND created_at > NOW() - INTERVAL 24 HOUR").catch(() => 0),
    query<{ name: string; last_error: string }>("SELECT name, last_error FROM feeds WHERE active = 1 AND last_error IS NOT NULL LIMIT 3").catch(() => []),
  ]);
  const out: Pendencia[] = [];
  const add = (p: Pendencia) => {
    if (p.n > 0) out.push(p);
  };
  add({ grupo: "anuncios", aba: "patrocinado", n: analise, texto: pl(analise, "pedido em análise", "pedidos em análise"), to: "/admin/patrocinado?aba=analise", tom: "warn" });
  add({ grupo: "anuncios", aba: "patrocinado", n: doSite, texto: pl(doSite, "pedido novo pelo site", "pedidos novos pelo site"), to: "/admin/patrocinado?aba=cliente", tom: "acc" });
  add({ grupo: "redes", aba: "videos", n: videos, texto: pl(videos, "vídeo esperando aprovação", "vídeos esperando aprovação"), to: "/admin/videos", tom: "warn" });
  add({ grupo: "redes", aba: "videos", n: longos, texto: pl(longos, "vídeo do YouTube em rascunho", "vídeos do YouTube em rascunho"), to: "/admin/videos/youtube", tom: "warn" });
  add({ grupo: "redes", aba: "tiktok", n: inbox, texto: `${pl(inbox, "vídeo", "vídeos")} no app do TikTok esperando "Já postei"`, to: "/admin/tiktok", tom: "warn" });
  add({ grupo: "redes", aba: "instagram", n: igErro, texto: pl(igErro, "post com erro no Instagram", "posts com erro no Instagram"), to: "/admin/instagram", tom: "warn" });
  add({ grupo: "config", aba: "robo", n: roboOff ? 1 : 0, texto: "O robô está desligado", to: "/admin/config", tom: "warn" });
  add({ grupo: "config", aba: "fila", n: reprov, texto: pl(reprov, "pauta reprovada em 24 h", "pautas reprovadas em 24 h"), to: "/admin/fila?status=failed", tom: "acc" });
  for (const f of fontes) add({ grupo: "config", aba: "fontes", n: 1, texto: `Fonte ${f.name}: ${f.last_error}`.slice(0, 80), to: "/admin/fontes", tom: "warn" });
  return out;
}

export async function pendencias(): Promise<Pendencia[]> {
  return Promise.race([calcular(), new Promise<Pendencia[]>((r) => setTimeout(() => r([]), 1500))]).catch(() => []);
}
