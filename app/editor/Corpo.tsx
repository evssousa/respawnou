// Campo "Corpo" do editor de matérias: VISUAL (editor carregado sob demanda) ou TEXTO (reserva em Markdown), com o
// valor enviado no <input name="bodyJson">. Este arquivo NÃO importa o TipTap (só pelo lazy). Plano: docs/editor-visual.md.
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useBlocker } from "react-router";
import { BodyBlock } from "~/components/BodyBlock";
import { inputCls, Notice } from "~/components/admin-ui";
import { blocksToText, textToBlocks } from "~/lib/admin/body-text";
import type { Block } from "~/lib/types";
import type { EditorVisualRef } from "./EditorVisual";

const EditorVisual = lazy(() => import("./EditorVisual"));

/** Se o chunk do editor não carregar (ex.: deploy novo), cai para o modo texto. */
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

function Esqueleto({ blocos }: { blocos: Block[] }) {
  return (
    <div className="border border-line-soft bg-ink">
      <div className="flex h-12 items-center border-b border-line bg-ink-2 px-3 font-mono text-[11px] text-muted">
        CARREGANDO EDITOR<span className="blink">_</span>
      </div>
      <div className="pointer-events-none px-4 py-5 opacity-60 sm:px-8 sm:py-10">
        <div className="article-body mx-auto min-h-[60vh] max-w-[720px]">
          {blocos.map((b, i) => (
            <BodyBlock key={i} block={b} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function Corpo({ inicial, nomeUpload, aoEnviando }: { inicial: Block[]; nomeUpload: string; aoEnviando(n: number): void }) {
  const [modo, setModo] = useState<"visual" | "texto">("visual");
  const [cliente, setCliente] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [blocos, setBlocos] = useState<Block[]>(inicial);
  const [texto, setTexto] = useState("");
  const [versao, setVersao] = useState(0); // remonta o editor ao voltar do modo texto
  const ref = useRef<EditorVisualRef>(null);
  const input = useRef<HTMLInputElement>(null);
  const original = useRef(JSON.stringify(inicial));
  const atual = modo === "texto" ? textToBlocks(texto) : blocos;
  const sujo = JSON.stringify(atual) !== original.current;

  useEffect(() => setCliente(true), []);

  // Antes do envio do formulário, pega o estado mais recente do editor (o listener do form roda antes do onSubmit do React).
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const antes = () => {
      if (input.current && modo === "visual" && ref.current) input.current.value = JSON.stringify(ref.current.obterBlocos());
      original.current = input.current?.value ?? original.current;
    };
    form.addEventListener("submit", antes);
    return () => form.removeEventListener("submit", antes);
  }, [modo]);

  // Aviso de sair sem salvar (fechar a aba e navegar para outra página do painel).
  useEffect(() => {
    if (!sujo) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [sujo]);
  const bloqueio = useBlocker(({ currentLocation, nextLocation }) => sujo && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (bloqueio.state !== "blocked") return;
    if (confirm("Há alterações não salvas no corpo. Sair mesmo assim?")) bloqueio.proceed();
    else bloqueio.reset();
  }, [bloqueio]);

  function trocar(m: "visual" | "texto") {
    if (m === modo) return;
    if (m === "texto") setTexto(blocksToText(ref.current?.obterBlocos() ?? blocos));
    else {
      setBlocos(textToBlocks(texto));
      setVersao((v) => v + 1);
    }
    setModo(m);
  }

  const salvar = () => {
    const form = input.current?.form;
    const botao = form?.querySelector<HTMLButtonElement>('button[name="intent"][value="salvar"]');
    if (form && botao) form.requestSubmit(botao);
  };

  const opcao = (m: "visual" | "texto", rotulo: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={modo === m}
      onClick={() => trocar(m)}
      className={`h-8 px-3 font-mono text-[11px] font-bold uppercase ${modo === m ? "bg-acc text-ink" : "border border-line-soft text-body hover:border-acc hover:text-acc"}`}
    >
      {rotulo}
    </button>
  );

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-xs font-bold uppercase text-body">Corpo</span>
        <div role="radiogroup" aria-label="Modo do editor" className="flex">
          {opcao("visual", "Visual")}
          {opcao("texto", "Texto")}
        </div>
      </div>
      <input ref={input} type="hidden" name="bodyJson" value={JSON.stringify(atual)} readOnly />
      {falhou && <Notice tone="warn">O editor visual não carregou (recarregue a página). Enquanto isso, edite no modo texto.</Notice>}
      {modo === "texto" ? (
        <>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={28} className={`${inputCls} font-mono text-sm leading-relaxed`} />
          <span className="text-xs text-muted">
            Parágrafos separados por linha em branco · ## Intertítulo · ### Subtítulo · - item · &gt; citação · [texto](url) · **negrito** · *itálico* ·
            ![alt](/media/x.webp "Imagem: crédito") · @video(ID) título · Leia também: [título](/noticias/x)
          </span>
        </>
      ) : !cliente ? (
        <Esqueleto blocos={blocos} />
      ) : (
        <Limite
          aoFalhar={() => {
            setFalhou(true);
            setTexto(blocksToText(blocos));
            setModo("texto");
          }}
        >
          <Suspense fallback={<Esqueleto blocos={blocos} />}>
            <EditorVisual
              key={versao}
              ref={ref}
              inicial={blocos}
              nomeUpload={nomeUpload}
              aoMudar={setBlocos}
              aoStatus={(s) => aoEnviando(s.enviando)}
              aoSalvar={salvar}
            />
          </Suspense>
        </Limite>
      )}
    </div>
  );
}
