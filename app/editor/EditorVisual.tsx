// Editor visual do corpo (carregado com lazy só no painel; nunca no SSR nem para o leitor). Plano: docs/editor-visual.md.
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { inputCls } from "~/components/admin-ui";
import { textToBlocks } from "~/lib/admin/body-text";
import { LINK } from "~/lib/rich-text";
import type { Block } from "~/lib/types";
import { limparHtml, normalizarHref, pareceMarkdown } from "./colar";
import { ROTA_BUSCA, SITE_URL } from "./config";
import { blocosParaDoc, docParaBlocos, idDoYoutube, palavrasDosBlocos, type Doc } from "./converter";
import "./editor.css";
import { extensoes, type Ligacoes } from "./extensoes";
import { Icone } from "./icones";
import { checarArquivo, enviarImagem, escolherArquivos } from "./upload";

export interface EditorVisualRef {
  obterBlocos(): Block[];
}
interface Props {
  inicial: Block[];
  nomeUpload: string;
  aoMudar(b: Block[]): void;
  aoStatus(s: { enviando: number }): void;
  aoSalvar(): void;
}

const PLACEHOLDER = "Comece a escrever. Dá para colar do Google Docs, do Word ou de um site: negrito, itálico, links, títulos e listas vêm junto.";

/** Posição logo depois do bloco de 1º nível onde está o cursor. */
function depoisDoBloco(editor: Editor) {
  const { doc, selection } = editor.state;
  const idx = Math.min(selection.$from.index(0), doc.childCount - 1);
  let pos = 0;
  for (let i = 0; i <= idx; i++) pos += doc.child(i).nodeSize;
  return pos;
}

