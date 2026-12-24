// DO SITE: grupos e abas do painel. Os endereços das páginas não mudam; só agrupam.
import type { Grupo } from "./tipos";

export const MENUS: Grupo[] = [
  {
    id: "painel",
    rotulo: "Painel",
    rotuloCurto: "Painel",
    to: "/admin",
    abas: [],
    prefixos: ["/admin"],
    exato: true,
  },
  { id: "materias", rotulo: "Matérias", rotuloCurto: "Matérias", to: "/admin/materias", abas: [], prefixos: ["/admin/materias"] },
  {
    id: "redes",
    rotulo: "Redes Sociais",
    rotuloCurto: "Redes",
    to: "/admin/redes",
    abas: [
      { id: "geral", rotulo: "Visão geral", to: "/admin/redes", prefixos: ["/admin/redes"] },
      { id: "instagram", rotulo: "Instagram", to: "/admin/instagram", prefixos: ["/admin/instagram"] },
      { id: "tiktok", rotulo: "TikTok", to: "/admin/tiktok", prefixos: ["/admin/tiktok"] },
      { id: "agenda", rotulo: "Agenda", to: "/admin/videos/agenda", prefixos: ["/admin/videos/agenda"] },
      { id: "videos", rotulo: "Vídeos", to: "/admin/videos", prefixos: ["/admin/videos"] },
    ],
  },
  {
    id: "anuncios",
    rotulo: "Anúncios",
    rotuloCurto: "Anúncios",
    to: "/admin/patrocinado",
    abas: [
      { id: "pedidos", rotulo: "Pedidos", to: "/admin/patrocinado", prefixos: ["/admin/patrocinado"] },
      { id: "agenda", rotulo: "Agenda", to: "/admin/anuncios/agenda", prefixos: ["/admin/anuncios/agenda"] },
      { id: "receita", rotulo: "Receita", to: "/admin/receita", prefixos: ["/admin/receita"] },
      { id: "precos", rotulo: "Preços e textos", to: "/admin/anuncios/precos", prefixos: ["/admin/anuncios/precos"] },
      { id: "ajustes", rotulo: "Ajustes", to: "/admin/anuncios/ajustes", prefixos: ["/admin/anuncios/ajustes"] },
      { id: "adsense", rotulo: "AdSense", to: "/admin/anuncios/adsense", prefixos: ["/admin/anuncios/adsense"] },
    ],
  },
  {
    id: "config",
    rotulo: "Configuração",
    rotuloCurto: "Config",
    to: "/admin/robo",
    abas: [
      { id: "robo", rotulo: "Robô", to: "/admin/robo", prefixos: ["/admin/robo"] },
      { id: "fila", rotulo: "Fila de pautas", to: "/admin/fila", prefixos: ["/admin/fila"] },
      { id: "fontes", rotulo: "Fontes", to: "/admin/fontes", prefixos: ["/admin/fontes"] },
      { id: "geral", rotulo: "Ajustes", to: "/admin/config", prefixos: ["/admin/config"] },
    ],
  },
];
