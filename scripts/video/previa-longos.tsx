// Prévia estática do painel /admin/videos/longos com dados de mentira (sem banco): gera HTML para conferir o visual.
// Uso: npx tsx --tsconfig tsconfig.json scripts/video/previa-longos.tsx <pasta-de-saída>  (depois de npm run build: usa o CSS do build)
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { AdminShell } from "../../app/components/admin-ui";
import VideosLongos from "../../app/routes/admin/videos-longos";
import type { Longo } from "../../app/video/longo/fila-longo.server";
import type { RoteiroLongo } from "../../app/video/longo/roteiro-longo";

const saida = process.argv[2] ?? ".";
const css = readdirSync("build/client/assets").filter((f) => /^root-.*\.css$/.test(f)).map((f) => join(process.cwd(), "build/client/assets", f).split(String.fromCharCode(92)).join("/"));
const roteiro = JSON.parse(readFileSync("scripts/video/fixtures/resumo-exemplo.json", "utf8")) as RoteiroLongo;
roteiro.blocos[1].appid = undefined;
const capa = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="#1c241a"/><text x="60" y="380" fill="#c8ff2e" font-family="monospace" font-size="80">MINIATURA</text></svg>');
const longo = (o: Partial<Longo>): Longo => ({
  id: 3, tipo: "resumo", edicao: 3, periodo_ini: "2026-11-23", periodo_fim: "2026-11-29", status: "aguardando", progress: null, origin: "manual",
  itens: [
    { postId: 1, titulo: "Silksong ganha evento", appid: 1030300, views: 812 },
    { postId: 2, titulo: "RDR2 bate recorde", appid: null, views: 640 },
    { postId: 3, titulo: "Lords of the Fallen 2 adiado", appid: 4767480, views: 433 },
  ],
  script: roteiro, partes: null, chars: null, duration_s: null, video: null, covers: [], captions: null, error: null, attempts: 0,
  created_at: "2026-12-01T10:00:00Z", approved_at: null, rendered_at: null, youtube_id: null, youtube_status: null, ...o,
});
const credito = { limite: 30000, usados: 6200 };
const cor = (c: string, t: string) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="${c}"/><text x="40" y="680" fill="#fff" font-family="monospace" font-size="60">${t}</text></svg>`);
const artes = [cor("#3b2a5a", "HERO"), cor("#5a2a2a", "SHOT 1"), cor("#2a4a5a", "SHOT 2"), cor("#4a5a2a", "SHOT 3")];
const cenarios: Record<string, unknown> = {
  lista: { semBanco: false, modo: "lista", credito, calendario: { resumo: "2026-12-05", lista: "2026-12-09", horaResumo: 3, horaLista: 3 }, sugestao: { postId: 9, titulo: "Os 7 melhores roguelikes de 2026", views: 1840, itens: 7 }, msg: null, erro: null, artigos: [{ id: 9, title: "Os 7 melhores roguelikes de 2026" }], longos: [longo({ origin: "auto", error: "Passou do prazo" }), longo({ id: 2, edicao: 2, status: "gerando", progress: "g:46:Parte 5 de 9" }), longo({ id: 1, edicao: 1, tipo: "lista", status: "pronto", duration_s: 241, chars: 4980 })] },
  editor: { semBanco: false, modo: "editor", credito, artes, cortes: [], msg: "salvo", erro: null, l: longo({}), avisos: ["bloco 2 (RDR2 bate recorde no PC) com 58 palavras (precisa de 70 a 115)"] },
  montando: { semBanco: false, modo: "editor", credito, artes: [], cortes: [], msg: null, erro: null, l: longo({ status: "gerando", progress: "g:46:Parte 5 de 9", partes: { feitas: [0, 1, 2, 3], total: 9 } }), avisos: [] },
  pronto: { semBanco: false, modo: "editor", credito, artes, cortes: [{ id: 41, bloco: 2, publish_at: "2026-12-07 15:00:00", status: "pronto", progress: null, video: "/x.mp4", cover: capa, error: null, serie: "corte-l3-2" }, { id: 42, bloco: 1, publish_at: "2026-12-08 15:00:00", status: "gerando", progress: "g:37:Montando as cenas", video: null, cover: null, error: null, serie: "corte-l3-1" }, { id: 43, bloco: 0, publish_at: "2026-12-09 15:00:00", status: "aprovado", progress: null, video: null, cover: null, error: null, serie: "corte-l3-0" }], msg: null, erro: null, l: longo({ status: "pronto", video: "/x.mp4", duration_s: 171, chars: 1641, covers: [capa, capa], captions: { titulos: roteiro.youtube.titulos, descricao: "As três notícias mais lidas da semana.\n\n0:00 Abertura\n0:15 #3 Lords of the Fallen 2 adiado\n1:06 #2 RDR2 bate recorde no PC\n1:52 #1 Silksong mostra o DLC grátis", tags: ["Hollow Knight: Silksong", "Red Dead Redemption 2", "notícias de games", "resumo da semana"], capitulos: [] } }), avisos: [] },
};
for (const [nome, dados] of Object.entries(cenarios)) {
  const Stub = createRoutesStub([{ path: "/admin/videos/longos", Component: () => <AdminShell email="dono@exemplo"><VideosLongos {...({ loaderData: dados, params: {}, matches: [] } as unknown as Parameters<typeof VideosLongos>[0])} /></AdminShell> }]);
  const html = renderToString(<Stub initialEntries={["/admin/videos/longos"]} />);
  const doc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css.map((c) => `<link rel="stylesheet" href="file:///${c}">`).join("")}<title>${nome}</title></head><body class="bg-ink text-body">${html}</body></html>`;
  writeFileSync(join(saida, `${nome}.html`), doc);
  const moldura = `<!doctype html><html><body style="margin:0;background:#333"><iframe src="${nome}.html" style="width:375px;height:2400px;border:0;background:#060807"></iframe></body></html>`;
  writeFileSync(join(saida, `${nome}-375.html`), moldura);
  console.log(join(saida, `${nome}.html`));
}
