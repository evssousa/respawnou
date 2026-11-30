// Prévia estática do painel /admin/tiktok com dados de mentira (sem banco): gera HTML para conferir o visual no navegador.
// Uso: npx tsx --tsconfig tsconfig.json scripts/tiktok/previa-painel.tsx <pasta-de-saída>  (rode depois de npm run build: usa o CSS do build)
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { AdminShell } from "../../app/components/admin-ui";
import AdminTikTok from "../../app/routes/admin/tiktok";
import { OPCOES_PADRAO } from "../../app/social/server/tiktok-conta.server";

const saida = process.argv[2] ?? ".";
const css = readdirSync("build/client/assets").filter((f) => /^root-.*\.css$/.test(f)).map((f) => join(process.cwd(), "build/client/assets", f).split(String.fromCharCode(92)).join("/"));
const agora = Date.now();
const iso = (h: number) => new Date(agora + h * 3600_000).toISOString();
const capa = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="108" height="192"><rect width="108" height="192" fill="#1c241a"/><text x="10" y="100" fill="#c8ff2e" font-family="monospace" font-size="12">9:16</text></svg>');

const item = (id: number, status: string, extra: Record<string, unknown> = {}) => ({
  id, post_id: 90 + id, title: `GTA 6 ganha novo trailer com Lucia e Jason e detalhes de Vice City (${status})`, status, origin: "auto",
  caption: "O trailer que parou a internet\n\nA Rockstar mostrou cenas inéditas.\n\nVai jogar no lançamento?\n\nMatéria completa no link do perfil.\n\n#GTA6 #PS5 #games #gamesbr",
  error: null, container_id: null, permalink: null, expires_at: iso(30), published_at: null, cover: capa, video: null, duration_s: 42, ...extra,
});

const base = {
  semBanco: false as const,
  aba: "fila" as const,
  conta: {
    account_id: "open-123", username: "respawnou", avatar_url: null, token_status: "ok" as const, token_expires_at: iso(20), token_refreshed_at: iso(-1),
    refresh_expires_at: iso(312 * 24), scopes: "user.info.basic,video.upload,video.publish", enabled: true, test_mode: false, daily_limit: 2, min_gap_minutes: 240,
    start_hour: 11, end_hour: 22, paused_until: null, note: null, options: OPCOES_PADRAO, hasToken: true,
  },
  resumo: { hoje: 1, naFila: 3, inbox24h: 2, ultimo: iso(-2) },
  ci: { creator_avatar_url: undefined, creator_username: "respawnou", creator_nickname: "Respawnou", privacy_level_options: ["SELF_ONLY"], comment_disabled: false, duet_disabled: true, stitch_disabled: false, max_video_post_duration_sec: 600 },
  ciErro: null, diasRefresh: 312, credenciais: true, chave: true,
  fila: [item(1, "pending"), item(2, "failed", { error: "não deu para conferir se a tentativa anterior foi publicada; confiro de novo em 30 min", container_id: "v_pub_1" }), item(3, "inbox", { published_at: iso(-1), container_id: "v_pub_2" }), item(4, "sending", { container_id: "v_pub_3" })],
  enviados: [item(3, "inbox", { published_at: iso(-1) }), item(5, "published", { published_at: iso(-20), permalink: "https://www.tiktok.com/@respawnou/video/1" })],
  msg: null, erro: null,
};

const cenarios: Record<string, unknown> = {
  "conectado-rascunho": base,
  "direto": { ...base, conta: { ...base.conta, options: { ...OPCOES_PADRAO, modo: "direto" } } },
  "nao-conectado": { ...base, conta: { ...base.conta, hasToken: false, token_status: "none", username: null, scopes: null, enabled: false, test_mode: true }, ci: null, diasRefresh: null, credenciais: false, fila: [], enviados: [], resumo: { hoje: 0, naFila: 0, inbox24h: 0, ultimo: null } },
};

for (const [nome, dados] of Object.entries(cenarios)) {
  const Stub = createRoutesStub([{ path: "/admin/tiktok", Component: () => <AdminShell email="dono@exemplo"><AdminTikTok {...({ loaderData: dados, params: {}, matches: [] } as unknown as Parameters<typeof AdminTikTok>[0])} /></AdminShell> }]);
  const html = renderToString(<Stub initialEntries={["/admin/tiktok"]} />);
  const doc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css.map((c) => `<link rel="stylesheet" href="file:///${c}">`).join("")}<title>${nome}</title></head><body class="bg-ink text-body">${html}</body></html>`;
  writeFileSync(join(saida, `${nome}.html`), doc);
  console.log(join(saida, `${nome}.html`));
}
