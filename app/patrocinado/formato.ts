// Formatação do texto do cliente (serve no navegador, para a prévia, e no servidor, para o rascunho).
// O mesmo estilo do editor do painel (app/lib/admin/body-text.ts):
//   **negrito**  *itálico*  ## Intertítulo  ### Subtítulo  - item de lista  > citação
//   [imagem:ID] sozinho numa linha = aquela imagem enviada naquele ponto (ID = nome do arquivo sem ".webp"; o botão
//   "Colocar no texto" escreve isso). O formato antigo [imagem N] (N = posição) ainda vale.
// O título da matéria já é o H1 da página: "# " no texto vira intertítulo.
//   [texto](https://...) = link dentro do texto (conta no limite do pacote). Link sem https, link em título e ![..](..)
//   viram texto simples.  [video] sozinho numa linha = lugar do vídeo (sem a marca, depois do 1º parágrafo).
import { textToBlocks } from "~/lib/admin/body-text";
import type { Block } from "~/lib/types";
import { ROTA_TERMOS } from "./config";
import type { LinkPedido } from "./tipos";
import { youtubeId } from "./vitrine";

const MARCA = /^\[imagem[:\s]\s*([a-z0-9]+)(?:\|(esquerda|centro|direita))?\]$/i;
/** `[imagem:ID|esquerda]` → data-align da figura. Sem nada = largura toda. */
export const ALINHAMENTOS = { esquerda: "left", centro: "middle", direita: "right" } as const;
const alinhar = (b: Block, lado?: string): Block =>
  b.type === "img" ? { ...b, align: ALINHAMENTOS[lado?.toLowerCase() as keyof typeof ALINHAMENTOS] ?? "full" } : b;
