// NÚCLEO: uma tarefa da agenda (caixa de marcar, hora, título, selo, menu ⋯, detalhe, botão e "Como fazer").
import { useEffect, useRef, useState } from "react";
import { Form, Link, useFetcher } from "react-router";
import { somarDias } from "../../longo/calendario";
import { horaDeMinuto, type Tarefa } from "../tarefas";
import { diaCurto, nomeCurto } from "./datas";
import { FormTarefa, type ErroForm } from "./FormTarefa";

const ACAO = "/admin/videos/agenda";
const foco = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc";
const selo = "border px-1.5 font-mono text-[10px] font-bold";
const itemMenu = `flex min-h-10 w-full items-center px-3 text-left font-mono text-xs font-bold uppercase text-body hover:bg-ink-3 hover:text-acc ${foco}`;

function Caixa({ t }: { t: Tarefa }) {
  const f = useFetcher<{ ok?: boolean; erro?: string }>();
  const enviado = f.formData?.get("intent");
  const feita = enviado ? enviado === "concluir" : t.situacao === "feita";
  const travada = t.fixa || t.situacao === "espera" || t.feitaPeloBanco;
  const titulo = t.feitaPeloBanco ? "O painel já registrou" : t.situacao === "espera" ? "Marca sozinha quando o robô terminar" : t.fixa ? "Marca sozinha quando você clicar em Já postei" : undefined;
  return (
    <f.Form method="post" action={ACAO} className="shrink-0">
      <input type="hidden" name="intent" value={feita ? "reabrir" : "concluir"} />
      <input type="hidden" name="chave" value={t.chave} />
      <input type="hidden" name="diaOriginal" value={t.diaOriginal} />
      <input type="hidden" name="fetcher" value="1" />
      <button type="submit" disabled={travada} title={titulo} aria-pressed={feita} aria-label={`${feita ? "Desmarcar" : "Marcar como feita"}: ${t.titulo}`} className={`-m-2.5 flex h-11 w-11 items-center justify-center ${foco} disabled:cursor-not-allowed`}>
        <span aria-hidden className={`flex h-6 w-6 items-center justify-center border text-sm font-bold transition-colors duration-150 ${feita ? "border-acc bg-acc text-ink" : "border-line-soft"} ${travada && !feita ? "opacity-40" : ""}`}>{feita ? "✓" : ""}</span>
      </button>
      {f.data?.erro && <span role="alert" className="block text-xs text-warn">{f.data.erro}</span>}
    </f.Form>
  );
}

function Menu({ t, diasDaSemana, voltar, onEditar }: { t: Tarefa; diasDaSemana: string[]; voltar: string; onEditar: () => void }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [mover, setMover] = useState(false);
  useEffect(() => {
    const fecha = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e.type === "keydown" && (e as KeyboardEvent).key !== "Escape") return;
      if (e.type === "pointerdown" && d.contains(e.target as Node)) return;
      d.open = false;
      setMover(false);
    };
    document.addEventListener("keydown", fecha);
    document.addEventListener("pointerdown", fecha);
    return () => { document.removeEventListener("keydown", fecha); document.removeEventListener("pointerdown", fecha); };
  }, []);
  const campos = (
    <>
      <input type="hidden" name="chave" value={t.chave} />
      <input type="hidden" name="diaOriginal" value={t.diaOriginal} />
      {t.id != null && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="voltar" value={voltar} />
    </>
  );
  const doCalendario = t.origem === "auto";
  return (
    <details ref={ref} className="relative shrink-0">
      <summary aria-label="Opções da tarefa" className={`-my-1.5 flex h-11 w-11 cursor-pointer list-none items-center justify-center font-mono text-lg text-muted hover:text-acc ${foco}`}>⋯</summary>
      <div className="absolute right-0 z-10 w-64 border border-line bg-ink-2 p-1 max-sm:fixed max-sm:inset-x-3 max-sm:w-auto">
        {mover ? (
          <Form method="post" className="flex flex-col gap-2 p-2">
            {campos}
            <input type="hidden" name="intent" value="mover" />
            <span className="font-mono text-[11px] font-bold uppercase text-muted">Mover para</span>
            <div className="flex flex-wrap gap-1.5">
              {diasDaSemana.map((d) => (
                <button key={d} type="submit" name="dia" value={d} disabled={d === t.dia} className={`inline-flex min-h-9 items-center border border-acc/40 bg-acc/10 px-2 font-mono text-xs font-bold uppercase text-acc hover:bg-acc hover:text-ink disabled:opacity-30 ${foco}`}>{nomeCurto(d)} {d.slice(8)}</button>
              ))}
              <button type="submit" name="dia" value={somarDias(t.dia, 7)} className={`inline-flex min-h-9 items-center border border-acc/40 bg-acc/10 px-2 font-mono text-xs font-bold uppercase text-acc hover:bg-acc hover:text-ink ${foco}`}>Próx. semana</button>
            </div>
            <label className="flex items-center gap-2 font-mono text-[11px] uppercase text-muted">Hora (opcional) <input type="time" name="hora" className="border border-line-soft bg-ink px-2 py-1 text-paper" /></label>
          </Form>
        ) : (
          <>
            <button type="button" className={itemMenu} onClick={() => { if (ref.current) ref.current.open = false; onEditar(); }}>{t.repete ? "Editar (todas as semanas)" : "Editar"}</button>
            <button type="button" className={itemMenu} onClick={() => setMover(true)}>Mover para…</button>
            {!doCalendario && (
              <Form method="post" onSubmit={(e) => { if (!confirm(t.repete ? "Apagar esta tarefa em todas as semanas?" : "Apagar esta tarefa?")) e.preventDefault(); }}>
                {campos}
                <input type="hidden" name="intent" value="apagar" />
                <button type="submit" className={`${itemMenu} text-warn`}>{t.repete ? "Apagar (todas as semanas)" : "Apagar"}</button>
              </Form>
            )}
            {(doCalendario || t.repete) && (
              <Form method="post">
                {campos}
                <input type="hidden" name="intent" value="esconder" />
                <button type="submit" className={itemMenu}>Não mostrar esta semana</button>
              </Form>
            )}
            {doCalendario && (t.editada || t.movidaDe) && (
              <Form method="post">
                {campos}
                <input type="hidden" name="intent" value="restaurar" />
                <button type="submit" className={itemMenu}>Voltar ao original</button>
              </Form>
            )}
          </>
        )}
      </div>
    </details>
  );
}

