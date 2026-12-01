// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Roteiro do vídeo horizontal longo (docs/video-horizontal.md): "Resumo da semana" (contagem regressiva) e "Artigo-lista".
// Tipos e validação, puros (sem rede, sem disco).
import type { FatosVideo, TipoCartao } from "../cartoes";

export type ClimaBloco = "energia" | "tensao" | "aventura";
export type VisualCena = "trailer" | "imagem" | "dividido";
/** Cartões do horizontal: os do vertical + status (confirmado/rumor) e citação da fonte. */
export type TipoCartaoLongo = TipoCartao | "status" | "citacao";

export interface CenaLonga {
  fala: string;
  /** Visual pedido para a cena; "dividido" = trailer à esquerda e o cartão num painel à direita. */
  visual?: VisualCena;
  cartao?: TipoCartaoLongo;
}

export interface FatosLongo extends Partial<FatosVideo> {
  status?: { valor: "confirmado" | "rumor"; fonte: string };
  citacao?: { texto: string; fonte: string };
}

export interface BlocoLongo {
  /** 7..1 no Resumo (contagem regressiva); 1..N na Lista. */
  posicao: number;
  /** Até 34 caracteres: vai no cartão do número e no capítulo. */
  titulo_curto: string;
  status?: "confirmado" | "rumor" | null;
  clima?: ClimaBloco;
  /** "Número três." (parte de voz separada; o corte vertical não usa). */
  rotulo: string;
  /** 1ª frase forte do bloco (= gancho do corte vertical). */
  gancho: string;
  /** 2 a 4 cenas (= cenas do corte vertical). */
  cenas: CenaLonga[];
  fatos?: FatosLongo;
  /** 1–2 palavras que "pulam" gigantes na tela quando a fala as diz (ex.: "ADIADO", "105 MIL", "GRÁTIS"). Cada uma precisa
   *  aparecer na fala do bloco; a 1ª palavra do destaque é a que marca o instante. */
  destaques?: string[];
  jogo?: string;
  appid?: number;
  url?: string;
  /** Materiais já baixados (caminhos locais no teste; no servidor, /media/...). */
  materiais?: { trailer?: string; imagens: string[]; arte?: string; credito?: string };
}

export interface RoteiroLongo {
  tipo: "resumo" | "lista";
  edicao: number;
  /** AAAA-MM-DD. */
  periodo: { ini: string; fim: string };
  gancho: { fala: string };
  /** Na ordem de exibição (#3, #2, #1 no Resumo). */
  blocos: BlocoLongo[];
  previas: { depoisDoBloco: number; fala: string }[];
  pergunta: string;
  /** Fechamento falado curto ("Comenta aqui embaixo."). */
  fechamento: string;
  youtube: { titulos: string[]; resumo: string };
  /** Palavras das miniaturas: A (até 3 palavras, uma em destaque) e B (2 palavras ao lado do "#1"). */
  miniatura: { a: string[]; destaqueA: number; b: string[] };
}

export const contarPalavras = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

/** Problemas do roteiro (lista vazia = ok). Limites de docs/video-horizontal.md. */
export function validarRoteiroLongo(r: RoteiroLongo): string[] {
  const erros: string[] = [];
  if (!r.blocos.length) erros.push("sem blocos");
  if (contarPalavras(r.gancho.fala) > 26) erros.push(`gancho com ${contarPalavras(r.gancho.fala)} palavras (máx. 26)`);
  r.blocos.forEach((b, i) => {
    const n = contarPalavras(b.gancho) + b.cenas.reduce((a, c) => a + contarPalavras(c.fala), 0);
    if (n < 40 || n > 140) erros.push(`bloco ${i + 1} com ${n} palavras (40 a 140)`);
    if (b.titulo_curto.length > 34) erros.push(`bloco ${i + 1}: título curto com mais de 34 caracteres`);
    if (b.cenas.length < 1 || b.cenas.length > 5) erros.push(`bloco ${i + 1}: ${b.cenas.length} cenas (1 a 5)`);
    if (b.cenas.filter((c) => c.cartao).length > 2) erros.push(`bloco ${i + 1}: mais de 2 cartões`);
  });
  for (const p of r.previas) if (contarPalavras(p.fala) > 16) erros.push(`prévia com ${contarPalavras(p.fala)} palavras (máx. 16)`);
  return erros;
}
