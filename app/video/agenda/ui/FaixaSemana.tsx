// NÚCLEO: faixa com os 7 dias da semana (nº do dia, quantas tarefas pendentes, marca de atrasada).
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { contagemDoDia, type Tarefa } from "../tarefas";
import { nomeCurto } from "./datas";

export function FaixaSemana({ dias, porDia, aberto, hoje }: { dias: string[]; porDia: Record<string, Tarefa[]>; aberto: string; hoje: string }) {
  const sel = useRef<HTMLAnchorElement>(null);
  useEffect(() => { sel.current?.scrollIntoView({ inline: "center", block: "nearest" }); }, [aberto]);
  return (
    <nav aria-label="Dias da semana" className="flex gap-px overflow-x-auto border border-line bg-line [scrollbar-width:none] sm:grid sm:grid-cols-7 sm:overflow-visible">
      {dias.map((d) => {
        const c = contagemDoDia(porDia[d] ?? []);
        const on = d === aberto;
        const eHoje = d === hoje;
        const total = c.pendentes + c.feitas;
        return (
          <Link key={d} ref={on ? sel : undefined} to={`/admin/videos/agenda?dia=${d}`} aria-current={on ? "date" : undefined} className={`flex min-h-16 min-w-[72px] flex-1 flex-col items-center justify-center px-2 py-2 text-center transition-colors duration-150 hover:bg-ink-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc ${on ? "bg-ink-3 text-paper shadow-[inset_0_2px_0_var(--color-acc)]" : "bg-ink-2"} ${d < hoje && !c.atrasada ? "opacity-70" : ""}`}>
            <span className="font-mono text-[11px] text-muted">{eHoje ? "HOJE" : nomeCurto(d)}</span>
            <span className={`font-display text-2xl leading-none ${eHoje ? "text-acc" : "text-paper"}`}>{d.slice(8)}</span>
            <span className="flex items-center gap-1 font-mono text-[11px]">
              {total === 0 ? <span className="text-muted">—</span> : c.pendentes === 0 ? <span className="text-acc">✓</span> : <span className="text-body">{c.pendentes}</span>}
              {c.atrasada && <span aria-label="atrasada" className="h-1.5 w-1.5 bg-warn" />}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
