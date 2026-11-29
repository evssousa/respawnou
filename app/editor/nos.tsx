// NodeViews do editor visual: imagem, vídeo e bloco desconhecido (desenho igual ao do site + menu e dados ao selecionar).
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { inputCls } from "~/components/admin-ui";
import { Icone } from "./icones";

type Props = ReactNodeViewProps;
const ligacoes = (p: Props) => (p.editor.storage as unknown as { ligacao: { l: import("./extensoes").Ligacoes | null } }).ligacao.l;

/** Enter num campo do painel não envia o formulário: devolve o foco ao texto. */
const segurarEnter = (p: Props) => (e: KeyboardEvent) => {
  if (e.key === "Enter") {
    e.preventDefault();
    p.editor.commands.focus();
  }
  e.stopPropagation();
};

function Menu({ p, extra }: { p: Props; extra: ReactNode }) {
  const pos = p.getPos();
  const idx = typeof pos === "number" ? p.editor.state.doc.resolve(pos).index(0) : 0;
  const total = p.editor.state.doc.childCount;
  const mover = (d: "cima" | "baixo") => {
    if (typeof pos === "number") p.editor.chain().setNodeSelection(pos).moverBloco(d).run();
  };
  const btn = "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 px-2 font-mono text-[11px] font-bold uppercase text-paper hover:text-acc disabled:opacity-35 sm:h-9 sm:min-w-9";
  return (
    <div contentEditable={false} className="ev-menu chs absolute top-2 right-2 z-10 flex gap-px bg-ink/90 p-1">
      <button type="button" className={btn} disabled={idx === 0} onClick={() => mover("cima")} aria-label="Subir">
        <Icone n="cima" />
        <span className="hidden sm:inline">Subir</span>
      </button>
      <button type="button" className={btn} disabled={idx >= total - 1} onClick={() => mover("baixo")} aria-label="Descer">
        <Icone n="baixo" />
        <span className="hidden sm:inline">Descer</span>
      </button>
      {extra}
      <button type="button" className={`${btn} text-warn`} onClick={() => p.deleteNode()} aria-label="Apagar">
        <Icone n="lixo" />
        <span className="hidden sm:inline">Apagar</span>
      </button>
    </div>
  );
}

const botaoMenu = "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 px-2 font-mono text-[11px] font-bold uppercase text-paper hover:text-acc sm:h-9 sm:min-w-9";
const rotuloCampo = "font-mono text-[11px] font-bold uppercase text-body";

export function Imagem(p: Props) {
  const a = p.node.attrs as { src: string; alt: string; credit: string | null; width: number | null; height: number | null; enviando: string | null };
  const [quebrada, setQuebrada] = useState(false);
  const semAlt = !a.alt.trim() || a.alt.trim() === "Descreva a imagem";
  const semCredito = !(a.credit ?? "").replace(/^Imagem:\s*/, "").trim();

  async function trocar() {
    const l = ligacoes(p);
    if (!l) return;
    const [arq] = await l.escolherArquivos(false);
    if (!arq) return;
    p.updateAttributes({ enviando: "troca" });
    try {
      const r = await l.enviar(arq);
      p.updateAttributes({ src: r.src, width: r.width, height: r.height, enviando: null });
      setQuebrada(false);
    } catch (e) {
      p.updateAttributes({ enviando: null });
      l.avisar(`Não deu para enviar a imagem: ${(e as Error).message}`);
    }
  }

  return (
    <NodeViewWrapper as="figure" className={`ev-no relative ${p.selected ? "ev-sel" : ""}`} data-drag-handle="">
      <span contentEditable={false} aria-hidden className="ev-alca" data-drag-handle="">
        ⠿
      </span>
      {quebrada ? (
        <div contentEditable={false} className="flex aspect-video flex-col items-center justify-center gap-2 border border-dashed border-warn bg-ink-2 p-4 text-center">
          <span className="font-mono text-xs font-bold text-warn">IMAGEM NÃO ENCONTRADA</span>
          <span className="break-all font-mono text-[11px] text-muted">{a.src}</span>
        </div>
      ) : (
        <img
          src={a.src}
          alt={a.alt}
          width={a.width ?? undefined}
          height={a.height ?? undefined}
          onError={() => setQuebrada(true)}
          className={a.enviando ? "opacity-50" : ""}
          draggable={false}
        />
      )}
      {a.enviando && (
        <span contentEditable={false} className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold text-paper">
          ENVIANDO<span className="blink">_</span>
        </span>
      )}
      {!a.enviando && (semAlt || semCredito) && (
        <span contentEditable={false} className="absolute top-2 left-2 flex flex-col gap-1">
          {semAlt && <span className="bg-warn px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink">SEM TEXTO ALTERNATIVO</span>}
          {semCredito && <span className="bg-warn px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink">SEM CRÉDITO</span>}
        </span>
      )}
      {a.credit && <figcaption>{a.credit}</figcaption>}
      {p.selected && !a.enviando && (
        <>
          <Menu
            p={p}
            extra={
              <button type="button" className={botaoMenu} onClick={trocar} aria-label="Trocar imagem">
                <Icone n="trocar" />
                <span className="hidden sm:inline">Trocar</span>
              </button>
            }
          />
          <div contentEditable={false} className="mt-2 grid gap-2 border border-line-soft bg-ink-2 p-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={rotuloCampo}>Texto alternativo (o que a imagem mostra)</span>
              <input value={a.alt} onChange={(e) => p.updateAttributes({ alt: e.target.value })} onKeyDown={segurarEnter(p)} className={`${inputCls} h-9 text-sm`} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={rotuloCampo}>Crédito (aparece embaixo da imagem)</span>
              <input
                value={a.credit ?? ""}
                onChange={(e) => p.updateAttributes({ credit: e.target.value || null })}
                onKeyDown={segurarEnter(p)}
                placeholder="Imagem: Divulgação/Estúdio"
                className={`${inputCls} h-9 text-sm`}
              />
            </label>
            <span className="font-mono text-[10px] text-muted sm:col-span-2">
              {a.width && a.height ? `${a.width} × ${a.height} · ` : ""}
              {a.src}
            </span>
          </div>
        </>
      )}
    </NodeViewWrapper>
  );
}

