// Esquema do editor visual: só os nós e marcas que o Block[] sabe guardar. Tudo o que não está aqui (cores, fontes,
// tabelas, imagens coladas de fora) cai fora sozinho ao colar. Plano: docs/editor-visual.md (ED5).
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
import { Desconhecido, Imagem, Video } from "./nos";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorVisual: {
      moverBloco: (direcao: "cima" | "baixo") => ReturnType;
      alternarCitacao: () => ReturnType;
    };
  }
}

/** Citação: um parágrafo só (o site guarda quote como texto). */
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
    return [
      new InputRule({
        find: /^>\s$/,
        handler: ({ range, chain }) => {
          chain().deleteRange(range).setNode("citacao").run();
        },
      }),
    ];
  },
});

/** "Leia também": o rótulo é desenhado pelo CSS; o texto aceita link, negrito e itálico. */
const LeiaTambem = Node.create({
  name: "leiaTambem",
  group: "block",
  content: "inline*",
  marks: "bold italic link",
  parseHTML: () => [{ tag: "p.read-also", priority: 60 }],
  renderHTML: () => ["p", { class: "read-also" }, 0],
});

const atom = { group: "block", atom: true, draggable: true, selectable: true } as const;

const NoImagem = Node.create({
  name: "imagem",
  ...atom,
  addAttributes: () => ({
    src: { default: "" },
    alt: { default: "" },
    credit: { default: null },
    width: { default: null },
    height: { default: null },
    align: { default: null, rendered: false },
    enviando: { default: null, rendered: false },
  }),
  parseHTML: () => [{ tag: "figure[data-ev-imagem]", getAttrs: (el) => JSON.parse((el as HTMLElement).dataset.evImagem || "{}") }],
  renderHTML: ({ node }) => ["figure", { "data-ev-imagem": JSON.stringify({ ...node.attrs, enviando: null }) }],
  addNodeView: () => ReactNodeViewRenderer(Imagem),
});

const NoVideo = Node.create({
  name: "video",
  ...atom,
  addAttributes: () => ({ youtubeId: { default: "" }, title: { default: "Vídeo" } }),
  parseHTML: () => [{ tag: "div[data-ev-video]", getAttrs: (el) => JSON.parse((el as HTMLElement).dataset.evVideo || "{}") }],
  renderHTML: ({ node }) => ["div", { "data-ev-video": JSON.stringify(node.attrs) }],
  addNodeView: () => ReactNodeViewRenderer(Video),
});

const NoDesconhecido = Node.create({
  name: "blocoDesconhecido",
  ...atom,
  addAttributes: () => ({ raw: { default: "{}" } }),
  parseHTML: () => [{ tag: "div[data-ev-bloco]", getAttrs: (el) => ({ raw: (el as HTMLElement).dataset.evBloco || "{}" }) }],
  renderHTML: ({ node }) => ["div", { "data-ev-bloco": node.attrs.raw }],
  addNodeView: () => ReactNodeViewRenderer(Desconhecido),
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
          const idx = selection instanceof NodeSelection && selection.$from.depth === 0 ? selection.$from.index(0) : selection.$from.index(0);
          const alvo = direcao === "cima" ? idx - 1 : idx + 1;
          if (alvo < 0 || alvo >= doc.childCount) return false;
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
          const novoInicio = direcao === "cima" ? inicio : inicio + b.nodeSize;
          if (movido.isAtom) tr.setSelection(NodeSelection.create(tr.doc, novoInicio));
          else tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(novoInicio + Math.max(deslocamento, 1), novoInicio + movido.nodeSize - 1))));
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },
    };
  },
  addKeyboardShortcuts() {
    return {
      "Alt-ArrowUp": () => this.editor.commands.moverBloco("cima"),
      "Alt-ArrowDown": () => this.editor.commands.moverBloco("baixo"),
    };
  },
});

/** Liga o editor às funções da tela (enviar imagem, avisos): os NodeViews acham aqui. */
export interface Ligacoes {
  enviar: (arquivo: File) => Promise<{ src: string; width: number; height: number }>;
  avisar: (msg: string) => void;
  escolherArquivos: (multiplo: boolean) => Promise<File[]>;
}
export const Ligacao = Extension.create<Record<string, never>, { l: Ligacoes | null }>({
  name: "ligacao",
  addStorage: () => ({ l: null }),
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
      autolink: true,
      linkOnPaste: true,
      defaultProtocol: "https",
      HTMLAttributes: { target: null, rel: null },
      isAllowedUri: (url, ctx) => ctx.defaultValidate(url) && (url.startsWith("/") || /^https?:\/\//.test(url)),
    }).extend({ excludes: "bold italic" }),
    Heading.extend({
      marks: "",
      parseHTML() {
        return [
          { tag: "h1", attrs: { level: 2 } },
          { tag: "h2", attrs: { level: 2 } },
          { tag: "h3", attrs: { level: 3 } },
          { tag: "h4", attrs: { level: 3 } },
          { tag: "h5", attrs: { level: 3 } },
          { tag: "h6", attrs: { level: 3 } },
        ];
      },
    }).configure({ levels: [2, 3] }),
    BulletList.extend({
      parseHTML() {
        return [{ tag: "ul" }, { tag: "ol" }];
      },
    }),
    ListItem.extend({
      content: "paragraph",
      addKeyboardShortcuts() {
        return { Enter: () => this.editor.commands.splitListItem(this.name) };
      },
    }),
    Citacao,
    LeiaTambem,
    NoImagem,
    NoVideo,
    NoDesconhecido,
    MoverBloco,
    Ligacao,
    UndoRedo,
    Dropcursor.configure({ color: "#c8ff2e", width: 2 }),
    Gapcursor,
    TrailingNode.configure({ node: "paragraph" }),
    Placeholder.configure({
      placeholder: ({ node }) => (node.type.name === "leiaTambem" ? "Escolha uma matéria" : node.type.name === "paragraph" ? placeholder : ""),
      showOnlyCurrent: true,
      includeChildren: false,
    }),
  ];
}
