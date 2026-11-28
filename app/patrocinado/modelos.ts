// Modelos de resposta para os e-mails que chegam pedindo publicação ou divulgação (painel → /admin/patrocinado).
// O dono copia, troca o [nome] e responde. Para quem vai seguir para o pagamento, o melhor é "+ Novo pedido", que já manda
// o link pessoal por e-mail. Os valores vêm da tabela de preços do painel.
import { PRAZO_LINK_DIAS, RESPOSTA_DIAS_UTEIS, ROTA_TERMOS, SITE_NOME } from "./config";
import { formatarReais } from "./precos";

export interface Modelo {
  id: string;
  titulo: string;
  quando: string;
  assunto: string;
  texto: string;
}

export function modelosDeResposta(siteUrl: string, aPartirDe: number): Modelo[] {
  const termos = `${siteUrl}${ROTA_TERMOS}`;
  const assinatura = `Abraço,\nEquipe ${SITE_NOME}\n${siteUrl.replace("https://", "")}`;
  return [
    {
      id: "publicar",
      titulo: "Quer publicar uma matéria ou divulgar algo",
      quando: "Empresa, estúdio, loja, criador ou agência pedindo para publicar um texto, release ou divulgação.",
      assunto: `Publicação no ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado pelo contato e pelo interesse no ${SITE_NOME}.

Publicamos conteúdo de parceiros no formato de matéria patrocinada: você envia o texto, as imagens e os links, a nossa redação revisa e, se aprovar, a matéria entra no ar com o selo "Publicidade". Os valores começam em ${formatarReais(aPartirDe)}, com 6 meses no ar incluídos, e você só paga depois da aprovação, por Pix ou cartão.

Vou te enviar em seguida, em outro e-mail, um link pessoal (válido por ${PRAZO_LINK_DIAS} dias) para você montar a matéria: lá estão os pacotes, as editorias, o tempo no ar e as perguntas frequentes. As regras completas estão aqui: ${termos}

${assinatura}`,
    },
    {
      id: "release",
      titulo: "Release / assessoria de imprensa pedindo publicação gratuita",
      quando: "Assessoria mandando release e perguntando se vamos publicar.",
      assunto: `Re: release para o ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado por lembrar do ${SITE_NOME}.

Os releases que recebemos passam pela nossa pauta: quando o assunto tem interesse para o nosso público, ele pode virar notícia, escrita pela redação, sem custo e sem garantia de publicação ou de data.

Se vocês precisarem de publicação garantida, no texto e na data que escolherem, temos a matéria patrocinada (a partir de ${formatarReais(aPartirDe)}, marcada como "Publicidade"). É só responder que mando o link para montar a matéria. Detalhes: ${termos}

${assinatura}`,
    },
    {
      id: "links",
      titulo: "Guest post, troca de links ou link building",
      quando: "Pedidos de \"artigo convidado\", link dofollow, troca de links ou SEO.",
      assunto: `Re: parceria de conteúdo com o ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado pelo contato.

Não fazemos troca de links nem vendemos links "dofollow": todo conteúdo pago no ${SITE_NOME} sai marcado como "Publicidade" e os links levam a marcação de patrocinados que o Google exige.

Se ainda fizer sentido para vocês, a matéria patrocinada começa em ${formatarReais(aPartirDe)} e fica 6 meses no ar. As regras estão aqui: ${termos}. É só responder que mando o link para montar a matéria.

${assinatura}`,
    },
    {
      id: "review",
      titulo: "Pedido de review, nota ou lugar em lista",
      quando: "Estúdio ou agência querendo review, nota, \"Top 5\" ou destaque editorial pago.",
      assunto: `Re: review no ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado pelo contato.

Reviews, notas e listas do ${SITE_NOME} são editoriais e não estão à venda, nem em parte: é isso que dá valor ao que publicamos. Se quiserem, podem nos enviar uma chave ou material de imprensa; a redação avalia e, se entrar na pauta, publica sem custo e sem garantia de data ou de opinião.

Para divulgar o jogo com garantia de publicação, oferecemos a matéria patrocinada (a partir de ${formatarReais(aPartirDe)}, marcada como "Publicidade"): ${termos}

${assinatura}`,
    },
    {
      id: "recusa",
      titulo: "Assunto que não aceitamos",
      quando: "Apostas, cassino, cripto com promessa de ganho, remédios, conteúdo adulto, outros sites de notícia, pirataria.",
      assunto: `Re: divulgação no ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado pelo interesse no ${SITE_NOME}.

Infelizmente não publicamos esse tipo de conteúdo, nem como publicidade: por política do site, não aceitamos apostas e cassino, criptomoedas ou investimentos com promessa de ganho, remédios e tratamentos, conteúdo adulto, divulgação de outros sites de notícia, pirataria ou produtos ilegais. A lista completa está aqui: ${termos}

${assinatura}`,
    },
    {
      id: "midia",
      titulo: "Banner, parceria ou pedido de mídia kit",
      quando: "Agência ou marca perguntando por anúncios, banners, patrocínio de seção ou números de audiência.",
      assunto: `Mídia kit do ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado pelo contato.

Hoje o formato aberto para contratação direta é a matéria patrocinada (a partir de ${formatarReais(aPartirDe)}, com selo "Publicidade", links patrocinados e ${RESPOSTA_DIAS_UTEIS} dias úteis para a revisão). Formatos, regras e números estão em ${siteUrl}/anuncie.

Para patrocínio de seção ou parcerias maiores, me conte o produto, o período e o objetivo que eu monto uma proposta.

${assinatura}`,
    },
  ];
}
