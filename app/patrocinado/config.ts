// Matérias patrocinadas: o que muda em cada site (ESPECÍFICO DO SITE). Plano: docs/patrocinado.md.
import type { Duracao, Motivo, Pacote } from "./tipos";

export const PREFIXO = "rsp"; // external_reference no Mercado Pago: rsp-<id> (cada site só processa os seus)
export const MARCA_FATURA = "RESPAWNOU"; // statement_descriptor: até 13 caracteres, maiúsculas, sem acento/espaço
export const REDE = "REDE KEST"; // nome de reserva da conta do Mercado Pago (os 4 sites)
export const SITE_NOME = "Respawnou";
export const SECAO_DESTINO = "artigos"; // padrão quando o cliente não escolhe; nunca "reviews"

/** Editorias que o cliente pode escolher (reviews nunca: patrocínio não compra nota). */
export const EDITORIAS: { slug: string; nome: string; dica: string }[] = [
  { slug: "noticias", nome: "Notícias", dica: "Anúncio, lançamento, novidade de um jogo, evento ou produto." },
  { slug: "artigos", nome: "Artigos", dica: "Texto mais longo: apresentação, história, opinião, bastidores." },
  { slug: "guias", nome: "Guias", dica: "Passo a passo, dicas e tutoriais para quem joga." },
  { slug: "promocoes", nome: "Promoções", dica: "Oferta, desconto, cupom ou jogo grátis." },
];
export const TAG = "Publicidade";
export const AUTOR = "Publicidade";
export const TEMA_SITE = "games ou de algo ligado a quem joga";

export const PRAZO_LINK_DIAS = 7;
export const PRAZO_PAGAMENTO_DIAS = 7;
export const RESPOSTA_DIAS_UTEIS = 2;
export const MAX_IMAGEM_BYTES = 5 * 1024 * 1024;
export const MAX_ENVIO_BYTES = 22 * 1024 * 1024;

export const ROTA_PEDIDO = "/pedido-patrocinado";
export const ROTA_TERMOS = "/anuncie#como-funciona"; // termos ficam no /anuncie (o antigo /conteudo-patrocinado redireciona)
export const ROTA_AVISO = "/api/patrocinado/mp";

export const FRASE_FATURA = `A cobrança pode aparecer na fatura do cartão como ${MARCA_FATURA} ou ${REDE}. No Pix, o recebedor aparece como o titular da conta do Mercado Pago.`;

export const PACOTES: Record<
  Pacote,
  { nome: string; centavos: number; minPalavras: number; maxPalavras: number; minImagens: number; maxImagens: number; maxLinks: number }
> = {
  pequena: { nome: "Matéria pequena", centavos: 4990, minPalavras: 150, maxPalavras: 400, minImagens: 1, maxImagens: 2, maxLinks: 1 },
  maior: { nome: "Matéria maior", centavos: 8990, minPalavras: 300, maxPalavras: 1000, minImagens: 1, maxImagens: 6, maxLinks: 3 },
};

export const DURACOES: Record<Duracao, { nome: string; extraCentavos: number; meses: number | null }> = {
  "6m": { nome: "6 meses", extraCentavos: 0, meses: 6 },
  "12m": { nome: "12 meses", extraCentavos: 1990, meses: 12 },
  perm: { nome: "Permanente", extraCentavos: 3990, meses: null },
};

export const MOTIVOS_AJUSTE: Motivo[] = [
  { code: "tamanho", text: "O texto passou do limite de palavras do pacote escolhido." },
  { code: "curto", text: "O texto está curto demais para o pacote." },
  { code: "links", text: "Há mais links do que o pacote permite." },
  { code: "imagem", text: "A imagem está com baixa qualidade ou sem relação com o texto." },
  { code: "direitos", text: "Precisamos que as imagens sejam suas ou de uso liberado (informe o crédito)." },
  { code: "promessa", text: "O texto faz promessas que não podemos publicar (resultado garantido, ganho fácil, \"o melhor do mundo\")." },
  { code: "portugues", text: "O texto precisa de revisão de português." },
  { code: "link_quebrado", text: "Um dos links não abre ou não é seguro (https)." },
  { code: "tema", text: `O texto precisa falar de ${TEMA_SITE}.` },
  { code: "titulo", text: "O título precisa descrever o conteúdo, sem caixa alta ou exagero." },
];

export const MOTIVOS_RECUSA: Motivo[] = [
  { code: "apostas", text: "Apostas, cassino ou jogos de azar." },
  { code: "cripto", text: "Criptomoedas ou investimentos com promessa de ganho." },
  { code: "remedios", text: "Remédios, suplementos ou tratamentos de saúde." },
  { code: "adulto", text: "Conteúdo adulto." },
  { code: "noticias", text: "Divulgação de outro site de notícias." },
  { code: "copiado", text: "Texto já publicado em outro lugar." },
  { code: "ilegal", text: "Produto ilegal, pirataria ou suspeita de golpe." },
  { code: "review", text: "Pedido de nota, review ou posição em lista (não vendemos isso)." },
  { code: "fora", text: "Assunto fora do que o site cobre." },
];

/** Termos sem acento, comparados com o texto normalizado como palavra inteira (prefixo quando termina em "*"). */
export const LISTA_RECUSA = [
  "bet", "bets", "aposta", "apostas", "cassino", "casino", "roleta", "slot", "slots", "tigrinho", "blaze",
  "cripto*", "bitcoin", "token", "airdrop", "renda extra", "lucro garantido",
  "remedio*", "emagrec*", "suplemento*", "viagra", "adulto", "+18", "onlyfans", "apk modificado", "crack", "desbloqueado",
];

export const ENCURTADORES = ["bit.ly", "tinyurl.com", "cutt.ly", "encurtador.com.br", "t.co", "is.gd", "rebrand.ly"];
