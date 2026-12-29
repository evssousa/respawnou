// Promoção de ano novo (ESPECÍFICO DO SITE, temporário): tabela nova, trava de data e textos dos e-mails.
// Nada daqui muda preço nem envia e-mail sozinho: tudo sai de um clique em Anúncios → Preços e textos, depois de INICIO.
import { SITE_NOME } from "./config";
import type { Email } from "./email-modelo";
import { formatarReais, type TabelaPrecos } from "./precos";

export const PROMO_INICIO = Date.parse("2027-01-02T00:00:00-03:00");
/** Depois disso o cartão some do painel. */
export const PROMO_FIM_CARTAO = Date.parse("2027-02-01T00:00:00-03:00");
export const PROMO_DIAS = 15;
export const promoLiberada = (agora = Date.now()) => agora >= PROMO_INICIO;

export const TABELA_PROMO: Omit<TabelaPrecos, "extrasAtivos"> = {
  pacotes: { pequena: 490, maior: 990, vitrine: 790 },
  duracoes: { "6m": 0, "12m": 290, perm: 490 },
  prorrogacao: { "6m": 290, "12m": 490, perm: 590 },
  extras: {
    home_principal: { "24h": 390, "48h": 690, "72h": 890 },
    home_log: { "24h": 190, "48h": 290, "72h": 390 },
    lateral: { "7d": 290, "15d": 490, "30d": 790 },
    botao: { sempre: 190 },
  },
};

/** Os preços citados no e-mail são os que valem no site? (o resto da tabela o dono pode ajustar) */
export const promoAplicada = (t: TabelaPrecos) => t.pacotes.pequena === TABELA_PROMO.pacotes.pequena && t.pacotes.vitrine === TABELA_PROMO.pacotes.vitrine;

const ola = (nome: string) => (nome ? `Olá, ${nome}!` : "Olá!");
const SAIR = "Se não quiser mais receber mensagens como esta, é só responder avisando.";

/** Para quem recebeu um link e não enviou a matéria. */
export function emailPromocao(o: { nome: string; link: string; ate: string; reaberto: boolean }): Email {
  const preco = formatarReais(TABELA_PROMO.pacotes.pequena);
  return {
    assunto: `Divulgue seu projeto no ${SITE_NOME} a partir de ${preco}`,
    resumo: "Começamos o ano com preços bem menores. Você só paga depois da aprovação.",
    titulo: `Divulgue seu projeto a partir de ${preco}`,
    saudacao: ola(o.nome),
    paragrafos: [
      `Você falou com a gente sobre divulgar no ${SITE_NOME}. Sabemos que a verba de divulgação costuma ser curta, então começamos o ano com preços bem menores:`,
      `• **Matéria pequena:** ${preco}`,
      `• **Vitrine do jogo**, com ficha, trailer e botão da loja: ${formatarReais(TABELA_PROMO.pacotes.vitrine)}`,
      "A publicação fica 6 meses no ar, com o selo “Publicidade”. **Você só paga depois que aprovarmos o texto**, por Pix ou cartão.",
      o.reaberto ? `Seu link pessoal está aberto de novo por ${PROMO_DIAS} dias:` : `Seu link pessoal vale por mais ${PROMO_DIAS} dias:`,
    ],
    botao: { rotulo: "Montar minha matéria", url: o.link },
    detalhes: [["Link válido até", o.ate]],
    rodape: ["É um preço promocional, por tempo limitado.", SAIR],
  };
}

/** Para quem já estava aprovado pelo preço antigo e ainda não pagou. */
export function emailPromocaoAprovado(o: { id: number; nome: string; titulo: string | null; link: string; ate: string; de: number; por: number; porFora: boolean }): Email {
  const materia = o.titulo ? `“${o.titulo}”` : "Sua matéria";
  return {
    assunto: `Seu pedido no ${SITE_NOME} agora por ${formatarReais(o.por)} (pedido #${o.id})`,
    resumo: `De ${formatarReais(o.de)} por ${formatarReais(o.por)}, com tudo o que você escolheu.`,
    titulo: "Seu pedido ficou mais barato",
    saudacao: ola(o.nome),
    paragrafos: [
      `Começamos uma promoção de ano novo e já aplicamos ao seu pedido: de ${formatarReais(o.de)} por **${formatarReais(o.por)}**, com os mesmos itens que você escolheu.`,
      `${materia} já está aprovada e pronta para entrar no ar. Reabrimos o seu pedido, com prazo para o pagamento até **${o.ate}**.`,
      o.porFora
        ? "O pagamento segue como combinamos por e-mail. Se tiver qualquer dúvida, é só responder esta mensagem."
        : "O pagamento é no mesmo link do pedido, por Pix ou cartão.",
    ],
    destaque: formatarReais(o.por),
    botao: { rotulo: o.porFora ? "Abrir o pedido" : "Pagar com Pix ou cartão", url: o.link },
    detalhes: [["Pedido", `#${o.id}`], ["Prazo", o.ate]],
  };
}
