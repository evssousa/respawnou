import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

// Editorias de posts: cada uma tem listagem (/noticias) e página de post (/noticias/:slug).
// Mantenha em sincronia com SECTIONS em app/lib/site.ts.
const SECTION_SLUGS = ["noticias", "artigos", "reviews", "guias", "promocoes", "vitrine"] as const;

export default [
  index("routes/home.tsx"),
  ...SECTION_SLUGS.flatMap((slug) => [
    route(slug, "routes/section.tsx", { id: `section-${slug}` }),
    route(`${slug}/:slug`, "routes/post.tsx", { id: `post-${slug}` }),
  ]),
  route("lancamentos", "routes/releases.tsx"),
  route("jogos/:slug", "routes/game.tsx"),
  // Arcade: jogos de passatempo próprios (catálogo em app/lib/arcade.ts).
  route("arcade", "routes/arcade.tsx"),
  route("arcade/:slug", "routes/arcade-game.tsx"),
  route("plataforma/:slug", "routes/platform.tsx"),
  route("busca", "routes/search.tsx"),
  route("sobre", "routes/about.tsx"),
  route("contato", "routes/contact.tsx"),
  route("privacidade", "routes/privacy.tsx"),
  route("termos", "routes/terms.tsx"),
  route("cookies", "routes/cookies.tsx"),
  route("politica-editorial", "routes/editorial.tsx"),
  route("redacao", "routes/team.tsx"),
  route("links", "routes/links.tsx"),
  route("autores/:slug", "routes/author.tsx"),
  route("como-avaliamos", "routes/review-policy.tsx"),
  route("anuncie", "routes/advertise.tsx"),
  // Pedido pelo próprio site: nome + e-mail → link pessoal por e-mail (docs/patrocinado-v2.md). Noindex, fora do sitemap.
  route("anuncie/pedir", "routes/patrocinado-inicio.tsx"),
  route("faq", "routes/faq.tsx"),
  route("acessibilidade", "routes/accessibility.tsx"),
  route("mapa-do-site", "routes/sitemap-page.tsx"),
  // Matérias patrocinadas (docs/patrocinado.md): termos (indexável) e link pessoal do cliente (noindex, fora do sitemap).
  // 301 para /anuncie (página única); fica para sempre: e-mails e matérias antigas usam este endereço.
  route("conteudo-patrocinado", "routes/sponsored-terms.tsx"),
  // Mídia kit (noindex, fora do sitemap; "Baixar PDF" = impressão do navegador).
  route("midia-kit", "routes/midia-kit.tsx"),
  route("pedido-patrocinado/:token", "routes/patrocinado-pedido.tsx"),
  route("pedido-patrocinado/:token/imagem/:file", "routes/patrocinado-imagem.ts"),

  // Recursos para buscadores e leitores de feed.
  route("sitemap.xml", "routes/sitemap.ts"),
  route("rss.xml", "routes/rss.ts"),
  route("robots.txt", "routes/robots.ts"),
  route("ads.txt", "routes/ads-txt.ts"),
  // Imagem de compartilhamento dos jogos do Arcade (fora de /arcade/ de propósito: sem anúncios ali).
  route("og/arcade/:file", "routes/og-arcade.ts"),
  // Recortes 4:3 e 1:1 da capa das matérias (Discover): /media-crop/4x3/2026/11/arquivo.webp
  route("media-crop/:ratio/*", "routes/media-crop.ts"),

  // Painel administrativo (só o dono; fora dos menus, noindex, Disallow no robots.txt).
  route("admin/login", "routes/admin/login.tsx"),
  route("admin/sair", "routes/admin/logout.ts"),
  route("admin", "routes/admin/layout.tsx", [
    // Menus agrupados (app/admin-menus): os layouts não têm endereço, só desenham as abas do grupo. Nenhum endereço mudou.
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-painel" }, [
      index("routes/admin/home.tsx"),
      route("visitas", "routes/admin/visitas.tsx"),
    ]),
    route("materias", "routes/admin/posts.tsx"),
    route("materias/nova", "routes/admin/post-new.tsx"),
    route("materias/:id", "routes/admin/post-edit.tsx"),
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-redes" }, [
      route("redes", "routes/admin/redes.tsx"),
      route("instagram", "routes/admin/instagram.tsx"),
      route("tiktok", "routes/admin/tiktok.tsx"),
      route("videos", "routes/admin/videos.tsx"),
      route("videos/agenda", "routes/admin/videos-agenda.tsx", { id: "admin-videos-agenda" }),
      route("videos/longos", "routes/admin/videos-longos.tsx", { id: "admin-videos-longos" }),
      route("videos/longos/:id", "routes/admin/videos-longos.tsx", { id: "admin-videos-longo" }),
      route("videos/youtube", "routes/admin/videos-youtube.tsx", { id: "admin-videos-youtube" }),
      route("videos/youtube/novo", "routes/admin/videos-youtube-novo.tsx", { id: "admin-videos-youtube-novo" }),
      route("videos/youtube/:id", "routes/admin/videos-youtube-video.tsx", { id: "admin-videos-youtube-video" }),
    ]),
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-anuncios" }, [
      route("patrocinado", "routes/admin/patrocinado.tsx"),
      route("patrocinado/:id", "routes/admin/patrocinado-pedido.tsx"),
      route("anuncios/agenda", "routes/admin/anuncios-agenda.tsx"),
      route("receita", "routes/admin/receita.tsx"),
      route("anuncios/precos", "routes/admin/anuncios-precos.tsx"),
      route("anuncios/ajustes", "routes/admin/anuncios-ajustes.tsx"),
      route("anuncios/adsense", "routes/admin/anuncios-adsense.tsx"),
    ]),
    layout("routes/admin/grupo.tsx", { id: "admin-grupo-config" }, [
      route("robo", "routes/admin/robot.tsx"),
      route("fila", "routes/admin/queue.tsx"),
      route("fontes", "routes/admin/feeds.tsx"),
      route("config", "routes/admin/settings.tsx"),
    ]),
    route("anuncios", "routes/admin/atalho.ts", { id: "admin-atalho-anuncios" }),
    route("configuracao", "routes/admin/atalho.ts", { id: "admin-atalho-config" }),
    // Rotas de recurso (sem tela), fora dos layouts de grupo.
    route("patrocinado/arquivo/:id/:file", "routes/admin/patrocinado-arquivo.ts"),
    route("upload", "routes/admin/upload.ts"),
    route("busca-materias", "routes/admin/busca-materias.ts"),
    route("instagram/previa/:id", "routes/admin/instagram-previa.ts"),
    route("tiktok/conectar", "routes/admin/tiktok-conectar.ts"),
    route("tiktok/callback", "routes/admin/tiktok-callback.ts"),
    route("videos/capa/:id/:img?/:v?", "routes/admin/videos-capa.ts"),
    route("videos/cartao/:id", "routes/admin/videos-cartao.ts"),
  ]),

  // Robô de postagem (Cron Job da Hostinger), protegido por CRON_TOKEN.
  route("api/cron/:job", "routes/cron.ts"),
  // Contador de visitas: o navegador avisa (POST) depois que cada página abre. /api/view é o endereço antigo (só responde 204).
  route("api/v", "routes/api.v.ts"),
  // Resumo das visitas para o Escritório Claude (protegido pelo CRON_TOKEN).
  route("api/escritorio/:what", "routes/api.escritorio.ts"),
  route("api/view", "routes/view.ts"),
  // Aviso de pagamento do Mercado Pago (matérias patrocinadas).
  route("api/patrocinado/mp", "routes/api.patrocinado-mp.ts"),

  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
