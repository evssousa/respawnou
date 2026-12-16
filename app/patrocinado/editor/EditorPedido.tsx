// Editor do texto da matéria paga, no link do cliente (carregado com lazy; nenhuma página pública baixa o Tiptap).
// A barra segue a do editor de Posts do painel. Entra e sai texto com marcas. Núcleo, igual nos sites (cores em tema.ts).
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ENCURTADORES } from "../config";
import { linksDoTexto } from "../formato";
import { contarPalavras } from "../precos";
import { docParaTexto, idDoYoutube, textoParaDoc, videoDoDoc, type Doc } from "./converter";
import "./editor.css";
import { extensoes } from "./extensoes";
import { Icone, type NomeIcone } from "./icones";
import { ImagensPedido, type ImagemDoEditor } from "./nos";
import { TEMA } from "./tema";

export interface Limites {
  minPalavras: number;
  maxPalavras: number;
  maxImagens: number;
  maxLinks: number;
}
export interface EditorPedidoRef {
  inserirImagem(id: string): void;
  tirarImagem(id: string): void;
}
export interface EditorPedidoProps {
  textoInicial: string;
  videoInicial: string | null;
  imagens: ImagemDoEditor[];
  limites: Limites;
  /** Links do campo antigo que não entraram no texto (contam no limite). */
  linksFora: number;
  aoMudar(texto: string, videoId: string): void;
  aoEnviarImagem(f: File): void;
  enviandoImagens: number;
  erroImagem?: string;
  previa: ReactNode | null;
  aoPrevia(): void;
}

const PLACEHOLDER = "Escreva a matéria aqui. Use os botões acima para títulos, negrito, listas, links, imagens e vídeo.";
const TIPOS_ARQUIVO = "image/jpeg,image/png,image/webp";

const doc = (e: Editor) => e.getJSON() as unknown as Doc;

/** Posição logo depois do bloco de 1º nível onde está o cursor. */
function depoisDoBloco(editor: Editor) {
  const { doc: d, selection } = editor.state;
  const idx = Math.min(selection.$from.index(0), d.childCount - 1);
  let pos = 0;
  for (let i = 0; i <= idx; i++) pos += d.child(i).nodeSize;
  return pos;
}

function inserirBloco(editor: Editor, no: { type: string; attrs: Record<string, string> }) {
  // Num parágrafo vazio o bloco entra no lugar dele; senão, logo depois do bloco atual.
  const { $from } = editor.state.selection;
  const vazio = $from.depth === 1 && $from.parent.type.name === "paragraph" && $from.parent.content.size === 0;
  if (vazio) editor.chain().focus().insertContent(no).run();
  else editor.chain().focus().insertContentAt(depoisDoBloco(editor), no).run();
}

function temImagem(editor: Editor, id: string) {
  let achou = false;
  editor.state.doc.forEach((n) => {
    if (n.type.name === "imagemPedido" && n.attrs.id === id) achou = true;
  });
  return achou;
}

const limparColado = (html: string) =>
  html
    .replace(/<b(\s[^>]*?id="docs-internal-guid-[^"]*"[^>]*)?>([\s\S]*?)<\/b>/gi, (_m, _a, dentro) => dentro)
    .replace(/<(b|strong)(\s[^>]*?)?style="[^"]*font-weight\s*:\s*(?:normal|400)[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, _a, dentro) => dentro)
    .replace(/<\/?(?:font|o:p|a|iframe|figure|img)\b[^>]*>/gi, "")
    .replace(/\sstyle="[^"]*"/gi, "")
    .replace(/\sclass="[^"]*"/gi, "");

/** Enter num campo de painel não pode enviar o pedido. */
const teclasPainel = (aplicar: () => void, fechar: () => void) => (e: KeyboardEvent) => {
  if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
    e.preventDefault();
    aplicar();
  } else if (e.key === "Escape") {
    e.preventDefault();
    fechar();
  }
};

