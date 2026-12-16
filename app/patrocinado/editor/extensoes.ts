// Esquema do editor do cliente: só o que o texto com marcas sabe guardar. O que não está aqui (cores, fontes, tabelas,
// imagens de fora) cai fora sozinho ao colar. Núcleo, igual nos sites.
import { Extension, InputRule, Node, mergeAttributes } from "@tiptap/core";
import Bold from "@tiptap/extension-bold";
import Document from "@tiptap/extension-document";
import Heading from "@tiptap/extension-heading";
import Italic from "@tiptap/extension-italic";
import Link from "@tiptap/extension-link";
import { BulletList, ListItem } from "@tiptap/extension-list";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { Dropcursor, Gapcursor, Placeholder, TrailingNode, UndoRedo } from "@tiptap/extensions";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { NoImagemView, NoVideoView } from "./nos";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorPedido: {
      moverBloco: (direcao: "cima" | "baixo") => ReturnType;
      alternarCitacao: () => ReturnType;
    };
  }
}

/** Citação: um parágrafo só. */
const Citacao = Node.create({
  name: "citacao",
  group: "block",
  content: "inline*",
  defining: true,
  parseHTML: () => [{ tag: "blockquote" }],
  renderHTML: ({ HTMLAttributes }) => ["blockquote", mergeAttributes(HTMLAttributes), 0],
  addCommands() {
    return {
      alternarCitacao:
        () =>
        ({ editor, commands }) =>
          editor.isActive("citacao") ? commands.setNode("paragraph") : commands.setNode("citacao"),
    };
  },
  addKeyboardShortcuts() {
    return { "Mod-Shift-9": () => this.editor.commands.alternarCitacao() };
  },
  addInputRules() {
    return [new InputRule({ find: /^>\s$/, handler: ({ range, chain }) => void chain().deleteRange(range).setNode("citacao").run() })];
  },
});

const atomo = { group: "block", atom: true, draggable: true, selectable: true } as const;

const NoImagem = Node.create({
  name: "imagemPedido",
  ...atomo,
  addAttributes: () => ({ id: { default: "" }, align: { default: "full", rendered: false } }),
  parseHTML: () => [
    { tag: "figure[data-pe-imagem]", getAttrs: (el) => ({ id: (el as HTMLElement).dataset.peImagem ?? "", align: (el as HTMLElement).dataset.align ?? "full" }) },
  ],
  renderHTML: ({ node }) => ["figure", { "data-pe-imagem": node.attrs.id, "data-align": node.attrs.align }],
  addNodeView: () => ReactNodeViewRenderer(NoImagemView),
});

const NoVideo = Node.create({
  name: "video",
  ...atomo,
  addAttributes: () => ({ youtubeId: { default: "" } }),
  parseHTML: () => [{ tag: "div[data-pe-video]", getAttrs: (el) => ({ youtubeId: (el as HTMLElement).dataset.peVideo ?? "" }) }],
  renderHTML: ({ node }) => ["div", { "data-pe-video": node.attrs.youtubeId }],
  addNodeView: () => ReactNodeViewRenderer(NoVideoView),
});

/** Alt+↑ / Alt+↓ move o bloco de 1º nível onde está o cursor (ou o selecionado). */
const MoverBloco = Extension.create({
  name: "moverBloco",
  addCommands() {
    return {
      moverBloco:
        (direcao) =>
        ({ state, tr, dispatch }) => {
          const { selection, doc } = state;
          const idx = selection.$from.index(0);
          const alvo = direcao === "cima" ? idx - 1 : idx + 1;
          if (idx >= doc.childCount || alvo < 0 || alvo >= doc.childCount) return false;
          if (!dispatch) return true;
          const primeiro = Math.min(idx, alvo);
          let inicio = 0;
          for (let i = 0; i < primeiro; i++) inicio += doc.child(i).nodeSize;
          const a = doc.child(primeiro);
          const b = doc.child(primeiro + 1);
          let inicioAtual = 0;
          for (let i = 0; i < idx; i++) inicioAtual += doc.child(i).nodeSize;
          const deslocamento = selection.from - inicioAtual;
          tr.replaceWith(inicio, inicio + a.nodeSize + b.nodeSize, [b, a]);
          const movido = doc.child(idx);
          const novo = direcao === "cima" ? inicio : inicio + b.nodeSize;
          if (movido.isAtom) tr.setSelection(NodeSelection.create(tr.doc, novo));
          else tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(novo + Math.max(deslocamento, 1), novo + movido.nodeSize - 1))));
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },
    };
  },
  addKeyboardShortcuts() {
    return { "Alt-ArrowUp": () => this.editor.commands.moverBloco("cima"), "Alt-ArrowDown": () => this.editor.commands.moverBloco("baixo") };
  },
});

export function extensoes(placeholder: string) {
  return [
    Document,
    Paragraph,
    Text,
    Bold.extend({ excludes: "italic" }),
    Italic.extend({ excludes: "bold" }),
    Link.configure({
      openOnClick: false,
      autolink: false,
      linkOnPaste: false,
      HTMLAttributes: { target: null, rel: null },
      isAllowedUri: (url) => /^https:\/\//i.test(url),
    }).extend({ excludes: "bold italic" }),
    Heading.extend({
      marks: "",
      parseHTML: () => [1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}`, attrs: { level: n < 3 ? 2 : 3 } })),
    }).configure({ levels: [2, 3] }),
    BulletList.extend({ parseHTML: () => [{ tag: "ul" }, { tag: "ol" }] }),
    ListItem.extend({
      content: "paragraph",
      addKeyboardShortcuts() {
        return { Enter: () => this.editor.commands.splitListItem(this.name) };
      },
    }),
    Citacao,
    NoImagem,
    NoVideo,
    MoverBloco,
    UndoRedo,
    Dropcursor.configure({ color: "var(--pe-acc)", width: 2 }),
    Gapcursor,
    TrailingNode.configure({ node: "paragraph" }),
    Placeholder.configure({ placeholder: ({ node }) => (node.type.name === "paragraph" ? placeholder : "") }),
  ];
}