const EditorVisual = forwardRef<EditorVisualRef, Props>(function EditorVisual({ inicial, nomeUpload, aoMudar, aoStatus, aoSalvar }, ref) {
  const [aviso, setAviso] = useState<string | null>(null);
  const [blocos, setBlocos] = useState<Block[]>(inicial);
  const [painel, setPainel] = useState<null | { modo: "link" | "leia" | "video" }>(null);
  const avisar = (m: string) => {
    setAviso(m);
    setTimeout(() => setAviso((a) => (a === m ? null : a)), 6000);
  };
  const props = useRef({ aoMudar, aoStatus, aoSalvar, nomeUpload });
  props.current = { aoMudar, aoStatus, aoSalvar, nomeUpload };
  const editorRef = useRef<Editor | null>(null);

  async function inserirImagens(files: File[], pos?: number) {
    const ed = editorRef.current;
    if (!ed) return;
    const validos = files.filter((f) => {
      const e = checarArquivo(f);
      if (e) avisar(e);
      return !e;
    });
    if (!validos.length) return;
    const itens = validos.map((f, i) => ({ f, id: `up-${Date.now()}-${i}`, url: URL.createObjectURL(f) }));
    ed.chain()
      .focus()
      .insertContentAt(
        pos ?? depoisDoBloco(ed),
        itens.map((x) => ({ type: "imagem", attrs: { src: x.url, alt: "", credit: "Imagem: ", enviando: x.id } })),
      )
      .run();
    for (const x of itens) {
      const achar = () => {
        let p = -1;
        editorRef.current?.state.doc.descendants((n, at) => {
          if (n.type.name === "imagem" && n.attrs.enviando === x.id) p = at;
        });
        return p;
      };
      try {
        const r = await enviarImagem(x.f, props.current.nomeUpload);
        const p = achar();
        const e = editorRef.current;
        if (p >= 0 && e) {
          const no = e.state.doc.nodeAt(p)!;
          e.view.dispatch(e.state.tr.setNodeMarkup(p, undefined, { ...no.attrs, src: r.src, width: r.width, height: r.height, enviando: null }));
        }
      } catch (err) {
        const p = achar();
        const e = editorRef.current;
        if (p >= 0 && e) e.view.dispatch(e.state.tr.delete(p, p + e.state.doc.nodeAt(p)!.nodeSize));
        avisar(`Não deu para enviar a imagem: ${(err as Error).message}`);
      }
      URL.revokeObjectURL(x.url);
    }
  }

  const editor = useEditor({
    extensions: useMemo(() => extensoes(PLACEHOLDER), []),
    content: blocosParaDoc(inicial) as unknown as Record<string, unknown>,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        class: "article-body ev-folha mx-auto max-w-[720px] min-h-[60vh]",
        "aria-label": "Corpo da matéria",
        "aria-multiline": "true",
        role: "textbox",
      },
      transformPastedHTML: (html) => {
        const r = limparHtml(html);
        if (r.imagens) avisar(`${r.imagens} ${r.imagens === 1 ? "imagem colada foi ignorada" : "imagens coladas foram ignoradas"}: envie pelo botão IMAGEM.`);
        return r.html;
      },
      handlePaste: (_view, event) => {
        const ed = editorRef.current;
        if (!ed) return false;
        const dt = event.clipboardData;
        const arquivos = [...(dt?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (arquivos.length) {
          void inserirImagens(arquivos);
          return true;
        }
        if (dt?.types.includes("text/html")) return false;
        const t = dt?.getData("text/plain") ?? "";
        const yt = idDoYoutube(t);
        if (yt && /^\S+$/.test(t.trim()) && ed.state.selection.$from.parent.content.size === 0) {
          ed.chain().focus().insertContent({ type: "video", attrs: { youtubeId: yt, title: "Vídeo" } }).run();
          return true;
        }
        if (pareceMarkdown(t)) {
          ed.chain().focus().insertContent(blocosParaDoc(textToBlocks(t)).content as unknown as Record<string, unknown>[]).run();
          return true;
        }
        return false;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const arquivos = [...(event.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (!arquivos.length) return false;
        event.preventDefault();
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        let pos: number | undefined;
        if (coords) {
          const $p = view.state.doc.resolve(coords.pos);
          pos = $p.depth ? $p.before(1) : coords.pos;
        }
        void inserirImagens(arquivos, pos);
        return true;
      },
      handleKeyDown: (_view, e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          props.current.aoSalvar();
          return true;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          setPainel({ modo: "link" });
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => {
      const b = docParaBlocos(e.getJSON() as unknown as Doc);
      setBlocos(b);
      props.current.aoMudar(b);
      let enviando = 0;
      e.state.doc.descendants((n) => {
        if (n.type.name === "imagem" && n.attrs.enviando) enviando++;
      });
      props.current.aoStatus({ enviando });
    },
  });

  useEffect(() => {
    editorRef.current = editor;
    if (!editor) return;
    const l: Ligacoes = { enviar: (f) => enviarImagem(f, props.current.nomeUpload), avisar, escolherArquivos };
    (editor.storage as unknown as { ligacao: { l: Ligacoes | null } }).ligacao.l = l;
  }, [editor]);

  useImperativeHandle(ref, () => ({ obterBlocos: () => (editorRef.current ? docParaBlocos(editorRef.current.getJSON() as unknown as Doc) : blocos) }), [blocos]);

  if (!editor) return null;

  return (
    <div className="border border-line-soft bg-ink transition-colors focus-within:border-acc">
      <Barra
        editor={editor}
        abrir={(modo) => setPainel({ modo })}
        inserirImagens={async () => inserirImagens(await escolherArquivos(true))}
        inserirLeia={() => {
          editor.chain().focus().insertContentAt(depoisDoBloco(editor), { type: "leiaTambem" }).run();
          setPainel({ modo: "leia" });
        }}
      />
      {painel?.modo === "video" ? (
        <PainelVideo editor={editor} fechar={() => setPainel(null)} avisar={avisar} />
      ) : painel ? (
        <PainelLink editor={editor} modo={painel.modo} fechar={() => setPainel(null)} avisar={avisar} />
      ) : (
        <LinhaLink editor={editor} editar={() => setPainel({ modo: "link" })} />
      )}
      <div className="px-4 py-5 sm:px-8 sm:py-10">
        <EditorContent editor={editor} />
      </div>
      {aviso && (
        <p aria-live="polite" className="border-t border-line bg-ink-2 px-3 py-2 text-sm text-warn">
          {aviso}
        </p>
      )}
      <BarraStatus blocos={blocos} />
    </div>
  );
});

export default EditorVisual;

// ───────────── Barra de ferramentas ─────────────

const btn =
  "inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 border border-transparent px-2 font-mono text-[11px] font-bold uppercase text-paper transition-colors duration-100 hover:border-acc hover:text-acc aria-pressed:bg-acc aria-pressed:text-ink disabled:pointer-events-none disabled:opacity-35 sm:h-9 sm:min-w-9";
const sep = <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line-soft" />;

function B({ rotulo, titulo, ativo, desligado, onClick, children }: { rotulo?: string; titulo: string; ativo?: boolean; desligado?: boolean; onClick(): void; children?: ReactNode }) {
  return (
    <button
      type="button"
      className={btn}
      title={titulo}
      aria-label={titulo}
      aria-pressed={ativo === undefined ? undefined : ativo}
      disabled={desligado}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
      {rotulo && <span className="hidden sm:inline">{rotulo}</span>}
    </button>
  );
}

function Barra({ editor, abrir, inserirImagens, inserirLeia }: { editor: Editor; abrir(m: "link" | "video"): void; inserirImagens(): void; inserirLeia(): void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      link: e.isActive("link"),
      p: e.isActive("paragraph"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      lista: e.isActive("bulletList"),
      citacao: e.isActive("citacao"),
      titulo: e.isActive("heading"),
      atom: "node" in e.state.selection,
      desfazer: e.can().undo(),
      refazer: e.can().redo(),
    }),
  });
  if (!s) return null;
  const c = () => editor.chain().focus();
  const semTexto = s.titulo || s.atom;
  const teclas = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const bts = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const i = bts.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "ArrowRight") bts[(i + 1) % bts.length]?.focus();
    else if (e.key === "ArrowLeft") bts[(i - 1 + bts.length) % bts.length]?.focus();
    else if (e.key === "Escape") editor.commands.focus();
    else return;
    e.preventDefault();
  };
  return (
    <div
      role="toolbar"
      aria-label="Formatação do corpo"
      onKeyDown={teclas}
      className="ev-barra sticky top-0 z-20 flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-line bg-ink-2 px-2 py-1.5 lg:flex-wrap"
    >
      <B titulo="Desfazer (Ctrl+Z)" desligado={!s.desfazer} onClick={() => c().undo().run()}>
        <Icone n="desfazer" />
      </B>
      <B titulo="Refazer (Ctrl+Shift+Z)" desligado={!s.refazer} onClick={() => c().redo().run()}>
        <Icone n="refazer" />
      </B>
      {sep}
      <B titulo="Parágrafo (Ctrl+Alt+0)" ativo={s.p} onClick={() => c().setParagraph().run()}>
        ¶
      </B>
      <B titulo="Intertítulo (Ctrl+Alt+2)" ativo={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}>
        H2
      </B>
      <B titulo="Subtítulo (Ctrl+Alt+3)" ativo={s.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}>
        H3
      </B>
      {sep}
      <B titulo="Negrito (Ctrl+B)" ativo={s.bold} desligado={semTexto || s.link} onClick={() => c().toggleBold().run()}>
        <b className="font-sans text-sm">B</b>
      </B>
      <B titulo="Itálico (Ctrl+I)" ativo={s.italic} desligado={semTexto || s.link} onClick={() => c().toggleItalic().run()}>
        <i className="font-serif text-sm">I</i>
      </B>
      <B titulo="Link (Ctrl+K)" rotulo="Link" ativo={s.link} desligado={semTexto} onClick={() => abrir("link")}>
        <Icone n="link" />
      </B>
      {sep}
      <B titulo="Lista (Ctrl+Shift+8)" rotulo="Lista" ativo={s.lista} onClick={() => c().toggleBulletList().run()}>
        <Icone n="lista" />
      </B>
      <B titulo="Citação (Ctrl+Shift+9)" rotulo="Citação" ativo={s.citacao} onClick={() => c().alternarCitacao().run()}>
        <span className="font-display text-base">“</span>
      </B>
      {sep}
      <B titulo="Inserir imagem" rotulo="Imagem" onClick={inserirImagens}>
        <Icone n="imagem" />
      </B>
      <B titulo="Inserir vídeo do YouTube" rotulo="Vídeo" onClick={() => abrir("video")}>
        <Icone n="video" />
      </B>
      <B titulo="Inserir “Leia também”" rotulo="Leia também" onClick={inserirLeia}>
        <span>&gt;</span>
      </B>
    </div>
  );
}