const EditorPedido = forwardRef<EditorPedidoRef, EditorPedidoProps>(function EditorPedido(props, ref) {
  const { textoInicial, videoInicial, imagens, limites, linksFora, enviandoImagens, erroImagem, previa } = props;
  const [painel, setPainel] = useState<null | "link" | "imagem" | "video">(null);
  const [mais, setMais] = useState(false);
  const [aviso, setAviso] = useState("");
  const [texto, setTexto] = useState(textoInicial);
  const atual = useRef(props);
  atual.current = props;
  const editorRef = useRef<Editor | null>(null);
  // "Enviar imagem" pelo editor: a próxima imagem que chegar entra onde o cursor está.
  const espera = useRef<Set<string> | null>(null);

  const avisar = (m: string) => {
    setAviso(m);
    setTimeout(() => setAviso((a) => (a === m ? "" : a)), 6000);
  };
  const enviar = (f: File) => {
    const a = atual.current;
    if (a.imagens.length + a.enviandoImagens >= a.limites.maxImagens) return avisar(`Seu pacote permite ${a.limites.maxImagens} imagens (a capa conta).`);
    if (a.imagens.length) espera.current = new Set(a.imagens.map((i) => i.id));
    a.aoEnviarImagem(f);
  };
  const imagemColada = (files: File[]) => {
    const f = files.find((x) => x.type.startsWith("image/"));
    if (f) enviar(f);
    return Boolean(f);
  };

  const editor = useEditor({
    extensions: useMemo(() => extensoes(PLACEHOLDER), []),
    content: textoParaDoc(textoInicial, videoInicial) as unknown as Record<string, unknown>,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { class: `${TEMA.folha} pe-folha`, "aria-label": "Texto da matéria", "aria-multiline": "true", role: "textbox" },
      transformPastedHTML: (html) => {
        if (/<(a\s[^>]*href|img)\b/i.test(html))
          avisar(`Os links e imagens colados foram tirados. Use os botões Link e Imagem (seu pacote permite ${atual.current.limites.maxLinks} link(s)).`);
        return limparColado(html);
      },
      handlePaste: (_view, event) => {
        const ed = editorRef.current;
        const dt = event.clipboardData;
        if (!ed) return false;
        if (imagemColada([...(dt?.files ?? [])])) return true;
        const t = dt?.getData("text/plain")?.trim() ?? "";
        const yt = /^\S+$/.test(t) ? idDoYoutube(t) : null;
        if (yt && ed.state.selection.$from.parent.content.size === 0 && !videoDoDoc(doc(ed))) {
          inserirBloco(ed, { type: "video", attrs: { youtubeId: yt } });
          return true;
        }
        return false;
      },
      handleDrop: (_view, event, _slice, moved) => {
        if (moved || !imagemColada([...(event.dataTransfer?.files ?? [])])) return false;
        event.preventDefault();
        return true;
      },
      handleKeyDown: (_view, e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          setPainel("link");
          return true;
        }
        if (e.key === "Escape") setPainel(null);
        return false;
      },
    },
    onUpdate: ({ editor: e }) => {
      const d = doc(e);
      const t = docParaTexto(d);
      setTexto(t);
      atual.current.aoMudar(t, videoDoDoc(d));
    },
  });
  editorRef.current = editor;

  useImperativeHandle(
    ref,
    () => ({
      inserirImagem(id) {
        const e = editorRef.current;
        if (e && !temImagem(e, id)) inserirBloco(e, { type: "imagemPedido", attrs: { id } });
      },
      tirarImagem(id) {
        const e = editorRef.current;
        if (!e) return;
        const posicoes: number[] = [];
        e.state.doc.forEach((n, pos) => {
          if (n.type.name === "imagemPedido" && n.attrs.id === id) posicoes.push(pos);
        });
        let tr = e.state.tr;
        for (const pos of posicoes.reverse()) tr = tr.delete(pos, pos + 1);
        if (posicoes.length) e.view.dispatch(tr);
      },
    }),
    [],
  );

  const chaveImagens = imagens.map((i) => i.id).join(",");
  useEffect(() => {
    const antes = espera.current;
    if (!antes || !editor) return;
    const nova = imagens.find((i) => !antes.has(i.id) && !i.capa);
    if (!nova) return;
    espera.current = null;
    if (!temImagem(editor, nova.id)) inserirBloco(editor, { type: "imagemPedido", attrs: { id: nova.id } });
  }, [chaveImagens, editor]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (erroImagem) espera.current = null;
  }, [erroImagem]);

  if (!editor) return null;

  const palavras = contarPalavras(texto);
  const links = linksDoTexto(texto).length + linksFora;
  const foraDoTexto = imagens.filter((i) => !i.capa && !temImagem(editor, i.id)).length;
  const fechar = () => {
    setPainel(null);
    editor.commands.focus();
  };

  return (
    <ImagensPedido.Provider value={imagens}>
      <div className={TEMA.caixa} style={TEMA.vars}>
        <Barra
          editor={editor}
          painel={painel}
          abrir={(p) => setPainel((x) => (x === p ? null : p))}
          mais={mais}
          setMais={setMais}
          emPrevia={previa != null}
          aoPrevia={() => (setPainel(null), props.aoPrevia())}
        />
        {previa != null ? (
          <div className="p-4 sm:p-6">{previa}</div>
        ) : (
          <>
            {painel === "link" && <PainelLink editor={editor} fechar={fechar} usados={links} max={limites.maxLinks} />}
            {painel === "video" && <PainelVideo editor={editor} fechar={fechar} />}
            {painel === "imagem" && (
              <PainelImagem editor={editor} fechar={fechar} imagens={imagens} max={limites.maxImagens} enviando={enviandoImagens} erro={erroImagem} enviar={enviar} />
            )}
            {!painel && <FaixaLink editor={editor} editar={() => setPainel("link")} />}
          </>
        )}
        {/* A folha fica montada durante a prévia para não perder o cursor nem o histórico. */}
        <div className={previa != null ? "hidden" : ""}>
          <EditorContent editor={editor} />
        </div>
        {aviso && (
          <p aria-live="polite" className={TEMA.aviso}>
            {aviso}
          </p>
        )}
        <div className={TEMA.status}>
          <span aria-live="polite" className={palavras >= limites.minPalavras && palavras <= limites.maxPalavras ? TEMA.ok : TEMA.alerta}>
            {palavras} / {limites.maxPalavras} palavras
            {palavras < limites.minPalavras ? ` · mínimo ${limites.minPalavras}` : palavras > limites.maxPalavras ? " · acima do limite" : ""}
          </span>
          <span className={imagens.length <= limites.maxImagens ? TEMA.ok : TEMA.alerta}>
            {imagens.length} / {limites.maxImagens} imagens
          </span>
          <span className={links <= limites.maxLinks ? TEMA.ok : TEMA.alerta}>
            {links} / {limites.maxLinks} links
          </span>
          {videoDoDoc(doc(editor)) && <span className={TEMA.ok}>vídeo</span>}
          {foraDoTexto > 0 && <span>{foraDoTexto === 1 ? "1 imagem vai entrar sozinha no texto" : `${foraDoTexto} imagens vão entrar sozinhas no texto`}</span>}
        </div>
      </div>
    </ImagensPedido.Provider>
  );
});

