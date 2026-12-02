// Mídia kit: textos do site [SITE]. Nenhuma frase pode prometer audiência: números só nos tiles (validarTextos).
export const ROTA_KIT = "/midia-kit";
/** Parcerias (semana de lançamento, módulo da home) desligadas até o dono definir o formato (2026-11-28; ver patrocinado-v2). */
export const PARCERIAS_ATIVAS = false;
export const ASSUNTO = "Publicidade";
export const ARQUIVO = "Respawnou - Midia kit";

export const KIT = {
  titulo: { antes: "Fale com quem", destaque: "joga", depois: "em português" },
  lead: "O Respawnou é um portal de games brasileiro: notícias todo dia, guias, promoções, lançamentos e um Arcade de jogos próprios. Publicidade aqui é sempre marcada e nunca muda a cobertura.",
  publico: {
    intro: "Quem lê o Respawnou joga no PC, no console ou no celular e quer saber, em português e sem enrolação, o que saiu, o que vale a pena e o que está de graça.",
    procura: [
      "o que foi anunciado e o que muda para quem joga no Brasil",
      "se o PC roda o jogo e quanto custa em reais",
      "jogos grátis e promoções com prazo",
      "o que a crítica achou antes de comprar",
    ],
    nota: "Perfil descrito pelo que o site publica e pela contagem de visitas. Não é uma pesquisa com leitores.",
  },
  notaNumeros:
    "Visitas contadas pelo próprio site, sem cookies, sem robôs e sem as visitas da equipe. Seguidores e páginas no Google são informados pela equipe na data indicada.",
  parcerias: [
    {
      titulo: "Semana de lançamento",
      texto: "Divulgação na semana de estreia de um jogo: matéria patrocinada, trailer na matéria e destaque combinado. Tudo marcado como publicidade.",
    },
    {
      titulo: "Módulo da home",
      texto: "Patrocínio de um módulo da página inicial, como o calendário de lançamentos ou o de promoções, com o nome da marca e a marca \"Publicidade\".",
    },
  ],
  bannerNota:
    "Quando estão ligados, os banners do site são do Google AdSense: o Google escolhe e vende esses anúncios. Não vendemos espaço de banner direto nem mudamos onde eles aparecem.",
  sempre: [
    "selo \"Publicidade\" no topo, nos cards e no fim do texto, com o nome de quem pagou",
    "links pagos com rel=\"sponsored\", como o Google pede",
    "revisão da redação antes de publicar",
    "sai do site e do Google quando o prazo vence",
  ],
  nunca: [
    "nota, review ou consenso da crítica",
    "lugar em listas ou \"Top 5\"",
    "entrar nas \"mais lidas\", no RSS ou nas redes sociais do site",
    "apostas, cripto com promessa de ganho, remédios, conteúdo adulto, pirataria ou golpe",
  ],
  passos: [
    "Você pede o link em respawnou.com.br/anuncie/pedir",
    "No link pessoal você envia o texto e as imagens e escolhe o pacote e os extras",
    "Aprovado, você paga por Pix ou cartão e a matéria entra no ar",
  ],
  corpoEmail: [
    "Olá, equipe Respawnou.",
    "",
    "Marca ou produto:",
    "Site:",
    "Formato (matéria pequena ou matéria maior):",
    "Assunto da matéria:",
    "Quando gostaria de publicar:",
  ],
  rodape: "Mídia kit do Respawnou gerado em {data}. Preços desta data; o valor é confirmado na resposta do e-mail. A versão atual fica em respawnou.com.br/midia-kit.",
  descricoesExtras: {
    lancamentos: "Calendário dos jogos que chegam, com plataformas e datas.",
    arcade: "Jogos de passatempo próprios, grátis, no navegador.",
  },
};
