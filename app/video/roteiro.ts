// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Tipos e contas do roteiro (puro: vale no navegador e no servidor).
import { MARCA } from "../marca";
import { type ItemPronuncia, montarFala } from "../../scripts/video/falar";
import type { TipoCartao } from "./cartoes";
import { VIDEO } from "./config";

export interface Imagem {
  src: string;
  alt: string;
  /** Só para vídeos enviados: duração (s) e quadros de trechos candidatos (o dono escolhe de onde cada cena começa). */
  duracao?: number;
  trechos?: { ss: number; thumb: string }[];
  /** Trailer automático da Steam (VH4): jogo e nº do trailer na lista do jogo ("Outro trailer" passa para o próximo). */
  steam?: { appid: number; filme: number; total: number };
}
export interface CenaRoteiro {
  fala: string;
  imagem: number;
  /** Cartão de dados que aparece nesta cena (etapa 8); só um tipo disponível para a matéria. */
  cartao?: TipoCartao | null;
  /** Nas séries: número do item da lista de DADOS a que a cena se refere. */
  item?: number | null;
  /** Cena com vídeo: segundo do vídeo em que o trecho começa (escolhido no painel). Sem isso, o servidor escolhe sozinho. */
  ss?: number | null;
  /** Tela dividida: imagem da metade de baixo nesta cena (vazio = a padrão, a da capa). */
  baixo?: number | null;
}
export interface Roteiro {
  /** 2 = formato novo (ganchos, pergunta, destaques, cartões). Roteiros antigos não têm. */
  v?: 2;
  /** O gancho ESCOLHIDO (é o que a voz fala e o cartão de abertura mostra). */
  gancho: string;
  /** Até 3 opções do Gemini (o dono escolhe no painel). */
  ganchos?: string[];
  /** Pergunta do fechamento, até 80 caracteres. */
  pergunta?: string | null;
  /** Frase de chamada do dono (até 240 caracteres): falada antes da pergunta e do fechamento fixo. */
  cta?: string | null;
  usarPergunta?: boolean;
  /** Até 6 termos para destacar na legenda (etapa 7). */
  destaques?: string[];
  cenas: CenaRoteiro[];
  titulo_curto: string;
  /** Formato: "dividido" = vídeo enviado em cima, imagem da matéria embaixo, legenda no meio. Sem o campo = tela cheia. */
  layout?: "dividido" | "cheio";
  /** Tela dividida: índice (em images) do vídeo da metade de cima. */
  topo?: number | null;
  /** Fechamento falado fixo (corte de vídeo longo, VH10: "Essa saiu no resumo da semana..."). Sem o campo, o de sempre. */
  fechamento?: string;
}

export const contarPalavras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
export const palavrasDoRoteiro = (r: Roteiro) => contarPalavras(r.gancho) + r.cenas.reduce((a, c) => a + contarPalavras(c.fala), 0);

/** Pergunta que vale para o fechamento (só se o dono deixou ligada e ela existe). */
export const perguntaDoFechamento = (r: Roteiro): string | null => (r.usarPergunta && r.pergunta ? r.pergunta.trim() : null);

/** Fechamento falado: [frase do dono] [pergunta] + o fixo ("Confere mais detalhes, matéria completa no link do perfil."). */
export const fechamentoFinal = (r: Roteiro) => {
  if (r.fechamento?.trim()) return r.fechamento.trim();
  // Ordem falada: frase do dono, pergunta, fechamento fixo.
  return [r.cta?.trim(), perguntaDoFechamento(r), VIDEO.fechamento].filter(Boolean).join(" ");
};

/** Partes do roteiro na ordem falada: gancho, cenas e fechamento (texto da TELA). */
export const partesDoRoteiro = (r: Roteiro) => [r.gancho, ...r.cenas.map((c) => c.fala), fechamentoFinal(r)];

/** Texto que vai para a ElevenLabs: o da tela convertido (números por extenso, siglas pelo dicionário, pausas antes de números). */
export const textoFalado = (r: Roteiro, dic: ItemPronuncia[] = [], pausa = 0) => montarFala(partesDoRoteiro(r), dic, pausa).falado;
/** Caracteres que custam crédito (do texto FALADO, com o dicionário e as pausas dados). */
export const caracteresDoRoteiro = (r: Roteiro, dic: ItemPronuncia[] = MARCA.video.pronunciaBase, pausa = VIDEO.voz.pausaAntesNumero) => textoFalado(r, dic, pausa).length;
