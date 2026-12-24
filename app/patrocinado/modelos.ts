// Modelos de resposta para os e-mails que chegam pedindo publicação ou divulgação (painel → /admin/anuncios/precos).
// O dono copia, troca o [nome] e responde. Para quem vai seguir para o pagamento, o melhor é "+ Novo pedido", que já manda
// o link pessoal por e-mail. Os valores vêm da tabela de preços do painel.
import { PRAZO_LINK_DIAS, RESPOSTA_DIAS_UTEIS, ROTA_INICIO, ROTA_TERMOS, SITE_NOME } from "./config";
import { aPartirDe as menorPreco, formatarReais, type TabelaPrecos } from "./precos";

export interface Modelo {
  id: string;
  titulo: string;
  quando: string;
  assunto: string;
  texto: string;
}

export function modelosDeResposta(siteUrl: string, precos: TabelaPrecos): Modelo[] {
  const aPartirDe = menorPreco(precos);
  const { pequena, maior, vitrine } = precos.pacotes;
  const pedir = `${siteUrl}${ROTA_INICIO}`;
  const termos = `${siteUrl}${ROTA_TERMOS}`;
  const assinatura = `Abraço,\nEquipe ${SITE_NOME}\n${siteUrl.replace("https://", "")}`;
  return [
    {
      id: "publicar",
      titulo: "Quer publicar uma matéria ou divulgar algo",
      quando: "Empresa, estúdio, loja, criador ou agência pedindo para publicar um texto, release ou divulgação.",
      assunto: `Sua matéria no ${SITE_NOME} a partir de ${formatarReais(aPartirDe)}`,
      texto: `Olá, [nome]! Obrigado pelo contato. Dá para publicar, sim, e estamos com preço de lançamento:

• Matéria pequena: ${formatarReais(pequena)}
• Vitrine do jogo (ficha, botão da loja e trailer): ${formatarReais(vitrine)}
• Matéria maior: ${formatarReais(maior)}

Todas ficam 6 meses no ar, com link para você e o selo "Publicidade". Você só paga depois que o texto for aprovado, por Pix ou cartão: se não aprovarmos, não custa nada.

Para começar, peça o seu link pessoal com nome e e-mail: ${pedir}. Ele vale ${PRAZO_LINK_DIAS} dias, e a revisão sai em até ${RESPOSTA_DIAS_UTEIS} dias úteis. As regras estão aqui: ${termos}

Ficou com alguma dúvida? É só responder este e-mail.

${assinatura}`,
    },
    {
      id: "jogo",
      titulo: "Desenvolvedor ou estúdio independente com um jogo",
      quando: "Quem fez um jogo e quer divulgar. Também serve para o primeiro contato partindo de você.",
      assunto: `Seu jogo na Vitrine do ${SITE_NOME}`,
      texto: `Olá, [nome]! Vi o [jogo] e quero contar sobre a Vitrine do ${SITE_NOME}, o nosso espaço para quem faz jogos apresentar o próprio trabalho.

Por ${formatarReais(vitrine)} (preço de lançamento), o jogo ganha uma página com ficha, botão para a loja, trailer, imagens e o seu texto, por 6 meses, com o selo "Publicidade".

Você escreve do seu jeito, a nossa redação revisa e você só paga se for aprovado, por Pix ou cartão.

Para montar a página, peça o seu link aqui: ${pedir}

${assinatura}`,
    },
    {
      id: "novopreco",
      titulo: "Voltar a quem achou caro",
      quando: "Quem já pediu informação, achou o valor alto e não seguiu.",
      assunto: `Baixamos o preço para publicar no ${SITE_NOME}`,
      texto: `Olá, [nome]! Conversamos há pouco sobre publicar no ${SITE_NOME}, e o seu retorno sobre o preço fez diferença: o site está começando e ajustamos os valores.

Agora, no preço de lançamento:

• Matéria pequena: ${formatarReais(pequena)}
• Vitrine do jogo: ${formatarReais(vitrine)}
• Matéria maior: ${formatarReais(maior)}

Continuam incluídos 6 meses no ar, e o pagamento só acontece depois da aprovação.

Se ainda quiser divulgar, o link sai na hora aqui: ${pedir}

${assinatura}`,
    },
    {
      id: "release",
      titulo: "Release / assessoria de imprensa pedindo publicação gratuita",
      quando: "Assessoria mandando release e perguntando se vamos publicar.",
      assunto: `Re: release para o ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado por lembrar do ${SITE_NOME}.

Os releases que recebemos passam pela nossa pauta: quando o assunto tem interesse para o nosso público, ele pode virar notícia, escrita pela redação, sem custo e sem garantia de publicação ou de data.

Se vocês precisarem de publicação garantida, no texto e na data que escolherem, temos a matéria patrocinada, em preço de lançamento: a partir de ${formatarReais(aPartirDe)}, com 6 meses no ar e o selo "Publicidade". Você só paga depois da aprovação. O link para montar a matéria sai aqui: ${pedir}. Detalhes: ${termos}

${assinatura}`,
    },
    {
      id: "links",
      titulo: "Guest post, troca de links ou link building",
      quando: "Pedidos de \"artigo convidado\", link dofollow, troca de links ou SEO.",
      assunto: `Re: parceria de conteúdo com o ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado pelo contato.

Não fazemos troca de links nem vendemos links "dofollow": todo conteúdo pago no ${SITE_NOME} sai marcado como "Publicidade" e os links levam a marcação de patrocinados que o Google exige.

Se ainda fizer sentido para vocês, a matéria patrocinada começa em ${formatarReais(aPartirDe)} (preço de lançamento) e fica 6 meses no ar. As regras estão aqui: ${termos}. O link para montar a matéria sai aqui: ${pedir}

${assinatura}`,
    },
    {
      id: "review",
      titulo: "Pedido de review, nota ou lugar em lista",
      quando: "Estúdio ou agência querendo review, nota, \"Top 5\" ou destaque editorial pago.",
      assunto: `Re: review no ${SITE_NOME}`,
      texto: `Olá, [nome]! Obrigado pelo contato.

Reviews, notas e listas do ${SITE_NOME} são editoriais e não estão à venda, nem em parte: é isso que dá valor ao que publicamos. Se quiserem, podem nos enviar uma chave ou material de imprensa; a redação avalia e, se entrar na pauta, publica sem custo e sem garantia de data ou de opinião.

Para divulgar o jogo com garantia de publicação, oferecemos a Vitrine do jogo, com ficha, botão da loja e trailer, por ${formatarReais(vitrine)} no preço de lançamento (marcada como "Publicidade"): ${termos}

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

Hoje o formato aberto para contratação direta é a matéria patrocinada (preço de lançamento a partir de ${formatarReais(aPartirDe)}, com selo "Publicidade", links patrocinados e revisão em até ${RESPOSTA_DIAS_UTEIS} dias úteis). Formatos, regras e números estão em ${siteUrl}/anuncie.

${assinatura}`,
    },
  ];
}