const BORDA: Record<Tarefa["situacao"], string> = { pendente: "border-line", agora: "border-acc", atrasada: "border-warn", espera: "border-line", falhou: "border-warn", feita: "border-line opacity-70" };

/** `compacta` (Painel): só a primeira linha e o botão pequeno. */
export function TarefaLinha({ t, compacta, diasDaSemana = [], voltar = "", erro }: { t: Tarefa; compacta?: boolean; diasDaSemana?: string[]; voltar?: string; erro?: ErroForm }) {
  const [editando, setEditando] = useState(!!erro);
  if (editando) return <li className="py-3"><FormTarefa dia={t.dia} voltar={voltar} tarefa={t} erro={erro} alvo={t.chave} onCancelar={() => setEditando(false)} /></li>;
  const feita = t.situacao === "feita";
  const atrasada = t.situacao === "atrasada" || t.situacao === "falhou";
  const externo = t.botao?.link.startsWith("https://");
  const botao = t.botao && !feita && t.situacao !== "espera" ? (
    externo ? (
      <a href={t.botao.link} target="_blank" rel="noreferrer" className={`inline-flex items-center justify-center bg-acc px-4 font-mono text-xs font-bold uppercase text-ink hover:bg-paper ${foco} ${compacta ? "min-h-9" : "min-h-11 w-full sm:w-auto"}`}>{t.botao.rotulo.replace(" ↗", "")} ↗</a>
    ) : (
      <Link to={t.botao.link} className={`inline-flex items-center justify-center px-4 font-mono text-xs font-bold uppercase ${t.situacao === "falhou" ? "border border-warn/50 text-warn hover:bg-warn hover:text-ink" : "bg-acc text-ink hover:bg-paper"} ${foco} ${compacta ? "min-h-9" : "min-h-11 w-full sm:w-auto"}`}>{t.botao.rotulo} →</Link>
    )
  ) : null;
  return (
    <li className={`flex flex-col gap-2 border-l-2 py-3 pl-3 pr-1 transition-colors duration-150 hover:bg-ink-3/50 ${BORDA[t.situacao]}`}>
      <div className="flex items-center gap-2">
        <Caixa t={t} />
        <span className={`w-14 shrink-0 pl-2 font-mono text-xs ${atrasada ? "text-warn" : "text-muted"}`}>{atrasada ? `ERA ${nomeCurto(t.dia)}` : t.minuto != null ? horaDeMinuto(t.minuto) : "DIA"}</span>
        <span className={`min-w-0 flex-1 text-[15px] font-semibold ${feita ? "text-muted line-through decoration-muted" : "text-paper"}`}>{t.titulo}</span>
        {!compacta && !t.fixa && (
          <span className="hidden gap-1 sm:flex">
            <span className={`${selo} ${t.origem === "manual" ? "border-acc text-acc" : "border-line-soft text-muted"}`}>{t.origem === "manual" ? "SUA" : "CALENDÁRIO"}</span>
            {(t.editada || t.movidaDe) && t.origem === "auto" && <span className={`${selo} border-line-soft text-muted`}>EDITADA</span>}
            {t.repete && <span className={`${selo} border-line-soft text-muted`}>TODA SEMANA</span>}
            {t.opcional && <span className={`${selo} border-line-soft text-muted`}>OPCIONAL</span>}
          </span>
        )}
        {compacta && botao}
        {!compacta && !t.fixa && <Menu t={t} diasDaSemana={diasDaSemana} voltar={voltar} onEditar={() => setEditando(true)} />}
      </div>
      {!compacta && (
        <div className="flex flex-col gap-2 sm:pl-[4.75rem]">
          {t.detalhe && <p className="text-sm text-body">{t.detalhe}</p>}
          {t.avisoPrazo && <p className="text-sm text-warn">{t.avisoPrazo}</p>}
          {t.movidaDe && <p className="text-xs text-muted">Movida de {nomeCurto(t.movidaDe)} {diaCurto(t.movidaDe)}.</p>}
          {t.nota && <p className="whitespace-pre-line text-sm text-muted">Nota: {t.nota}</p>}
          {(botao || (t.passos.length > 0 && !feita)) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {botao}
              {t.passos.length > 0 && !feita && (
                <details className="group">
                  <summary className={`flex min-h-9 cursor-pointer list-none items-center gap-1 font-mono text-[11px] font-bold uppercase text-acc ${foco}`}>
                    <span aria-hidden className="transition-transform group-open:rotate-90">▸</span> Como fazer
                  </summary>
                  <ol className="ml-5 mt-1 flex list-decimal flex-col gap-1 text-sm text-body">{t.passos.map((p) => <li key={p}>{p}</li>)}</ol>
                </details>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