const MARCA_VIDEO = /^\[video\]$/i;
const LINK_TEXTO = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;
const URL_OK = /^https:\/\/[^\s/$.?#][^\s]*$/i;
export const idDaImagem = (file: string) => file.replace(/\.webp$/, "");
export const marcaImagem = (file: string) => `[imagem:${idDaImagem(file)}]`;

/** Limpa o que o cliente não pode usar e padroniza os títulos. */
export function limparTexto(texto: string): string {
  return texto
    .replace(/\r/g, "")
    .replace(/^\s*#\s+/gm, "## ")
    .replace(/^\s*#{4,}\s+/gm, "### ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^([ \t]*#{2,3}[ \t].*)$/gm, (linha) => linha.replace(LINK_TEXTO, "$1"))
    .replace(LINK_TEXTO, (tudo, rotulo: string, url: string) => (URL_OK.test(url) ? tudo : rotulo))
    .replace(/^@video\(.*$/gm, "")
    .trim();
}

/** Links https escritos dentro do texto, na ordem. */
export function linksDoTexto(texto: string): LinkPedido[] {
  return [...limparTexto(texto).matchAll(LINK_TEXTO)].map((m) => ({ url: m[2], label: m[1] }));
}

/** Tira do texto as marcas de uma imagem (quando ela é removida). */
export const tirarMarca = (texto: string, file: string) =>
  texto.replace(new RegExp(`\\n*^[ \\t]*\\[imagem:${idDaImagem(file)}(?:\\|[a-z]+)?\\][ \\t]*$`, "gim"), "").replace(/^\n+/, "");

/**
 * Texto → blocos. ids = imagens na ordem do pedido (a 1ª é a capa); imagem(id) devolve o bloco ou null.
 * As imagens que o texto não posicionou (fora a capa) entram depois dos parágrafos 2, 4, 6...; o resto vai para o fim.
 */
export function textoParaBlocos(texto: string, ids: string[], imagem: (id: string) => Block | null, video?: Block | null): Block[] {
  const base = textToBlocks(limparTexto(texto));
  const usadas = new Set<string>();
  const corpo: Block[] = [];
  let videoPosto = false;
  for (const b of base) {
    if (b.type === "h2" || b.type === "h3") b.text = b.text.replace(/\*+/g, ""); // título não leva negrito/itálico
    if (b.type === "p" && MARCA_VIDEO.test(b.text.trim())) {
      if (video && !videoPosto) {
        corpo.push(video);
        videoPosto = true;
      }
      continue;
    }
    const m = b.type === "p" ? b.text.trim().match(MARCA) : null;
    if (m) {
      const chave = m[1].toLowerCase();
      const id = /^\d{1,2}$/.test(chave) ? ids[Number(chave) - 1] : ids.find((x) => x.toLowerCase() === chave);
      const img = id && !usadas.has(id) ? imagem(id) : null;
      if (img && id) {
        corpo.push(alinhar(img, m[2]));
        usadas.add(id);
      }
      continue;
    }
    corpo.push(b);
  }
  const restantes = ids.slice(1).filter((id) => !usadas.has(id));
  if (!restantes.length) return corpo;
  const final: Block[] = [];
  let paragrafos = 0;
  for (const b of corpo) {
    final.push(b);
    if (b.type === "p" && ++paragrafos % 2 === 0 && restantes.length) {
      const img = imagem(restantes.shift()!);
      if (img) final.push(alinhar(img));
    }
  }
  for (const id of restantes) {
    const img = imagem(id);
    if (img) final.push(alinhar(img));
  }
  return final;
}

/** Imagens que o texto posiciona (para mostrar "no texto" na grade). */
export function idsNoTexto(texto: string, ids: string[]): Set<string> {
  const out = new Set<string>();
  for (const m of texto.matchAll(/^\s*\[imagem[:\s]\s*([a-z0-9]+)(?:\|[a-z]+)?\]\s*$/gim)) {
    const chave = m[1].toLowerCase();
    const id = /^\d{1,2}$/.test(chave) ? ids[Number(chave) - 1] : ids.find((x) => x.toLowerCase() === chave);
    if (id) out.add(id);
  }
  return out;
}

// ---------------------------------------------------------------- links do campo antigo, vídeo e corpo final

/** Põe [texto](url) na 1ª ocorrência do texto do link (parágrafo, lista ou citação). Devolve se achou. */
function ligar(corpo: Block[], label: string, url: string): boolean {
  for (const b of corpo) {
    if ((b.type === "p" || b.type === "quote") && b.text.includes(label)) {
      b.text = b.text.replace(label, `[${label}](${url})`);
      return true;
    }
    if (b.type === "ul") {
      const i = b.items.findIndex((t) => t.includes(label));
      if (i >= 0) {
        b.items[i] = b.items[i].replace(label, `[${label}](${url})`);
        return true;
      }
    }
  }
  return false;
}

/** Para o editor: os links do campo antigo viram links no próprio texto; o que não achar o rótulo fica em `sobra`. */
export function aplicarLinksAntigos(texto: string, links: LinkPedido[]): { texto: string; sobra: LinkPedido[] } {
  const trechos = texto.replace(/\r/g, "").split(/(\n\s*\n)/);
  const sobra: LinkPedido[] = [];
  for (const l of links) {
    const label = l.label.trim();
    let posto = false;
    for (let i = 0; label && !posto && i < trechos.length; i += 2) {
      const t = trechos[i].trim();
      if (t.startsWith("#") || MARCA.test(t) || MARCA_VIDEO.test(t)) continue;
      // Só fora de um link que já existe.
      const partes = trechos[i].split(/(\[[^\]\n]+\]\([^)\s]+\))/);
      for (let j = 0; j < partes.length; j += 2) {
        if (!partes[j].includes(label)) continue;
        partes[j] = partes[j].replace(label, `[${label}](${l.url})`);
        trechos[i] = partes.join("");
        posto = true;
        break;
      }
    }
    if (!posto) sobra.push(l);
  }
  return { texto: trechos.join(""), sobra };
}

/** Para o editor: se há vídeo e o texto não diz onde, marca depois do 1º parágrafo (o mesmo lugar do servidor). */
export function garantirMarcaVideo(texto: string, videoUrl: string | null): string {
  if (!videoUrl || !youtubeId(videoUrl) || /^[ \t]*\[video\][ \t]*$/im.test(texto)) return texto;
  const trechos = texto.replace(/\r/g, "").split(/\n\s*\n/).filter((t) => t.trim());
  const i = trechos.findIndex((t) => !/^\s*(#|>|[-*]\s|\[imagem)/i.test(t));
  trechos.splice(i >= 0 ? i + 1 : 0, 0, "[video]");
  return trechos.join("\n\n");
}

export interface EntradaCorpo {
  texto: string;
  ids: string[];
  imagem: (id: string) => Block | null;
  links: LinkPedido[];
  videoUrl: string | null;
  titulo: string | null;
  advertiser: string | null;
}

/** Texto do cliente → blocos do corpo: formatação, imagens, vídeo, links e aviso de publicidade (servidor e prévia). */
export function corpoDoPedido(e: EntradaCorpo): Block[] {
  const yt = e.videoUrl ? youtubeId(e.videoUrl) : null;
  const video: Block | null = yt ? { type: "video", youtubeId: yt, title: e.titulo ?? "Vídeo" } : null;
  const corpo = textoParaBlocos(e.texto, e.ids, e.imagem, video);

  const sobra: string[] = [];
  for (const l of e.links) {
    const label = l.label.trim();
    if (!(label && ligar(corpo, label, l.url))) sobra.push(`[${label || new URL(l.url).hostname.replace(/^www\./, "")}](${l.url})`);
  }
  if (sobra.length) corpo.push({ type: "p", text: `Saiba mais: ${sobra.join(" · ")}` });
  // Sem a marca [video], o vídeo entra depois do 1º parágrafo.
  if (video && !corpo.includes(video)) {
    const i = corpo.findIndex((b) => b.type === "p");
    corpo.splice(i >= 0 ? i + 1 : 0, 0, video);
  }
  corpo.push({ type: "p", text: `Este conteúdo é publicidade de ${e.advertiser ?? "um parceiro"}. [Saiba como funciona](${ROTA_TERMOS}).` });
  return corpo;
}
