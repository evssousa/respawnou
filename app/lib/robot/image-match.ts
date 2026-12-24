// Em que seção (h2) da matéria cada imagem entra? (puro, sem rede; testes em image-match.teste.ts)
// Antes as imagens iam para os h2 em ordem: numa lista, bastava a 1ª virar capa para todas as outras descerem um jogo.
import type { DraftBlock } from "./quality.ts";
import { partes } from "./video-match.ts";

export interface Secao {
  titulo: string;
  texto: string;
}

/** Seções abertas por h2 (o lide, antes do 1º h2, fica de fora). */
export function secoesDe(draft: DraftBlock[]): Secao[] {
  const out: Secao[] = [];
  for (const b of draft) {
    if (b.type === "h2") out.push({ titulo: (b.text ?? "").trim(), texto: "" });
    else if (out.length) out[out.length - 1].texto += ` ${b.text ?? ""} ${(b.items ?? []).join(" ")}`;
  }
  return out;
}

/** O texto cita esse jogo, e não outro número da série ("Portal" não casa com "Portal 2")? */
export function citaJogo(texto: string, nome: string): boolean {
  const alvo = partes(nome).filter((w) => w !== "|");
  if (!alvo.length) return false;
  const t = partes(texto);
  for (let i = 0; i < t.length; i++) {
    let j = i;
    let k = 0;
    while (j < t.length && k < alvo.length) {
      if (t[j] === alvo[k]) k++;
      else if (t[j] !== "|" || k === 0) break;
      j++;
    }
    if (k === alvo.length && !/^\d$|^1\d$/.test(t[j] ?? "")) return true;
  }
  return false;
}

export interface ImagemDeJogo {
  url: string;
  jogo?: string;
  /** Endereço da ficha, da loja ou da matéria do assunto: se a seção tem esse link, a imagem é dela. */
  link?: string;
}

/** A seção tem o link exato (e não outro que só começa igual)? */
const temLink = (texto: string, link: string) => texto.includes(`](${link})`) || texto.includes(`](${link.replace(/\/$/, "")})`);

/**
 * Para cada seção, as imagens do jogo dela, em ordem de preferência. Vale o jogo do título; sem jogo no título (ex.: h2 por dia de
 * lançamento), os citados ou linkados no texto. Seção sem jogo reconhecido fica sem imagem: melhor nenhuma do que a de outro jogo.
 */
export function imagensPorSecao<T extends ImagemDeJogo>(secoes: Secao[], imagens: T[]): T[][] {
  return secoes.map((s) => {
    const noTitulo = imagens.filter((i) => i.jogo && citaJogo(s.titulo, i.jogo));
    if (noTitulo.length) {
      // "The Witcher" e "The Witcher 4: Songs" no mesmo título: o nome mais completo ganha.
      const maior = Math.max(...noTitulo.map((i) => partes(i.jogo!).length));
      return noTitulo.filter((i) => partes(i.jogo!).length === maior);
    }
    return imagens.filter((i) => (i.link && temLink(s.texto, i.link)) || (i.jogo && citaJogo(s.texto, i.jogo)));
  });
}
