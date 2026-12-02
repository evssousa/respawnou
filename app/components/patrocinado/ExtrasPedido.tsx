// Seção "Extras" do link do cliente: no envio (dentro do formulário) e na compra posterior (tem seu próprio formulário).
// ESPECÍFICO DO SITE (visual). Plano: docs/patrocinado-v2.md, Tela 2.
import { useState } from "react";
import { Form, useNavigation } from "react-router";
import { formatarReais, quandoBR } from "~/patrocinado/precos";
import type { ExtraCodigo, ExtraPedido, Pacote } from "~/patrocinado/tipos";
import { Opcao, inputCls, rotulo } from "./form-ui";

export interface ItemCatalogo {
  codigo: ExtraCodigo;
  nome: string;
  descricao: string;
  opcoes: { id: string; rotulo: string; centavos: number }[];
  soNaoVitrine?: boolean;
}

export const CAPA_MIN = 1200;

interface Props {
  catalogo: ItemCatalogo[];
  /** Início estimado da vaga de cada extra com período (ISO) e a hora do servidor. */
  vagas: Partial<Record<ExtraCodigo, string | null>>;
  agora: string;
  pacote: Pacote;
  capaLargura: number | null;
  modo: "envio" | "depois";
  /** Número da seção na legenda (só no envio). */
  legendaNumero?: string;
  /** Controlado pelo formulário de envio; na compra posterior o componente guarda a própria seleção. */
  selecionados?: ExtraPedido[];
  onChange?: (e: ExtraPedido[]) => void;
}

export const totalExtras = (sel: ExtraPedido[], catalogo: ItemCatalogo[]) =>
  sel.reduce((s, e) => s + (catalogo.find((c) => c.codigo === e.codigo)?.opcoes.find((o) => o.id === e.opcao)?.centavos ?? 0), 0);

/** Miniatura do lugar onde o extra aparece: o resto da página em cinza e o lugar do extra em verde. */
function Esquema({ codigo }: { codigo: ExtraCodigo }) {
  const base = "absolute bg-line-soft";
  const acc = "absolute bg-acc";
  return (
    <div aria-hidden className="relative h-12 w-[72px] shrink-0 border border-line-soft bg-ink-2">
      {codigo === "home_principal" && (
        <>
          <span className={`${acc} top-1 bottom-1 left-1 w-[44px]`} />
          <span className={`${base} top-1 right-1 bottom-1 w-[18px]`} />
        </>
      )}
      {codigo === "home_log" && (
        <>
          <span className={`${base} top-1 bottom-1 left-1 w-[40px]`} />
          <span className={`${base} top-1.5 right-1 h-1.5 w-[20px]`} />
          <span className={`${acc} top-[21px] right-1 h-1.5 w-[20px]`} />
          <span className={`${base} right-1 bottom-1.5 h-1.5 w-[20px]`} />
        </>
      )}
      {codigo === "lateral" && (
        <>
          <span className={`${base} top-1 bottom-1 left-1 w-[38px]`} />
          <span className={`${acc} top-1 right-1 size-[20px]`} />
          <span className={`${base} top-[28px] right-1 h-1.5 w-[20px]`} />
        </>
      )}
      {codigo === "botao" && (
        <>
          <span className={`${base} top-1.5 right-1 left-1 h-1.5`} />
          <span className={`${base} top-[19px] right-3 left-1 h-1.5`} />
          <span className={`${base} top-[28px] right-1 left-1 h-1.5`} />
          <span className={`${acc} right-1 bottom-1 left-1 h-2`} />
        </>
      )}
    </div>
  );
}

