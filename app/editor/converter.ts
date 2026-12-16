// Conversão entre o corpo das matérias (Block[], o que fica no banco) e o documento do editor visual (JSON do
// ProseMirror/TipTap). TS puro, sem importar o TipTap: roda no Node (testes, script de ida e volta) e no navegador.
// Regra de aceite: normalizarBlocos(docParaBlocos(blocosParaDoc(b))) === normalizarBlocos(b). Plano: docs/editor-visual.md.
import { ESTILO, LEIA_TAMBEM, LINK } from "../lib/rich-text";
import type { Block } from "~/lib/types";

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

const texto = (t: string, marks?: Marca[]): No | null => (t ? (marks?.length ? { type: "text", text: t, marks } : { type: "text", text: t }) : null);

/** Trecho sem links → nós com **negrito** e *itálico* (as mesmas regras do BodyBlock). */
function estiloParaNos(t: string): No[] {
  const out: (No | null)[] = [];
  let last = 0;
  for (const m of t.matchAll(ESTILO)) {
    out.push(texto(t.slice(last, m.index)));
    out.push(m[1] != null ? texto(m[1], [{ type: "bold" }]) : texto(m[2], [{ type: "italic" }]));
    last = m.index + m[0].length;
  }
  out.push(texto(t.slice(last)));
  return out.filter((x): x is No => x != null);
}

/** Texto rico do banco → nós de texto do editor. O rótulo do link fica cru (o site não aplica negrito dentro dele). */
export function inlineParaNos(t: string): No[] {
  const out: No[] = [];
  let last = 0;
  for (const m of t.matchAll(LINK)) {
    out.push(...estiloParaNos(t.slice(last, m.index)));
    const n = texto(m[1], [{ type: "link", attrs: { href: m[2] } }]);
    if (n) out.push(n);
    last = m.index + m[0].length;
  }
  out.push(...estiloParaNos(t.slice(last)));
  return out;
}

const marcaDe = (n: No, tipo: Marca["type"]) => n.marks?.find((m) => m.type === tipo);
const chaveMarcas = (n: No) =>
  (n.marks ?? [])
    .map((m) => (m.type === "link" ? `link:${m.attrs?.href}` : m.type))
    .sort()
    .join("|");

function hrefSeguro(h: string) {
  return h.replace(/ /g, "%20").replace(/\)/g, "%29");
}

/** Nós de texto do editor → texto rico do banco ([link](url), **negrito**, *itálico*). */
export function nosParaInline(nos: No[] | undefined): string {
  const lista = (nos ?? []).filter((n) => n.type === "text" && n.text) as (No & { text: string })[];
  // 1. junta vizinhos com as mesmas marcas
  const juntos: (No & { text: string })[] = [];
  for (const n of lista) {
    const ult = juntos[juntos.length - 1];
    if (ult && chaveMarcas(ult) === chaveMarcas(n)) ult.text += n.text;
    else juntos.push({ ...n, text: n.text });
  }
  // 2. sequências com o mesmo link viram um link só (o que estiver dentro fica cru)
  type Peca = { text: string; tipo: "link"; href: string } | { text: string; tipo: "bold" | "italic" | "plain" };
  const pecas: Peca[] = [];
  for (const n of juntos) {
    const link = marcaDe(n, "link");
    const ult = pecas[pecas.length - 1];
    if (link) {
      if (ult && ult.tipo === "link" && ult.href === link.attrs?.href) ult.text += n.text;
      else pecas.push({ text: n.text, tipo: "link", href: link.attrs?.href ?? "" });
    } else pecas.push({ text: n.text, tipo: marcaDe(n, "bold") ? "bold" : marcaDe(n, "italic") ? "italic" : "plain" });
  }
  // 3. monta o texto
  let out = "";
  pecas.forEach((p, i) => {
    if (p.tipo === "link") {
      out += `[${p.text.replace(/\]/g, ")")}](${hrefSeguro(p.href)})`;
      return;
    }
    if (p.tipo === "plain") {
      out += p.text;
      return;
    }
    const ini = p.text.match(/^\s*/)![0];
    const fim = p.text.match(/\s*$/)![0];
    const meio = p.text.trim();
    if (!meio) {
      out += p.text;
      return;
    }
    if (p.tipo === "bold") {
      out += `${ini}**${meio}**${fim}`;
      return;
    }
    // itálico: o site só reconhece se não estiver colado em letra, número ou "*"
    const antes = (out + ini).slice(-1);
    const prox = pecas[i + 1];
    const depois = fim ? fim[0] : prox ? (prox.tipo === "link" ? "[" : prox.text[0] ?? "") : "";
    const colado = /[\w*]/.test(antes) || /[\w*]/.test(depois);
    out += colado ? p.text : `${ini}*${meio}*${fim}`;
  });
  return out;
}

const textoDe = (n: No): string => (n.text ?? "") + (n.content ?? []).map(textoDe).join("");

