// Casca do campo de texto da matéria paga, sem Tiptap: carrega o editor com lazy, guarda o que o formulário envia
// (campos ocultos "texto", "video" e links antigos que não entraram no texto) e tem o "modo simples" (texto com marcas)
// para quando o editor não carregar. Núcleo, igual nos sites.
import { Component, forwardRef, lazy, Suspense, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { marcaImagem, tirarMarca } from "../formato";
import type { LinkPedido } from "../tipos";
import { youtubeId } from "../vitrine";
import { prepararInicial } from "./converter";
import type { EditorPedidoProps, EditorPedidoRef } from "./EditorPedido";
import { TEMA } from "./tema";

const EditorPedido = lazy(() => import("./EditorPedido"));

export interface CampoMateriaRef {
  /** Coloca no texto a imagem (nome do arquivo). */
  inserirImagem(file: string): void;
  tirarImagem(file: string): void;
}
type Props = Pick<EditorPedidoProps, "imagens" | "limites" | "aoEnviarImagem" | "enviandoImagens" | "erroImagem"> & {
  texto: string;
  links: LinkPedido[];
  videoUrl: string;
  /** Desenha o texto como vai ficar no site (prévia e carregamento). */
  renderizar(texto: string, videoUrl: string): ReactNode;
  aoMudarTexto(texto: string): void;
};

/** Cópia no navegador de quem escreve (nada vai para o servidor): vale por link de pedido. */
const chaveCopia = () => `pedido-patrocinado:${location.pathname}`;
type Copia = { texto: string; video: string; quando: number };

class Limite extends Component<{ aoFalhar(): void; children: ReactNode }, { erro: boolean }> {
  state = { erro: false };
  static getDerivedStateFromError() {
    return { erro: true };
  }
  componentDidCatch() {
    this.props.aoFalhar();
  }
  render() {
    return this.state.erro ? null : this.props.children;
  }
}

const FERRAMENTAS: { rotulo: string; envolve?: string; prefixo?: string; exemplo: string }[] = [
  { rotulo: "Negrito", envolve: "**", exemplo: "negrito" },
  { rotulo: "Itálico", envolve: "*", exemplo: "itálico" },
  { rotulo: "Título", prefixo: "## ", exemplo: "Título" },
  { rotulo: "Lista", prefixo: "- ", exemplo: "item" },
  { rotulo: "Citação", prefixo: "> ", exemplo: "citação" },
];

export const CampoMateria = forwardRef<CampoMateriaRef, Props>(function CampoMateria(props, ref) {
  const { renderizar, aoMudarTexto } = props;
  // Calculado uma vez: os links do campo antigo entram no texto e o vídeo ganha a sua marca.
  const [inicial] = useState(() => prepararInicial(props.texto, props.links, props.videoUrl));
  const [texto, setTexto] = useState(inicial.texto);
  const [video, setVideo] = useState(props.videoUrl);
  const [modo, setModo] = useState<"visual" | "simples">("visual");
  const [cliente, setCliente] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [previa, setPrevia] = useState(false);
  const [versao, setVersao] = useState(0);
  const editor = useRef<EditorPedidoRef>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const mudou = useRef(false);
  const [copia, setCopia] = useState<Copia | null>(null);
  const atual = useRef({ texto, video });
  atual.current = { texto, video };
  const guardado = useRef("");

  function guardar() {
    const { texto, video } = atual.current;
    const chave = JSON.stringify([texto, video]);
    if (!mudou.current || chave === guardado.current || !texto.trim()) return;
    try {
      localStorage.setItem(chaveCopia(), JSON.stringify({ texto, video, quando: Date.now() } satisfies Copia));
      guardado.current = chave;
    } catch {
      /* navegador sem espaço ou em modo privado */
    }
  }
  function apagarCopia() {
    try {
      localStorage.removeItem(chaveCopia());
    } catch {
      /* sem acesso ao armazenamento */
    }
    setCopia(null);
  }
  // Ao abrir: oferece a cópia que for diferente do que o servidor tem. Depois, guarda a cada 3 s.
  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(chaveCopia()) ?? "null") as Copia | null;
      if (c && typeof c.texto === "string") {
        if (c.texto.trim() === inicial.texto.trim() && c.video === props.videoUrl) localStorage.removeItem(chaveCopia());
        else setCopia(c);
      }
    } catch {
      /* cópia ilegível */
    }
    const t = setInterval(guardar, 3000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function recuperar() {
    if (!copia) return;
    setPrevia(false);
    mudar(copia.texto);
    setVideo(copia.video);
    setVersao((v) => v + 1);
    setCopia(null);
  }

  const mudar = (t: string) => {
    mudou.current = true;
    setTexto(t);
  };
  useEffect(() => setCliente(true), []);
  useEffect(() => aoMudarTexto(texto), [texto]); // eslint-disable-line react-hooks/exhaustive-deps

  // Avisa antes de sair com texto não enviado.
  useEffect(() => {
    const form = raiz.current?.closest("form");
    const sair = (e: BeforeUnloadEvent) => {
      if (mudou.current) e.preventDefault();
    };
    const enviou = () => {
      guardar();
      mudou.current = false;
    };
    window.addEventListener("beforeunload", sair);
    form?.addEventListener("submit", enviou);
    return () => {
      window.removeEventListener("beforeunload", sair);
      form?.removeEventListener("submit", enviou);
    };
  }, []);

  /** Modo simples: envolve a seleção com as marcas, ou começa um bloco novo no cursor. */
  function aplicar(f: { envolve?: string; prefixo?: string; bloco?: string; exemplo?: string }) {
    const el = area.current;
    if (!el) return;
    const ini = el.selectionStart ?? texto.length;
    const fim = el.selectionEnd ?? ini;
    const sel = texto.slice(ini, fim) || f.exemplo || "texto";
    let novo: string;
    let cursor: number;
    if (f.envolve) {
      novo = texto.slice(0, ini) + f.envolve + sel + f.envolve + texto.slice(fim);
      cursor = ini + sel.length + f.envolve.length * 2;
    } else {
      const miolo = f.bloco ?? sel.split("\n").map((l) => f.prefixo + l.replace(/^(#{1,3}|>|-)\s+/, "")).join("\n");
      const antes = texto.slice(0, ini).replace(/\s*$/, "");
      const depois = texto.slice(fim).replace(/^\s*/, "");
      novo = (antes ? `${antes}\n\n` : "") + miolo + (depois ? `\n\n${depois}` : "");
      cursor = (antes ? antes.length + 2 : 0) + miolo.length;
    }
    mudar(novo);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  }

  const simples = modo === "simples" || falhou;
  useImperativeHandle(ref, () => ({
    inserirImagem(file) {
      setPrevia(false);
      if (simples) aplicar({ bloco: marcaImagem(file) });
      else editor.current?.inserirImagem(file.replace(/\.webp$/, ""));
      raiz.current?.scrollIntoView({ block: "center" });
    },
    tirarImagem(file) {
      if (simples) mudar(tirarMarca(texto, file));
      else editor.current?.tirarImagem(file.replace(/\.webp$/, ""));
    },
  }));

  const quadroPrevia = renderizar(texto, video);
  const esqueleto = (
    <div className={TEMA.caixa} aria-busy="true">
      <div className={TEMA.barra}>
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={`${TEMA.botao(false)} animate-pulse motion-reduce:animate-none`} />
        ))}
      </div>
      <div className="pointer-events-none min-h-[360px] p-4 opacity-60 sm:p-6">{quadroPrevia}</div>
    </div>
  );

  return (
    <div ref={raiz} className="flex flex-col gap-2">
      {!simples && (
        <>
          <input type="hidden" name="texto" value={texto} />
          <input type="hidden" name="video" value={video} />
        </>
      )}
      {inicial.sobra.map((l, i) => (
        <span key={i} hidden>
          <input type="hidden" name="link_url" value={l.url} />
          <input type="hidden" name="link_label" value={l.label} />
        </span>
      ))}

      {copia && (
        <div className={`${TEMA.aviso} flex flex-wrap items-center gap-2`}>
          <span className="mr-auto">
            Há um texto que você não enviou, de {new Date(copia.quando).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.
          </span>
          <button type="button" className={TEMA.acao} onClick={recuperar}>
            Recuperar
          </button>
          <button type="button" className={TEMA.acaoSec} onClick={apagarCopia}>
            Descartar
          </button>
        </div>
      )}

      {falhou && <p className={TEMA.aviso}>O editor não carregou. Continue no modo simples abaixo (o que você escreveu está aqui).</p>}
      {!simples &&
        (cliente ? (
          <Limite aoFalhar={() => setFalhou(true)}>
            <Suspense fallback={esqueleto}>
              <EditorPedido
                key={versao}
                ref={editor}
                textoInicial={texto}
                videoInicial={video ? youtubeId(video) : null}
                imagens={props.imagens}
                limites={props.limites}
                linksFora={inicial.sobra.length}
                aoMudar={(t, id) => {
                  mudar(t);
                  setVideo((v) => (id ? (youtubeId(v) === id ? v : `https://youtu.be/${id}`) : ""));
                }}
                aoEnviarImagem={props.aoEnviarImagem}
                enviandoImagens={props.enviandoImagens}
                erroImagem={props.erroImagem}
                previa={previa ? quadroPrevia : null}
                aoPrevia={() => setPrevia((v) => !v)}
              />
            </Suspense>
          </Limite>
        ) : (
          esqueleto
        ))}

      {simples && (
        <>
          <div role="toolbar" aria-label="Formatação" className="flex flex-wrap gap-1.5">
            {FERRAMENTAS.map((f) => (
              <button key={f.rotulo} type="button" className={TEMA.acaoSec} onClick={() => (setPrevia(false), aplicar(f))}>
                {f.rotulo}
              </button>
            ))}
            <button type="button" aria-pressed={previa} className={TEMA.previa(previa)} onClick={() => setPrevia((v) => !v)}>
              {previa ? "Voltar a editar" : "Ver como fica"}
            </button>
          </div>
          <textarea ref={area} name="texto" rows={16} aria-label="Texto da matéria" value={texto} onChange={(e) => mudar(e.target.value)} className={`${TEMA.campo} !h-auto py-2 leading-relaxed ${previa ? "hidden" : ""}`} />
          {previa && <div className={`${TEMA.caixa} p-4 sm:p-6`}>{quadroPrevia}</div>}
          <label className="flex flex-col gap-1">
            <span className={TEMA.rotuloPainel}>Vídeo do YouTube (opcional)</span>
            <input name="video" type="url" maxLength={300} placeholder="https://www.youtube.com/watch?v=..." value={video} onChange={(e) => (setVideo(e.target.value), (mudou.current = true))} className={TEMA.campo} />
          </label>
          <span className={TEMA.dica}>**negrito**, *itálico*, ## título, - lista, &gt; citação, [texto do link](https://...), [video] numa linha = lugar do vídeo. Separe os parágrafos com uma linha em branco.</span>
        </>
      )}

      <span className={TEMA.dica}>
        {!simples && "Selecione um trecho e use os botões. Imagens, links e vídeo contam no limite do pacote. "}
        {!falhou && (
          <button
            type="button"
            className={TEMA.linkDica}
            onClick={() => {
              setPrevia(false);
              setVersao((v) => v + 1);
              setModo(simples ? "visual" : "simples");
            }}
          >
            {simples ? "Voltar ao editor" : "Usar modo simples"}
          </button>
        )}
      </span>
    </div>
  );
});