export default EditorPedido;

// ───────────── Barra ─────────────

function Barra({
  editor,
  painel,
  abrir,
  mais,
  setMais,
  emPrevia,
  aoPrevia,
}: {
  editor: Editor;
  painel: string | null;
  abrir(p: "link" | "imagem" | "video"): void;
  mais: boolean;
  setMais(v: boolean): void;
  emPrevia: boolean;
  aoPrevia(): void;
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      link: e.isActive("link"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      lista: e.isActive("bulletList"),
      citacao: e.isActive("citacao"),
      titulo: e.isActive("heading"),
      atomo: "node" in e.state.selection,
      desfazer: e.can().undo(),
      refazer: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();
  const semTexto = s.titulo || s.atomo;
  const b = (titulo: string, icone: NomeIcone, onClick: () => void, o: { ativo?: boolean; desligado?: boolean; extra?: boolean } = {}) => (
    <button
      type="button"
      className={`${TEMA.botao(Boolean(o.ativo))} ${o.extra && !mais ? "max-sm:hidden" : ""}`}
      title={titulo}
      aria-label={titulo}
      aria-pressed={o.ativo}
      disabled={o.desligado || (emPrevia && icone !== "desfazer")}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icone n={icone} />
    </button>
  );
  const sep = <span aria-hidden className={TEMA.divisor} />;
  const setas = (e: KeyboardEvent<HTMLDivElement>) => {
    const bts = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")].filter((x) => x.offsetParent);
    const i = bts.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowRight") bts[(i + 1) % bts.length]?.focus();
    else if (e.key === "ArrowLeft") bts[(i - 1 + bts.length) % bts.length]?.focus();
    else if (e.key === "Escape") editor.commands.focus();
    else return;
    e.preventDefault();
  };
  return (
    <div role="toolbar" aria-label="Formatação do texto" onKeyDown={setas} className={TEMA.barra}>
      {b("Desfazer (Ctrl+Z)", "desfazer", () => c().undo().run(), { desligado: !s.desfazer })}
      {b("Refazer (Ctrl+Shift+Z)", "refazer", () => c().redo().run(), { desligado: !s.refazer, extra: true })}
      {sep}
      {b("Título", "h2", () => c().toggleHeading({ level: 2 }).run(), { ativo: s.h2 })}
      {b("Subtítulo", "h3", () => c().toggleHeading({ level: 3 }).run(), { ativo: s.h3, extra: true })}
      {sep}
      {b("Negrito (Ctrl+B)", "negrito", () => c().toggleBold().run(), { ativo: s.bold, desligado: semTexto || s.link })}
      {b("Itálico (Ctrl+I)", "italico", () => c().toggleItalic().run(), { ativo: s.italic, desligado: semTexto || s.link })}
      {sep}
      {b("Lista", "lista", () => c().toggleBulletList().run(), { ativo: s.lista })}
      {b("Citação", "citacao", () => c().alternarCitacao().run(), { ativo: s.citacao, extra: true })}
      {sep}
      {b("Link (Ctrl+K)", "link", () => abrir("link"), { ativo: s.link || painel === "link", desligado: semTexto })}
      {b("Imagem no texto", "imagem", () => abrir("imagem"), { ativo: painel === "imagem" })}
      {b("Vídeo do YouTube", "video", () => abrir("video"), { ativo: painel === "video", extra: true })}
      <button type="button" className={`${TEMA.botao(mais)} sm:hidden`} title="Mais" aria-label="Mais" aria-pressed={mais} disabled={emPrevia} onClick={() => setMais(!mais)}>
        <Icone n="mais" />
      </button>
      <button type="button" className={TEMA.previa(emPrevia)} aria-pressed={emPrevia} title={emPrevia ? "Voltar a editar" : "Ver como fica"} onClick={aoPrevia}>
        <Icone n="olho" />
        {emPrevia ? "Editar" : "Prévia"}
      </button>
    </div>
  );
}

// ───────────── Painéis ─────────────

const hrefAtual = (editor: Editor) => (editor.getAttributes("link").href as string | undefined) ?? "";

function Cabeca({ rotulo, fechar }: { rotulo: string; fechar(): void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={TEMA.rotuloPainel}>{rotulo}</span>
      <button type="button" className={TEMA.botao(false)} aria-label="Fechar" onClick={fechar}>
        <Icone n="fechar" />
      </button>
    </div>
  );
}

function PainelLink({ editor, fechar, usados, max }: { editor: Editor; fechar(): void; usados: number; max: number }) {
  const noLink = editor.isActive("link");
  const semSelecao = editor.state.selection.empty && !noLink;
  const [url, setUrl] = useState(hrefAtual(editor));
  const [rotulo, setRotulo] = useState("");
  const [erro, setErro] = useState("");
  let dominio = "";
  try {
    dominio = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    /* endereço ainda incompleto */
  }

  function aplicar() {
    const endereco = url.trim();
    if (!/^https:\/\/[^\s/$.?#][^\s]*$/i.test(endereco)) return setErro("Use um endereço completo que comece com https://");
    const { from, to } = editor.state.selection;
    const texto = semSelecao ? rotulo.trim() || endereco.replace(/^https:\/\/(www\.)?/i, "").split("/")[0] : editor.state.doc.textBetween(from, to);
    if (!noLink && linksDoTexto(docParaTexto(doc(editor))).some((l) => l.label === texto)) return setErro("Use um texto diferente para cada link.");
    if (semSelecao) editor.chain().focus().insertContent({ type: "text", text: texto, marks: [{ type: "link", attrs: { href: endereco } }] }).run();
    else editor.chain().focus().extendMarkRange("link").unsetBold().unsetItalic().setLink({ href: endereco }).run();
    fechar();
  }

  if (!noLink && usados >= max)
    return (
      <div className={TEMA.painel}>
        <Cabeca rotulo="Link" fechar={fechar} />
        <p className={`text-sm ${TEMA.alerta}`}>
          Seu pacote permite {max} {max === 1 ? "link e ele já está" : "links e eles já estão"} no texto. Tire um link ou escolha a Matéria maior.
        </p>
      </div>
    );
  return (
    <div className={TEMA.painel} onKeyDown={teclasPainel(aplicar, fechar)}>
      <Cabeca rotulo="Link" fechar={fechar} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <input autoFocus type="text" inputMode="url" aria-label="Endereço" placeholder="https://..." value={url} onChange={(e) => (setUrl(e.target.value), setErro(""))} className={TEMA.campo} />
        {semSelecao && (
          <input aria-label="Texto do link" placeholder="Texto do link" maxLength={60} value={rotulo} onChange={(e) => (setRotulo(e.target.value), setErro(""))} className={TEMA.campo} />
        )}
        <button type="button" className={TEMA.acao} onClick={aplicar}>
          Aplicar
        </button>
        {noLink && (
          <button type="button" className={TEMA.acaoSec} onClick={() => (editor.chain().focus().extendMarkRange("link").unsetLink().run(), fechar())}>
            Tirar link
          </button>
        )}
      </div>
      {erro && (
        <p role="alert" className={`text-xs ${TEMA.alerta}`}>
          {erro}
        </p>
      )}
      {ENCURTADORES.includes(dominio) && <p className={`text-xs ${TEMA.alerta}`}>Links encurtados costumam ser recusados na análise. Use o endereço final.</p>}
      <p className={TEMA.dica}>Todo link entra marcado como publicidade (patrocinado) para o Google.</p>
    </div>
  );
}

function FaixaLink({ editor, editar }: { editor: Editor; editar(): void }) {
  const href = useEditorState({ editor, selector: ({ editor: e }) => (e.isActive("link") ? hrefAtual(e) : "") });
  if (!href) return null;
  return (
    <div className={TEMA.faixaLink}>
      <span className={TEMA.dica}>LINK</span>
      <span className="max-w-[40ch] truncate">{href}</span>
      <span className="ml-auto flex items-center gap-1">
        <button type="button" className={TEMA.acaoSec} onClick={editar}>
          Editar
        </button>
        <button type="button" className={`${TEMA.acaoSec} ${TEMA.alerta}`} onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}>
          Tirar
        </button>
        <a href={href} target="_blank" rel="noopener noreferrer" className={TEMA.botao(false)} aria-label="Abrir o link">
          <Icone n="abrir" />
        </a>
      </span>
    </div>
  );
}

function PainelImagem({
  editor,
  fechar,
  imagens,
  max,
  enviando,
  erro,
  enviar,
}: {
  editor: Editor;
  fechar(): void;
  imagens: ImagemDoEditor[];
  max: number;
  enviando: number;
  erro?: string;
  enviar(f: File): void;
}) {
  return (
    <div className={TEMA.painel} onKeyDown={teclasPainel(() => {}, fechar)}>
      <Cabeca rotulo="Imagem no texto" fechar={fechar} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {imagens
          .filter((i) => !i.capa)
          .map((img, i) => {
            const usada = temImagem(editor, img.id);
            return (
              <button key={img.id} type="button" disabled={usada} className={TEMA.miniatura} onClick={() => (inserirBloco(editor, { type: "imagemPedido", attrs: { id: img.id } }), fechar())}>
                <img src={img.src} alt={`Imagem ${i + 2}`} className="aspect-video w-full object-cover" />
                <span className={TEMA.selo}>{i + 2}</span>
                <span className="block px-2 py-1.5 text-xs font-semibold">{usada ? "Já está no texto" : "Inserir aqui"}</span>
              </button>
            );
          })}
        {imagens.length >= max ? (
          <p className={`col-span-2 self-center ${TEMA.dica}`}>
            Limite do pacote: {max} imagens (a capa conta). Remova uma na seção 03 ou escolha a Matéria maior.
          </p>
        ) : (
          <label className={`${TEMA.miniatura} flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 !border-dashed p-2 text-center text-xs font-semibold`}>
            <Icone n={enviando ? "carregando" : "enviar"} className={enviando ? "size-5 animate-spin motion-reduce:animate-none" : "size-5"} />
            {enviando ? "Enviando…" : imagens.length ? "Enviar imagem" : "Enviar imagem · a 1ª vira a capa"}
            <input
              type="file"
              accept={TIPOS_ARQUIVO}
              className="sr-only"
              disabled={enviando > 0}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) enviar(f);
              }}
            />
          </label>
        )}
      </div>
      {erro && (
        <p role="alert" className={`text-xs ${TEMA.alerta}`}>
          {erro}
        </p>
      )}
      <p className={TEMA.dica}>A capa aparece no topo da matéria e não entra no meio do texto.</p>
    </div>
  );
}

