// DO SITE: grupos e abas do painel. Os endereços das páginas não mudam; só agrupam.
import type { Grupo } from "./tipos";

export const MENUS: Grupo[] = [
  {
    id: "painel",
    rotulo: "Painel",
    rotuloCurto: "Painel",
    to: "/admin",
    abas: [
      { id: "resumo", rotulo: "Resumo", to: "/admin", prefixos: ["/admin"], exato: true },
      { id: "visitas", rotulo: "Visitas", to: "/admin/visitas", prefixos: ["/admin/visitas"] },
    ],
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
      { id: "videos", rotulo: "Vídeos", to: "/admin/videos", prefixos: ["/admin/videos"] },
    ],
  },
  {
    id: "anuncios",
    rotulo: "Anúncios",
    rotuloCurto: "Anúncios",
    to: "/admin/patrocinado",
    abas: [
      { id: "patrocinado", rotulo: "Patrocinado", to: "/admin/patrocinado", prefixos: ["/admin/patrocinado"] },
      { id: "receita", rotulo: "Receita", to: "/admin/receita", prefixos: ["/admin/receita"] },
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
      { id: "geral", rotulo: "Geral", to: "/admin/config", prefixos: ["/admin/config"] },
    ],
  },
];
