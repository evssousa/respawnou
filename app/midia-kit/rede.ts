// Os 4 sites da Rede Kest [COMUM: igual nos 4]. "patrocinado" vira true em cada um quando o módulo app/patrocinado
// for instalado nele (atualizar este arquivo nos 4 sites).
export const REDE_KEST = [
  { id: "respawnou", nome: "Respawnou", dominio: "respawnou.com.br", assunto: "Games: notícias, guias, promoções e Arcade", patrocinado: true },
  { id: "animeprofile", nome: "Animeprofile", dominio: "animeprofile.com.br", assunto: "Anime: notícias, temporadas e comunidade", patrocinado: false },
  { id: "vibecoin", nome: "Vibecoin", dominio: "vibecoin.com.br", assunto: "Cripto e finanças pessoais", patrocinado: false },
  { id: "criasite", nome: "CriaSite", dominio: "criasite.app", assunto: "Criação de sites: ferramentas e guias", patrocinado: false },
] as const;

/** Este site (ESPECÍFICO DO SITE). */
export const ESTE_SITE = "respawnou";
