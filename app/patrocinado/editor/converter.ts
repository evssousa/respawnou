// Texto com marcas (o que fica no banco) ⇄ documento do editor do cliente. TS puro, sem Tiptap: roda nos testes, no
// servidor e no navegador. Núcleo, igual nos sites. Plano: docs/plano-editor-patrocinado.md (animeprofile).
import { ALINHAMENTOS, aplicarLinksAntigos, garantirMarcaVideo, limparTexto } from "../formato";
import type { LinkPedido } from "../tipos";
import { youtubeId } from "../vitrine";

export interface Marca {
  type: "bold" | "italic" | "link";
  attrs?: { href: string };
}
export interface No {
  type: string;
  attrs?: Record<string, unknown>;
  content?: No[];
  text?: string;
  marks?: Marca[];
}
export interface Doc {
  type: "doc";
  content: No[];
}

const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;
const ESTILO = /\*\*([^*\n]+?)\*\*|(?<![\w*])\*(?!\s)([^*\n]+?)(?<!\s)\*(?![\w*])/g;
const IMAGEM = /^\[imagem[:\s]\s*([a-z0-9]+)(?:\|(esquerda|centro|direita))?\]$/i;
const VIDEO = /^\[video\]$/i;

const no = (t: string, marks?: Marca[]): No | null => (t ? (marks ? { type: "text", text: t, marks } : { type: "text", text: t }) : null);

function estilos(t: string): No[] {
  const out: (No | null)[] = [];
  let fim = 0;
  for (const m of t.matchAll(ESTILO)) {
    out.push(no(t.slice(fim, m.index)));
    out.push(m[1] != null ? no(m[1], [{ type: "bold" }]) : no(m[2], [{ type: "italic" }]));
    fim = m.index + m[0].length;
  }
  out.push(no(t.slice(fim)));
  return out.filter((x): x is No => x != null);
}

function inlineParaNos(t: string): No[] {
  const out: No[] = [];
  let fim = 0;
  for (const m of t.matchAll(LINK)) {
    out.push(...estilos(t.slice(fim, m.index)));
    const n = no(m[1], [{ type: "link", attrs: { href: m[2] } }]);
    if (n) out.push(n);
    fim = m.index + m[0].length;
  }
  out.push(...estilos(t.slice(fim)));
  return out;
}

const hrefDe = (n: No) => n.marks?.find((m) => m.type === "link")?.attrs?.href;
const tem = (n: No, tipo: Marca["type"]) => Boolean(n.marks?.some((m) => m.type === tipo));

/** Nós de texto → marcas ([link](url), **negrito**, *itálico*). Link sem https vira texto. */
function nosParaInline(nos: No[] | undefined): string {
  type Peca = { text: string; tipo: "link" | "bold" | "italic" | "plain"; href?: string };
  const pecas: Peca[] = [];
  for (const n of nos ?? []) {
    if (n.type !== "text" || !n.text) continue;
    const href = hrefDe(n);
    const tipo: Peca["tipo"] = href ? "link" : tem(n, "bold") ? "bold" : tem(n, "italic") ? "italic" : "plain";
    const ult = pecas[pecas.length - 1];
    if (ult && ult.tipo === tipo && ult.href === href) ult.text += n.text;
    else pecas.push({ text: n.text, tipo, href });
  }
  let out = "";
  pecas.forEach((p, i) => {
    if (p.tipo === "plain") return void (out += p.text);
    if (p.tipo === "link") {
      const url = p.href!.replace(/ /g, "%20").replace(/\)/g, "%29");
      return void (out += /^https:\/\//i.test(url) ? `[${p.text.replace(/\]/g, ")")}](${url})` : p.text);
    }
    const ini = p.text.match(/^\s*/)![0];
    const fim = p.text.match(/\s*$/)![0];
    const meio = p.text.trim();
    if (!meio) return void (out += p.text);
    if (p.tipo === "bold") return void (out += `${ini}**${meio}**${fim}`);
    // Itálico só vale quando não está colado em letra, número ou "*".
    const antes = (out + ini).slice(-1);
    const prox = pecas[i + 1];
    const depois = fim ? fim[0] : prox ? (prox.tipo === "link" ? "[" : (prox.text[0] ?? "")) : "";
    out += /[\w*]/.test(antes) || /[\w*]/.test(depois) ? p.text : `${ini}*${meio}*${fim}`;
  });
  return out;
}

