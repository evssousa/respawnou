// DO SITE: títulos, passos e links da agenda de vídeos (pt-BR). Os passos citam os botões como aparecem nas telas.
import type { Tipo } from "./agenda";

export interface TextoAgenda {
  titulo: (n?: number) => string;
  passos: string[];
  botao?: string;
  link: (longoId?: number) => string;
}
const longo = (id?: number) => (id ? `/admin/videos/youtube/${id}` : "/admin/videos/youtube");
const corte = (de: string): TextoAgenda => ({
  titulo: (n) => `Corte ${n} ${de} (vertical)`,
  botao: "Ver vídeos",
  link: () => "/admin/videos",
  passos: [
    "No TikTok ele chega sozinho, como rascunho: abra o app, publique e clique em \"Já postei\" na aba TikTok.",
    "No Instagram não sai sozinho: se quiser como Reels, abra Vídeos e clique em \"Publicar no Instagram (Reels)\".",
  ],
});

export const TEXTOS: Record<Tipo, TextoAgenda> = {
  aprovar_resumo: {
    titulo: () => "Aprovar o Resumo da semana",
    botao: "Abrir o Resumo",
    link: longo,
    passos: ["Abra o Resumo e confira as notícias escolhidas e o roteiro.", "Corrija o que aparecer em \"Falta corrigir\".", "Clique em Aprovar até domingo 9h. Sem aprovação, ele não sai."],
  },
  subir_resumo: {
    titulo: () => "Subir o Resumo no YouTube",
    botao: "Abrir o passo Publicar",
    link: longo,
    passos: [
      "No passo Publicar, baixe o MP4 e as 2 miniaturas.",
      "Clique em \"Abrir o YouTube Studio\", envie o vídeo e cole o título, a descrição e as tags do painel.",
      "Publique e volte para clicar em \"Marcar como publicado\".",
    ],
  },
  aprovar_lista: {
    titulo: () => "Aprovar a Lista",
    botao: "Abrir a Lista",
    link: longo,
    passos: ["Abra a Lista e confira os itens e o roteiro.", "Corrija o que aparecer em \"Falta corrigir\".", "Aprove no mesmo dia, para ficar pronta até quinta 11h."],
  },
  subir_lista: {
    titulo: () => "Subir a Lista no YouTube",
    botao: "Abrir o passo Publicar",
    link: longo,
    passos: ["No passo Publicar, baixe o MP4 e as miniaturas.", "No YouTube Studio, envie e cole título, descrição e tags.", "Volte e clique em \"Marcar como publicado\"."],
  },
  corte_resumo: corte("do Resumo"),
  corte_lista: corte("da Lista"),
  quente: {
    titulo: () => "Notícia quente (se houver)",
    link: () => "/admin/videos",
    passos: ["É automática e sai sem revisão quando uma notícia bomba nas primeiras horas.", "Se sair algo errado, use \"Tirar do ar\" em Vídeos."],
  },
  tiktok_inbox: {
    titulo: (n) => `${n} ${n === 1 ? "vídeo esperando" : "vídeos esperando"} no app do TikTok`,
    botao: "Abrir TikTok",
    link: () => "/admin/tiktok",
    passos: ["Abra o app do TikTok e vá à caixa de entrada.", "Publique como público.", "Volte aqui e clique em \"Já postei\"."],
  },
};

export const NOMES_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