function PainelVideo({ editor, fechar }: { editor: Editor; fechar(): void }) {
  const [url, setUrl] = useState("");
  const [erro, setErro] = useState("");
  const jaTem = Boolean(videoDoDoc(doc(editor)));
  const inserir = () => {
    const id = idDoYoutube(url);
    if (!id) return setErro("Isso não parece um link do YouTube.");
    inserirBloco(editor, { type: "video", attrs: { youtubeId: id } });
    fechar();
  };
  return (
    <div className={TEMA.painel} onKeyDown={teclasPainel(inserir, fechar)}>
      <Cabeca rotulo="Vídeo do YouTube" fechar={fechar} />
      {jaTem ? (
        <p className={TEMA.dica}>Já há um vídeo no texto. Tire o atual para trocar.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input autoFocus type="text" inputMode="url" aria-label="Link do YouTube" placeholder="https://www.youtube.com/watch?v=..." value={url} onChange={(e) => (setUrl(e.target.value), setErro(""))} className={TEMA.campo} />
            <button type="button" className={TEMA.acao} onClick={inserir}>
              Inserir
            </button>
          </div>
          {erro && (
            <p role="alert" className={`text-xs ${TEMA.alerta}`}>
              {erro}
            </p>
          )}
        </>
      )}
    </div>
  );
}