function Lista({ catalogo, vagas, agora, pacote, capaLargura, modo, sel, set, jaTemBotao }: Props & { sel: ExtraPedido[]; set: (e: ExtraPedido[]) => void; jaTemBotao?: boolean }) {
  const itens = catalogo.filter((c) => !(c.soNaoVitrine && pacote === "vitrine") && !(c.codigo === "botao" && jaTemBotao));
  const alternar = (c: ItemCatalogo, ligado: boolean) =>
    set(ligado ? [...sel, { codigo: c.codigo, opcao: c.opcoes[0].id, ...(c.codigo === "botao" ? { url: "", label: "" } : {}) }] : sel.filter((e) => e.codigo !== c.codigo));
  const mudar = (codigo: ExtraCodigo, parte: Partial<ExtraPedido>) => set(sel.map((e) => (e.codigo === codigo ? { ...e, ...parte } : e)));

  const quando = (codigo: ExtraCodigo) => {
    const v = vagas[codigo];
    if (!v || Date.parse(v) <= Date.parse(agora) + 60_000) return modo === "envio" ? "ASSIM QUE ENTRAR NO AR" : "ASSIM QUE O PAGAMENTO FOR CONFIRMADO";
    return `A PARTIR DE ${quandoBR(v).replace(" às ", " ÀS ")}`;
  };

  return (
    <ul className="flex flex-col gap-3">
      {itens.map((c) => {
        const atual = sel.find((e) => e.codigo === c.codigo);
        const menor = Math.min(...c.opcoes.map((o) => o.centavos));
        return (
          <li key={c.codigo} className={"chs flex flex-col gap-3 border p-4 " + (atual ? "border-acc bg-ink-3" : "border-line-soft bg-ink hover:border-acc/60")}>
            <div className="flex items-start gap-4">
              <Esquema codigo={c.codigo} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <label className="flex min-h-9 cursor-pointer items-center gap-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-acc">
                  <input
                    type="checkbox"
                    checked={!!atual}
                    onChange={(e) => alternar(c, e.target.checked)}
                    className="size-4 accent-[var(--color-acc)]"
                  />
                  <span className="font-mono text-xs font-bold uppercase text-paper">{c.nome}</span>
                </label>
                <p className="text-xs text-muted">{c.descricao}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono text-[11px] text-muted">A PARTIR DE</p>
                <p className="font-display text-2xl leading-none text-paper">{formatarReais(menor)}</p>
              </div>
            </div>

            {atual && c.codigo !== "botao" && (
              <>
                <div role="radiogroup" aria-label={`Período: ${c.nome}`} className="grid grid-cols-3 gap-2">
                  {c.opcoes.map((o) => (
                    <Opcao key={o.id} compacta name={`extra_${c.codigo}`} value={o.id} checked={atual.opcao === o.id} onChange={() => mudar(c.codigo, { opcao: o.id })}>
                      <span className="font-mono text-[11px] font-bold uppercase text-paper">{o.rotulo}</span>
                      <span className="font-display text-xl leading-none text-paper">{formatarReais(o.centavos)}</span>
                    </Opcao>
                  ))}
                </div>
                <p className="font-mono text-[11px] text-muted">
                  PRÓXIMA VAGA: {quando(c.codigo)}
                  {c.codigo === "lateral" ? " · ATÉ 4 ANUNCIANTES DIVIDEM AS EXIBIÇÕES" : ""}
                </p>
                {c.codigo === "home_principal" && modo === "envio" && (capaLargura ?? 0) < CAPA_MIN && (
                  <p className="text-xs text-warn">▲ A capa precisa ter pelo menos {CAPA_MIN} px de largura para o destaque principal.</p>
                )}
              </>
            )}

            {atual && c.codigo === "botao" && (
              <div className="flex flex-col gap-2">
                <div className="grid gap-2 sm:grid-cols-[1fr_220px]">
                  <input
                    name="botao_url"
                    type="url"
                    required
                    placeholder="https://..."
                    value={atual.url ?? ""}
                    onChange={(e) => mudar("botao", { url: e.target.value })}
                    className={inputCls}
                    aria-label="Endereço do botão"
                  />
                  <input
                    name="botao_label"
                    required
                    minLength={2}
                    maxLength={30}
                    placeholder="Comprar agora"
                    value={atual.label ?? ""}
                    onChange={(e) => mudar("botao", { label: e.target.value })}
                    className={inputCls}
                    aria-label="Texto do botão (até 30 caracteres)"
                  />
                </div>
                <p className="font-mono text-[11px] text-muted">VALE ENQUANTO A MATÉRIA ESTIVER NO AR</p>
              </div>
            )}

            {atual && <input type="hidden" name="extra" value={c.codigo} />}
            {atual && c.codigo === "botao" && <input type="hidden" name="extra_botao" value="sempre" />}
          </li>
        );
      })}
    </ul>
  );
}

/** No envio: um `fieldset` dentro do formulário principal. Na compra posterior: formulário próprio com o botão de pagar. */
export function ExtrasPedido(props: Props & { jaTemBotao?: boolean }) {
  const [interno, setInterno] = useState<ExtraPedido[]>([]);
  const nav = useNavigation();
  const sel = props.selecionados ?? interno;
  const set = props.onChange ?? setInterno;

  const texto = (
    <p className="max-w-[60ch] text-sm text-body">
      Apareça mais, por pouco tempo. Os períodos são curtos de propósito: a home e as laterais mudam o dia todo com a cobertura da redação, e cada vaga é de um
      anunciante por vez. Tudo com o selo “Publicidade”.
    </p>
  );

  if (props.modo === "envio") {
    return (
      <fieldset className="ch flex flex-col gap-4 bg-ink-2 p-5 sm:p-6">
        <legend className="font-mono text-xs font-bold text-acc">&gt; {props.legendaNumero ?? "07"} · EXTRAS (OPCIONAL)</legend>
        {texto}
        <Lista {...props} sel={sel} set={set} />
      </fieldset>
    );
  }

  const total = totalExtras(sel, props.catalogo);
  const ocupado = nav.state !== "idle";
  const validos = sel.every((e) => e.codigo !== "botao" || (/^https:\/\//i.test(e.url ?? "") && (e.label ?? "").trim().length >= 2));
  return (
    <Form method="post" className="flex flex-col gap-4">
      <input type="hidden" name="intent" value="extras" />
      <p className={rotulo}>&gt; Extras</p>
      {texto}
      <Lista {...props} sel={sel} set={set} />
      <button
        disabled={!sel.length || !validos || ocupado}
        className="chs min-h-14 w-full bg-acc px-5 font-display text-2xl uppercase text-ink hover:bg-paper disabled:opacity-60"
      >
        {ocupado ? "Abrindo o pagamento…" : `Pagar extras · ${formatarReais(total)} →`}
      </button>
    </Form>
  );
}
