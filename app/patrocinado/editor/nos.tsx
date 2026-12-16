// Desenho da imagem e do vídeo dentro da folha do editor (com o menu quando selecionados). Núcleo, igual nos sites.
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { createContext, useContext } from "react";
import { Icone, type NomeIcone } from "./icones";
import { TEMA } from "./tema";

export interface ImagemDoEditor {
  id: string;
  src: string;
  credito: string;
  capa: boolean;
}
export const ImagensPedido = createContext<ImagemDoEditor[]>([]);

function Menu({ p }: { p: ReactNodeViewProps }) {
  const pos = p.getPos();
  const idx = typeof pos === "number" ? p.editor.state.doc.resolve(pos).index(0) : 0;
  const mover = (d: "cima" | "baixo") => typeof pos === "number" && p.editor.chain().setNodeSelection(pos).moverBloco(d).run();
  const acao = (rotulo: string, icone: NomeIcone, onClick: () => void, desligado = false) => (
    <button type="button" className={TEMA.botao(false)} title={rotulo} aria-label={rotulo} disabled={desligado} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      <Icone n={icone} />
    </button>
  );
  const lado = (rotulo: string, icone: NomeIcone, align: string) => (
    <button type="button" className={TEMA.botao(p.node.attrs.align === align)} title={rotulo} aria-label={rotulo} aria-pressed={p.node.attrs.align === align} onMouseDown={(e) => e.preventDefault()} onClick={() => p.updateAttributes({ align })}>
      <Icone n={icone} />
    </button>
  );
  return (
    <div contentEditable={false} className={`pe-menu ${TEMA.menuNo}`}>
      {p.node.type.name === "imagemPedido" && (
        <>
          {lado("Imagem à esquerda", "esquerda", "left")}
          {lado("Centralizar imagem", "centro", "middle")}
          {lado("Imagem à direita", "direita", "right")}
          {lado("Imagem na largura toda", "largura", "full")}
        </>
      )}
      {acao("Subir", "cima", () => mover("cima"), idx === 0)}
      {acao("Descer", "baixo", () => mover("baixo"), idx >= p.editor.state.doc.childCount - 1)}
      {acao("Tirar do texto", "lixo", () => p.deleteNode())}
    </div>
  );
}

export function NoImagemView(p: ReactNodeViewProps) {
  const img = useContext(ImagensPedido).find((i) => i.id === p.node.attrs.id);
  return (
    <NodeViewWrapper as="figure" className={`relative ${p.selected ? "pe-no-sel" : ""}`} data-align={p.node.attrs.align} data-drag-handle="">
      {img ? (
        <>
          <img src={img.src} alt="" draggable={false} />
          <figcaption className={`${TEMA.legenda} ${img.credito ? "" : "italic"}`}>{img.credito || "Sem crédito · preencha na seção 03"}</figcaption>
        </>
      ) : (
        <div contentEditable={false} className={`flex aspect-video items-center justify-center border border-dashed border-current p-4 text-center ${TEMA.canto}`}>
          <span className={TEMA.alerta}>Imagem removida · ela sai do texto ao enviar</span>
        </div>
      )}
      {p.selected && <Menu p={p} />}
    </NodeViewWrapper>
  );
}

export function NoVideoView(p: ReactNodeViewProps) {
  const id = String(p.node.attrs.youtubeId);
  return (
    <NodeViewWrapper className={`relative my-4 ${p.selected ? "pe-no-sel" : ""}`} data-drag-handle="">
      <div contentEditable={false} className={`relative aspect-video overflow-hidden bg-black ${TEMA.canto}`}>
        <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="Vídeo do YouTube" draggable={false} className="!m-0 size-full object-cover opacity-70" />
        <span aria-hidden className={`absolute top-1/2 left-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-2xl ${TEMA.play}`} style={{ background: "var(--pe-acc)" }}>
          ▶
        </span>
        <span className={TEMA.seloVideo}>YouTube · youtu.be/{id}</span>
      </div>
      {p.selected && <Menu p={p} />}
    </NodeViewWrapper>
  );
}