// ───────────── Versão formatada (colar no Zoho) ─────────────

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const linkar = (s: string) =>
  esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,;:)])/g, '<a href="$1" style="color:#3d5200;font-weight:bold;text-decoration:underline">$1</a>');

/** Assinatura com a logo (também para cadastrar uma vez nas configurações do Zoho). */
export function assinaturaHtml(siteUrl: string, email: string) {
  const dominio = siteUrl.replace("https://", "");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:18px;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif">
<tr>
<td style="padding:0 14px 0 0;vertical-align:middle"><a href="${siteUrl}"><img src="${siteUrl}/logo-512.png" width="48" height="48" alt="${SITE_NOME}" style="display:block;border:0;border-radius:6px"></a></td>
<td style="padding:2px 0 2px 14px;border-left:3px solid #c8ff2e;vertical-align:middle">
<div style="font-size:15px;font-weight:bold;color:#060807">Equipe ${SITE_NOME}</div>
<div style="font-size:13px;color:#3f4a3c">Portal de games em português · <a href="${siteUrl}" style="color:#3d5200;text-decoration:none">${dominio}</a></div>
<div style="font-size:13px;color:#3f4a3c"><a href="mailto:${email}" style="color:#3f4a3c;text-decoration:none">${email}</a> · <a href="${siteUrl}/anuncie" style="color:#3d5200;text-decoration:none">Anuncie</a></div>
<div style="font-size:11px;color:#8a9787;margin-top:2px">${SITE_NOME} faz parte da Rede Kest</div>
</td>
</tr>
</table>`;
}

/** Texto do modelo → HTML para colar no e-mail: parágrafos, links clicáveis e a assinatura com logo no lugar da assinatura em texto. */
export function modeloHtml(texto: string, siteUrl: string, email: string) {
  const partes = texto.split(/\n\s*\n/);
  const corpo = partes[partes.length - 1].startsWith("Abraço,") ? partes.slice(0, -1) : partes;
  const ps = corpo.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1d2420">${linkar(p).replace(/\n/g, "<br>")}</p>`).join("\n");
  return `<div style="font-family:Arial,Helvetica,sans-serif">${ps}\n<p style="margin:0;font-size:15px;color:#1d2420">Abraço,</p>\n${assinaturaHtml(siteUrl, email)}</div>`;
}

/** Texto pronto de um pedido, já com a assinatura: formatado (logo) e simples, para colar no e-mail. */
export function comAssinatura(texto: string, siteUrl: string, email: string) {
  return { html: modeloHtml(texto, siteUrl, email), simples: `${texto}\n\nAbraço,\nEquipe ${SITE_NOME}\n${siteUrl.replace("https://", "")}` };
}
