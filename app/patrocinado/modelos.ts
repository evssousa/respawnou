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
