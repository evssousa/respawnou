// Prévia estática das telas novas do YouTube (/admin/videos/youtube...) com dados de mentira (sem banco): gera HTML por cenário.
// Uso: npx tsx --tsconfig tsconfig.json scripts/video/previa-youtube.tsx <pasta-de-saída>  (depois de npm run build: usa o CSS do build)
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { AdminShell } from "../../app/components/admin-ui";
import Inicio from "../../app/routes/admin/videos-youtube";
import Novo from "../../app/routes/admin/videos-youtube-novo";
import Video from "../../app/routes/admin/videos-youtube-video";
import { MARCA } from "../../app/marca";
import type { Longo } from "../../app/video/longo/fila-longo.server";
import { problemasDoRoteiro, situacaoDoLongo } from "../../app/video/longo/painel-longo";
import type { RoteiroLongo } from "../../app/video/longo/roteiro-longo";

const saida = process.argv[2] ?? ".";
mkdirSync(saida, { recursive: true });
const css = readdirSync("build/client/assets").filter((f) => /^root-.*\.css$/.test(f)).map((f) => join(process.cwd(), "build/client/assets", f).split(String.fromCharCode(92)).join("/"));
const cal = MARCA.video.longo.calendario;
const agora = { dia: "2026-12-05", hora: 15 };
const roteiro = JSON.parse(readFileSync("scripts/video/fixtures/resumo-exemplo.json", "utf8")) as RoteiroLongo;
roteiro.blocos[1].appid = undefined;
const lista = JSON.parse(readFileSync("scripts/video/fixtures/lista-exemplo.json", "utf8")) as RoteiroLongo;
const cor = (c: string, t: string) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="${c}"/><text x="40" y="680" fill="#fff" font-family="monospace" font-size="60">${t}</text></svg>`);
const capa = cor("#1c241a", "MINIATURA");
const artes = [cor("#3b2a5a", "HERO"), cor("#5a2a2a", "SHOT 1"), cor("#2a4a5a", "SHOT 2"), cor("#4a5a2a", "SHOT 3")];
const credito = { limite: 30000, usados: 6200 };

const longo = (o: Partial<Longo>): Longo => ({
  id: 3, tipo: "resumo", edicao: 3, periodo_ini: "2026-11-29", periodo_fim: "2026-12-04", status: "aguardando", progress: null, origin: "auto",
  itens: roteiro.blocos.map((b, k) => ({ postId: k + 1, titulo: b.titulo_curto, appid: b.appid ?? null, views: 800 - k * 100, jogo: b.jogo })),
  script: roteiro, partes: null, chars: null, duration_s: null, video: null, covers: [], captions: null, error: null, attempts: 0,
  created_at: "2026-12-05T06:00:00.000Z", approved_at: "2026-12-05T17:02:00.000Z", rendered_at: null, youtube_id: null, youtube_status: null, ...o,
});
const sit = (l: Longo) => situacaoDoLongo(l, agora, cal);
const card = (l: Longo, nome: string, dados: string, extra: object = {}) => ({ id: l.id, tipo: l.tipo, nome, sit: sit(l), dados, comTrailer: 2, total: 3, mostrarMedidor: l.status !== "pronto", duracao: "", youtubeId: null, publicado: false, velho: false, ...extra });
const pronto = longo({ id: 1, edicao: 1, status: "pronto", video: "/x.mp4", duration_s: 312, chars: 4980, covers: [capa, capa], rendered_at: "2026-12-05T12:00:00.000Z", captions: { titulos: roteiro.youtube.titulos, descricao: "As três notícias mais lidas da semana.\n\n0:00 Abertura\n0:15 #3 Lords of the Fallen 2 adiado\n1:06 #2 RDR2 bate recorde no PC\n1:52 #1 Silksong mostra o DLC grátis", tags: ["Hollow Knight: Silksong", "Red Dead Redemption 2", "notícias de games"], capitulos: [{ s: 0, titulo: "Abertura" }] as never } });
const cortes = [
  { id: 41, bloco: 2, publish_at: "2026-12-07 15:00:00", status: "pronto", progress: null, video: "/x.mp4", cover: capa, error: null, serie: "corte-l1-2" },
  { id: 42, bloco: 1, publish_at: "2026-12-08 15:00:00", status: "gerando", progress: "g:37:Montando as cenas", video: null, cover: null, error: null, serie: "corte-l1-1" },
  { id: 43, bloco: 0, publish_at: "2026-12-09 15:00:00", status: "aprovado", progress: null, video: null, cover: null, error: null, serie: "corte-l1-0" },
];
const rascunho = longo({});
const estragado = JSON.parse(JSON.stringify(roteiro)) as RoteiroLongo;
estragado.blocos[0].cenas[0].fala += ` ${"palavra ".repeat(70)}`;
estragado.gancho.fala = `${estragado.gancho.fala} Neste vídeo você vê o Silksong.`;
const noticias = [
  ["Silksong mostra o DLC grátis e a data", 812, "Hollow Knight: Silksong", 1030300], ["RDR2 bate recorde no PC", 640, "Red Dead Redemption 2", 1174180], ["Lords of the Fallen 2 é adiado para 2027", 433, "Lords of the Fallen", 4767480],
  ["Hades II ganha atualização gigante", 410, "Hades II", 1145350], ["Nova patch de Elden Ring", 388, "Elden Ring", 1245620], ["Balatro vende 5 milhões", 360, "Balatro", 2379780],
  ["Hollow Knight tem novo mod", 310, "Hollow Knight", 367520], ["Evento do Game Pass", 280, null, null], ["Rumor de console novo", 250, null, null],
].map(([titulo, views, jogo, appid], k) => ({ postId: k + 1, titulo, views, jogo, appid }));

const base = { semBanco: false as const };
const cenarios: Record<string, { rota: string; comp: unknown; dados: unknown }> = {
  "inicio-vazio": { rota: "inicio", comp: Inicio, dados: { ...base, paraVoce: [], feitos: [], agenda: { resumo: "sáb 05/12 3h", lista: "qua 09/12 3h", horaCortes: 12 }, msg: null, erro: null } },
  "inicio-cheio": {
    rota: "inicio", comp: Inicio,
    dados: { ...base, msg: "cancelado", erro: null, agenda: { resumo: "sáb 12/12 3h", lista: "qua 09/12 3h", horaCortes: 12 }, paraVoce: [card(rascunho, "Resumo #3 · 29/11 a 04/12", "7 itens · ≈ 5:20 · ~4.980 créditos de voz"), card(pronto, "Lista #2 · 7 jogos cooperativos para jogar em dupla", "5:12 · 2 de 3 vídeos curtos prontos"), card(longo({ id: 2, status: "gerando", progress: "g:46:Parte 5 de 9" }), "Resumo #2 · 22/11 a 28/11", "")], feitos: [{ ...card(longo({ id: 9, status: "pronto", youtube_status: "publicado", youtube_id: "dQw4w9WgXcQ" }), "Resumo #1 · 15/11 a 21/11", "", { publicado: true, duracao: "5:12", youtubeId: "dQw4w9WgXcQ" }) }] },
  },
  "novo-resumo": { rota: "novo", comp: Novo, dados: { ...base, tipo: "resumo", substitui: null, periodo: { ini: "2026-11-29", fim: "2026-12-04" }, erroBusca: null, jaExiste: { id: 2, nome: "Resumo #2 · 22/11 a 28/11" }, noticias } },
  "novo-lista": { rota: "novo", comp: Novo, dados: { ...base, tipo: "lista", substitui: null, artigos: [{ id: 9, title: "Os 7 melhores roguelikes de 2026", views: 1840, itens: 7, trailers: 6 }, { id: 8, title: "Jogos cooperativos para jogar em dupla", views: 920, itens: 6, trailers: 4 }], sugestaoId: 9, escolhido: 9, previa: { titulo: "Os 7 melhores roguelikes de 2026", formato: { ranking: true, ordem: "decrescente" }, itens: noticias.slice(0, 7).map((n) => ({ titulo: `${7 - n.postId + 1}. ${n.jogo ?? n.titulo}`, jogo: n.jogo ?? n.titulo, appid: n.appid })) } } },
  conferir: { rota: "video", comp: Video, dados: { ...base, l: rascunho, sit: sit(rascunho), artes, cortes: [], agendar: null, problemas: [], credito, msg: "criado", erro: null } },
  "conferir-problemas": { rota: "video", comp: Video, dados: { ...base, l: { ...rascunho, script: estragado }, sit: sit(rascunho), artes, cortes: [], agendar: null, problemas: problemasDoRoteiro(estragado), credito, msg: null, erro: null } },
  escrevendo: { rota: "video", comp: Video, dados: { ...base, l: longo({ progress: "roteiro", script: null }), sit: sit(longo({ progress: "roteiro", script: null })), artes: [], cortes: [], agendar: null, problemas: [], credito, msg: null, erro: null } },
  montando: { rota: "video", comp: Video, dados: { ...base, l: longo({ status: "gerando", progress: "g:46:Parte 5 de 9", partes: { feitas: [0, 1, 2, 3], total: 9 } }), sit: sit(longo({ status: "gerando", progress: "g:46:Parte 5 de 9" })), artes: [], cortes: [], agendar: null, problemas: [], credito, msg: null, erro: null } },
  "montagem-falhou": { rota: "video", comp: Video, dados: { ...base, l: longo({ status: "falhou", error: "ffmpeg saiu com 1: Cannot allocate memory", partes: { feitas: [0, 1], total: 9 } }), sit: sit(longo({ status: "falhou", error: "ffmpeg saiu com 1: Cannot allocate memory" })), artes: [], cortes: [], agendar: null, problemas: [], credito, msg: null, erro: null } },
  pronto: { rota: "video", comp: Video, dados: { ...base, l: pronto, sit: sit(pronto), artes, cortes, agendar: "dom 06/12 11h", problemas: [], credito, msg: null, erro: null } },
  publicado: { rota: "video", comp: Video, dados: { ...base, l: { ...pronto, youtube_status: "publicado", youtube_id: "dQw4w9WgXcQ" }, sit: sit({ ...pronto, youtube_status: "publicado" }), artes, cortes, agendar: "dom 06/12 11h", problemas: [], credito, msg: "publicado", erro: null } },
  "lista-conferir": { rota: "video", comp: Video, dados: { ...base, l: longo({ tipo: "lista", script: lista, origin: "manual" }), sit: sit(longo({ tipo: "lista", script: lista, origin: "manual" })), artes, cortes: [], agendar: null, problemas: problemasDoRoteiro(lista), credito, msg: null, erro: null } },
};
for (const [nome, { comp, dados }] of Object.entries(cenarios)) {
  const C = comp as (p: unknown) => React.ReactNode;
  const Stub = createRoutesStub([{ path: "/admin/videos/youtube", Component: () => <AdminShell email="dono@exemplo">{C({ loaderData: dados, params: { id: "3" }, matches: [] })}</AdminShell> }]);
  const html = renderToString(<Stub initialEntries={["/admin/videos/youtube"]} />);
  writeFileSync(join(saida, `${nome}.html`), `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css.map((c) => `<link rel="stylesheet" href="file:///${c}">`).join("")}<title>${nome}</title></head><body class="bg-ink text-body">${html}</body></html>`);
  console.log(join(saida, `${nome}.html`));
}