// ───────────── Links ─────────────

function hrefAtual(editor: Editor): string {
  return (editor.getAttributes("link").href as string) ?? "";
}

function LinhaLink({ editor, editar }: { editor: Editor; editar(): void }) {
  const href = useEditorState({ editor, selector: ({ editor: e }) => (e.isActive("link") ? hrefAtual(e) : "") });
  if (!href) return null;
  const interno = href.startsWith("/");
  const valido = interno || href.startsWith("https://");
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-ink-3 px-3 py-2 font-mono text-[11px]">
      <span className="text-muted">LINK</span>
      <span className="max-w-[40ch] truncate text-paper">{href}</span>
      <span className={interno ? "text-acc" : "text-muted"}>{interno ? "INTERNO" : "EXTERNO"}</span>
      {!valido && <span className="text-warn">ESTE LINK NÃO APARECE NO SITE · USE https:// OU UM ENDEREÇO DO SITE</span>}
      <span className="ml-auto flex gap-3">
        <button type="button" className="font-bold text-paper hover:text-acc" onClick={editar}>
          EDITAR
        </button>
        <button type="button" className="font-bold text-warn" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}>
          REMOVER
        </button>
        <a href={interno ? `${SITE_URL}${href}` : href} target="_blank" rel="noopener noreferrer" className="font-bold text-paper hover:text-acc">
          ABRIR ↗
        </a>
      </span>
    </div>
  );
}