/** Blocos do banco → documento do editor. */
export function blocosParaDoc(blocos: Block[]): Doc {
  const content: No[] = [];
  for (const b of blocos as (Block | { type: string })[]) {
    switch (b.type) {
      case "p": {
        const t = (b as { text: string }).text;
        const m = t.match(LEIA_TAMBEM);
        const conteudo = inlineParaNos(m ? m[1] : t);
        content.push({ type: m ? "leiaTambem" : "paragraph", ...(conteudo.length ? { content: conteudo } : {}) });
        break;
      }
      case "h2":
      case "h3": {
        const t = (b as { text: string }).text;
        content.push({ type: "heading", attrs: { level: b.type === "h2" ? 2 : 3 }, ...(t ? { content: [{ type: "text", text: t }] } : {}) });
        break;
      }
      case "quote": {
        const c = inlineParaNos((b as { text: string }).text);
        content.push({ type: "citacao", ...(c.length ? { content: c } : {}) });
        break;
      }
      case "ul":
        content.push({
          type: "bulletList",
          content: (b as { items: string[] }).items.map((it) => {
            const c = inlineParaNos(it);
            return { type: "listItem", content: [{ type: "paragraph", ...(c.length ? { content: c } : {}) }] };
          }),
        });
        break;
      case "img": {
        const i = b as Extract<Block, { type: "img" }>;
        content.push({ type: "imagem", attrs: { src: i.src, alt: i.alt ?? "", credit: i.credit ?? null, width: i.width ?? null, height: i.height ?? null, align: i.align ?? null } });
        break;
      }
      case "video": {
        const v = b as Extract<Block, { type: "video" }>;
        content.push({ type: "video", attrs: { youtubeId: v.youtubeId, title: v.title } });
        break;
      }
      default:
        content.push({ type: "blocoDesconhecido", attrs: { raw: JSON.stringify(b) } });
    }
  }
  if (!content.length) content.push({ type: "paragraph" });
  return { type: "doc", content };
}

/** Documento do editor → blocos do banco. */
export function docParaBlocos(doc: Doc | No): Block[] {
  const out: Block[] = [];
  for (const n of doc.content ?? []) {
    switch (n.type) {
      case "paragraph": {
        const t = nosParaInline(n.content).trim();
        if (t) out.push({ type: "p", text: t });
        break;
      }
      case "leiaTambem": {
        const t = nosParaInline(n.content).trim();
        if (t) out.push({ type: "p", text: `Leia também: ${t}` });
        break;
      }
      case "heading": {
        const t = textoDe(n).trim();
        if (t) out.push({ type: Number(n.attrs?.level) === 3 ? "h3" : "h2", text: t });
        break;
      }
      case "citacao": {
        const t = nosParaInline(n.content).trim();
        if (t) out.push({ type: "quote", text: t });
        break;
      }
      case "bulletList": {
        const items = (n.content ?? [])
          .map((li) => (li.content ?? []).map((p) => nosParaInline(p.content)).join(" ").trim())
          .filter(Boolean);
        if (items.length) out.push({ type: "ul", items });
        break;
      }
      case "imagem": {
        const a = n.attrs ?? {};
        const src = String(a.src ?? "");
        if (!src || src.startsWith("blob:")) break;
        const img: Extract<Block, { type: "img" }> = { type: "img", src, alt: String(a.alt ?? "") };
        if (a.width != null && a.height != null) {
          img.width = Number(a.width);
          img.height = Number(a.height);
        }
        const credito = String(a.credit ?? "").trim();
        if (credito && credito !== "Imagem:") img.credit = credito;
        if (a.align) img.align = a.align as typeof img.align;
        out.push(img);
        break;
      }
      case "video": {
        const a = n.attrs ?? {};
        if (a.youtubeId) out.push({ type: "video", youtubeId: String(a.youtubeId), title: String(a.title || "Vídeo") });
        break;
      }
      case "blocoDesconhecido":
        try {
          out.push(JSON.parse(String(n.attrs?.raw)) as Block);
        } catch {
          /* bloco corrompido: descarta */
        }
        break;
    }
  }
  return out;
}

/** Forma canônica para comparar (ida e volta). */
export function normalizarBlocos(blocos: Block[]): Block[] {
  const out: Block[] = [];
  for (const b of blocos as (Block & Record<string, unknown>)[]) {
    if (b.type === "p" || b.type === "h2" || b.type === "h3" || b.type === "quote") {
      let t = String(b.text ?? "").trim();
      if (b.type === "p") t = t.replace(/^Leia também:\s*/, "Leia também: ");
      if (t && t !== "Leia também:") out.push({ type: b.type, text: t } as Block);
    } else if (b.type === "ul") {
      const items = (b.items as string[]).map((i) => i.trim()).filter(Boolean);
      if (items.length) out.push({ type: "ul", items });
    } else if (b.type === "img") {
      const img: Record<string, unknown> = { type: "img", src: b.src, alt: b.alt ?? "" };
      if (b.width != null && b.height != null) {
        img.width = Number(b.width);
        img.height = Number(b.height);
      }
      const c = String(b.credit ?? "").trim();
      if (c && c !== "Imagem:") img.credit = c;
      if (b.align) img.align = b.align;
      out.push(img as Block);
    } else if (b.type === "video") out.push({ type: "video", youtubeId: b.youtubeId as string, title: (b.title as string) || "Vídeo" });
    else out.push(JSON.parse(JSON.stringify(b)) as Block);
  }
  return out;
}

const PALAVRA = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
const semMarcas = (t: string) => t.replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1").replace(/\*+/g, "");

/** Palavras do corpo (para o contador e o tempo de leitura). */
export function palavrasDosBlocos(blocos: Block[]): number {
  let n = 0;
  for (const b of blocos) {
    const t = "text" in b ? b.text : b.type === "ul" ? b.items.join(" ") : "";
    n += (semMarcas(t.replace(LEIA_TAMBEM, "$1")).match(PALAVRA) ?? []).length;
  }
  return n;
}

/** ID do YouTube a partir de link (watch, youtu.be, shorts, embed, nocookie) ou do próprio ID. */
export function idDoYoutube(entrada: string): string | null {
  const s = entrada.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m =
    s.match(/(?:youtube\.com|youtube-nocookie\.com)\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/) ??
    s.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