export function Video(p: Props) {
  const a = p.node.attrs as { youtubeId: string; title: string };
  return (
    <NodeViewWrapper className={`ev-no relative my-6 ${p.selected ? "ev-sel" : ""}`} data-drag-handle="">
      <span contentEditable={false} aria-hidden className="ev-alca" data-drag-handle="">
        ⠿
      </span>
      <div contentEditable={false} className="relative aspect-video overflow-hidden bg-ink-2">
        <img src={`https://i.ytimg.com/vi/${a.youtubeId}/hqdefault.jpg`} alt="" className="h-full w-full object-cover opacity-70" draggable={false} />
        <span className="chs absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-acc">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
            <path d="M8 5v14l11-7z" fill="#060807" />
          </svg>
        </span>
        <span className="absolute bottom-2 left-2 bg-ink/80 px-2 py-1 font-mono text-[11px] text-paper">YOUTUBE · {a.title}</span>
      </div>
      {p.selected && (
        <>
          <Menu p={p} extra={null} />
          <div contentEditable={false} className="mt-2 grid gap-2 border border-line-soft bg-ink-2 p-3">
            <label className="flex flex-col gap-1">
              <span className={rotuloCampo}>Título do vídeo (para leitor de tela)</span>
              <input value={a.title} onChange={(e) => p.updateAttributes({ title: e.target.value })} onKeyDown={segurarEnter(p)} className={`${inputCls} h-9 text-sm`} />
            </label>
            <span className="font-mono text-[10px] text-muted">
              youtu.be/{a.youtubeId} ·{" "}
              <a href={`https://youtu.be/${a.youtubeId}`} target="_blank" rel="noopener noreferrer" className="text-acc">
                ABRIR ↗
              </a>
            </span>
          </div>
        </>
      )}
    </NodeViewWrapper>
  );
}

export function Desconhecido(p: Props) {
  let tipo = "?";
  try {
    tipo = JSON.parse(String(p.node.attrs.raw)).type ?? "?";
  } catch {
    /* mostra "?" */
  }
  return (
    <NodeViewWrapper className={`ev-no relative my-4 ${p.selected ? "ev-sel" : ""}`}>
      <div contentEditable={false} className="border border-dashed border-line-soft bg-ink-2 p-3 font-mono text-[11px] text-muted">
        BLOCO {String(tipo).toUpperCase()} · NÃO EDITÁVEL AQUI (USE O MODO TEXTO)
      </div>
    </NodeViewWrapper>
  );
}