const textoDe = (n: No): string => (n.text ?? "") + (n.content ?? []).map(textoDe).join("");
const bloco = (type: string, texto: string): No => {
  const content = inlineParaNos(texto);
  return content.length ? { type, content } : { type };
};

/** `video` = id do YouTube que a marca [video] mostra (sem ele, a marca some). */
export function textoParaDoc(texto: string, video: string | null = null): Doc {
  const content: No[] = [];
  const usadas = new Set<string>();
  let temVideo = false;
  for (const trecho of limparTexto(texto).split(/\n\s*\n/).map((c) => c.trim()).filter(Boolean)) {
    const linhas = trecho.split("\n").map((l) => l.trim());
    if (linhas.every((l) => /^[-*]\s+/.test(l))) {
      content.push({ type: "bulletList", content: linhas.map((l) => ({ type: "listItem", content: [bloco("paragraph", l.replace(/^[-*]\s+/, ""))] })) });
      continue;
    }
    const um = linhas.join(" ");
    const img = um.match(IMAGEM);
    const titulo = um.match(/^(##|###) (.*)$/);
    if (titulo) {
      const t = titulo[2].replace(/\*+/g, "").trim();
      if (t) content.push({ type: "heading", attrs: { level: titulo[1].length }, content: [{ type: "text", text: t }] });
    } else if (um.startsWith("> ")) content.push(bloco("citacao", um.replace(/^>\s*/, "").replace(/\s+>\s+/g, " ")));
    else if (img) {
      const id = img[1].toLowerCase();
      if (!usadas.has(id)) content.push({ type: "imagemPedido", attrs: { id, align: ALINHAMENTOS[img[2]?.toLowerCase() as keyof typeof ALINHAMENTOS] ?? "full" } });
      usadas.add(id);
    } else if (VIDEO.test(um)) {
      if (video && !temVideo) content.push({ type: "video", attrs: { youtubeId: video } });
      temVideo = true;
    } else content.push(bloco("paragraph", um));
  }
  if (!content.length) content.push({ type: "paragraph" });
  return { type: "doc", content };
}

export function docParaTexto(doc: Doc | No): string {
  const out: string[] = [];
  const usadas = new Set<string>();
  let temVideo = false;
  for (const n of doc.content ?? []) {
    if (n.type === "paragraph") out.push(nosParaInline(n.content).trim());
    else if (n.type === "heading") {
      const t = textoDe(n).trim();
      if (t) out.push(`${Number(n.attrs?.level) === 3 ? "###" : "##"} ${t}`);
    } else if (n.type === "citacao") {
      const t = nosParaInline(n.content).trim();
      if (t) out.push(`> ${t}`);
    } else if (n.type === "bulletList") {
      const itens = (n.content ?? []).map((li) => (li.content ?? []).map((p) => nosParaInline(p.content)).join(" ").trim()).filter(Boolean);
      if (itens.length) out.push(itens.map((i) => `- ${i}`).join("\n"));
    } else if (n.type === "imagemPedido") {
      const id = String(n.attrs?.id ?? "").toLowerCase();
      const lado = Object.entries(ALINHAMENTOS).find(([, v]) => v === n.attrs?.align)?.[0];
      if (id && !usadas.has(id)) out.push(`[imagem:${id}${lado ? `|${lado}` : ""}]`);
      usadas.add(id);
    } else if (n.type === "video" && !temVideo) {
      out.push("[video]");
      temVideo = true;
    }
  }
  return out.filter(Boolean).join("\n\n");
}

/** Id do vídeo que está no documento ("" = nenhum). */
export const videoDoDoc = (doc: Doc | No) => String((doc.content ?? []).find((n) => n.type === "video")?.attrs?.youtubeId ?? "");

/** Aceita o link do YouTube ou o próprio id. */
export function idDoYoutube(entrada: string): string | null {
  const s = entrada.trim();
  if (!/^https?:\/\//i.test(s)) return /^(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(s) ? youtubeId(`https://${s}`) : null;
  return youtubeId(s.replace(/^http:/i, "https:"));
}

/** Pedido salvo → o que o editor abre: links do campo antigo no texto e o lugar do vídeo marcado. */
export function prepararInicial(texto: string, links: LinkPedido[], videoUrl: string | null) {
  const r = aplicarLinksAntigos(texto, links.filter((l) => l.url));
  return { texto: garantirMarcaVideo(r.texto, videoUrl), sobra: r.sobra };
}