function PainelLink({ editor, modo, fechar, avisar }: { editor: Editor; modo: "link" | "leia"; fechar(): void; avisar(m: string): void }) {
  const [valor, setValor] = useState(modo === "link" ? hrefAtual(editor) : "");
  const [res, setRes] = useState<{ titulo: string; url: string }[] | null>(null);
  const [estado, setEstado] = useState<"" | "buscando" | "erro">("");
  const [ativo, setAtivo] = useState(0);
  const jaLink = editor.isActive("link");
  const busca = !/^(https?:|\/)/i.test(valor.trim()) && valor.trim().length >= 3 && !/\.[a-z]{2,}(\/|$)/i.test(valor.trim());

  useEffect(() => {
    if (!busca) {
      setRes(null);
      return;
    }
    setEstado("buscando");
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`${ROTA_BUSCA}?q=${encodeURIComponent(valor.trim())}`);
        const j = (await r.json()) as { itens: { titulo: string; url: string }[] };
        setRes(j.itens);
        setAtivo(0);
        setEstado("");
      } catch {
        setEstado("erro");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [valor, busca]);

  function aplicar(href: string, titulo?: string) {
    const n = normalizarHref(href);
    if (!n) {
      if (!href.trim()) {
        editor.chain().focus().extendMarkRange("link").unsetLink().run();
        fechar();
      } else avisar("Esse endereço não é aceito (use https:// ou um endereço do site).");
      return;
    }
    if (n.aviso) avisar(n.aviso);
    const vazio = editor.state.selection.empty && !editor.isActive("link");
    if (vazio) {
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text: titulo ?? href, marks: [{ type: "link", attrs: { href: n.href } }] })
        .run();
    } else editor.chain().focus().extendMarkRange("link").setLink({ href: n.href }).run();
    fechar();
  }

  return (
    <div className="flex flex-col gap-2 border-b border-line bg-ink-3 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] text-muted">{modo === "leia" ? "LEIA TAMBÉM" : "LINK"}</span>
        <input
          autoFocus
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (busca && res?.[ativo]) aplicar(res[ativo].url, res[ativo].titulo);
              else aplicar(valor);
            } else if (e.key === "Escape") {
              e.preventDefault();
              fechar();
              editor.commands.focus();
            } else if (e.key === "ArrowDown" && res) {
              e.preventDefault();
              setAtivo((a) => Math.min(a + 1, res.length - 1));
            } else if (e.key === "ArrowUp" && res) {
              e.preventDefault();
              setAtivo((a) => Math.max(a - 1, 0));
            }
          }}
          placeholder="Cole https://... ou digite para buscar uma matéria do site"
          className={`${inputCls} h-9 min-w-[200px] flex-1 text-sm`}
        />
        <button type="button" className="h-9 bg-acc px-3 font-mono text-[11px] font-bold text-ink" onClick={() => (busca && res?.[ativo] ? aplicar(res[ativo].url, res[ativo].titulo) : aplicar(valor))}>
          APLICAR
        </button>
        {jaLink && (
          <button
            type="button"
            className="h-9 border border-warn/50 px-3 font-mono text-[11px] font-bold text-warn"
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              fechar();
            }}
          >
            REMOVER
          </button>
        )}
        <button type="button" aria-label="Fechar" className="h-9 px-2 text-muted hover:text-acc" onClick={fechar}>
          <Icone n="fechar" />
        </button>
      </div>
      {busca && (
        <div className="font-mono text-[11px]">
          {estado === "buscando" && (
            <span className="text-muted">
              BUSCANDO<span className="blink">_</span>
            </span>
          )}
          {estado === "erro" && <span className="text-warn">NÃO DEU PARA BUSCAR · COLE O ENDEREÇO</span>}
          {estado === "" && res && !res.length && <span className="text-muted">NENHUMA MATÉRIA PUBLICADA COM ESSE TÍTULO</span>}
          {estado === "" && res && res.length > 0 && (
            <ul role="listbox" className="flex flex-col">
              {res.map((r, i) => (
                <li key={r.url} role="option" aria-selected={i === ativo}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => aplicar(r.url, r.titulo)}
                    className={`flex w-full flex-col px-3 py-2 text-left hover:bg-ink-2 ${i === ativo ? "border-l-2 border-acc bg-ink-2" : ""}`}
                  >
                    <span className="font-sans text-sm text-paper">{r.titulo}</span>
                    <span className="text-muted">{r.url}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function PainelVideo({ editor, fechar, avisar }: { editor: Editor; fechar(): void; avisar(m: string): void }) {
  const [link, setLink] = useState("");
  const [titulo, setTitulo] = useState("");
  const inserir = () => {
    const id = idDoYoutube(link);
    if (!id) {
      avisar("ISSO NÃO PARECE UM LINK DO YOUTUBE.");
      return;
    }
    editor
      .chain()
      .focus()
      .insertContentAt(depoisDoBloco(editor), { type: "video", attrs: { youtubeId: id, title: titulo.trim() || "Vídeo" } })
      .run();
    fechar();
  };
  const enter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      inserir();
    } else if (e.key === "Escape") fechar();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-ink-3 px-3 py-2">
      <span className="font-mono text-[11px] text-muted">VÍDEO</span>
      <input autoFocus value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={enter} placeholder="Cole o link do YouTube" className={`${inputCls} h-9 min-w-[200px] flex-1 text-sm`} />
      <input value={titulo} onChange={(e) => setTitulo(e.target.value)} onKeyDown={enter} placeholder="Título" className={`${inputCls} h-9 w-48 text-sm`} />
      <button type="button" className="h-9 bg-acc px-3 font-mono text-[11px] font-bold text-ink" onClick={inserir}>
        INSERIR
      </button>
      <button type="button" aria-label="Fechar" className="h-9 px-2 text-muted hover:text-acc" onClick={fechar}>
        <Icone n="fechar" />
      </button>
    </div>
  );
}

// ───────────── Barra de status ─────────────

function BarraStatus({ blocos }: { blocos: Block[] }) {
  const d = useMemo(() => {
    const palavras = palavrasDosBlocos(blocos);
    const textos = blocos.flatMap((b) => ("text" in b ? [b.text] : b.type === "ul" ? b.items : []));
    const links = textos.flatMap((t) => [...t.matchAll(new RegExp(LINK))].map((m) => m[2]));
    const imgs = blocos.filter((b): b is Extract<Block, { type: "img" }> => b.type === "img");
    const ida = JSON.stringify(docParaBlocos(blocosParaDoc(blocos))) !== JSON.stringify(blocos);
    return {
      palavras,
      minutos: Math.max(2, Math.round(palavras / 200)),
      imagens: imgs.length,
      videos: blocos.filter((b) => b.type === "video").length,
      links: links.length,
      externos: links.filter((h) => h.startsWith("https://")).length,
      semAlt: imgs.filter((i) => !i.alt.trim()).length,
      semCredito: imgs.filter((i) => !(i.credit ?? "").replace(/^Imagem:\s*/, "").trim()).length,
      invalidos: links.filter((h) => !h.startsWith("/") && !h.startsWith("https://")).length,
      ida,
    };
  }, [blocos]);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-ink-2 px-3 py-2 font-mono text-[11px] text-muted">
      <span>
        {d.palavras} PALAVRAS · ~{d.minutos} MIN · {d.imagens} {d.imagens === 1 ? "IMAGEM" : "IMAGENS"} · {d.videos} {d.videos === 1 ? "VÍDEO" : "VÍDEOS"} · {d.links} LINKS ({d.externos}{" "}
        EXTERNOS)
      </span>
      <span className="flex flex-wrap gap-3 text-warn">
        {d.semAlt > 0 && <span>{d.semAlt} SEM TEXTO ALTERNATIVO</span>}
        {d.semCredito > 0 && <span>{d.semCredito} SEM CRÉDITO</span>}
        {d.invalidos > 0 && <span>{d.invalidos} LINK QUE NÃO APARECE</span>}
        {d.ida && <span>TRECHO COM * OU [ ] QUE MUDA NO SITE</span>}
        <details className="text-muted">
          <summary className="cursor-pointer underline">ATALHOS</summary>
          <span className="mt-1 block max-w-[48ch] normal-case">
            Ctrl+B negrito · Ctrl+I itálico · Ctrl+K link · Ctrl+Alt+2/3 títulos · Ctrl+Shift+8 lista · Ctrl+Shift+9 citação · Alt+↑/↓ move o bloco · Ctrl+Z
            desfaz · Ctrl+S salva · digite "## " para intertítulo, "- " para lista, "&gt; " para citação.
          </span>
        </details>
      </span>
    </div>
  );
}
