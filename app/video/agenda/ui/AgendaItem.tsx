// NÚCLEO: um item da agenda de vídeos (marcador, quem faz, situação, "Como fazer" e botão direto).
import { Link } from "react-router";
import type { ItemAgenda, Situacao } from "../agenda";
import { TEXTOS } from "../textos";

const MARCADOR: Record<Situacao, string> = {
  agora: "bg-acc",
  atrasado: "bg-warn",
  falhou: "bg-warn",
  agendado: "border border-muted",
  feito: "bg-acc/40",
  sem: "bg-line-soft",
};
const ROTULO: Record<Situacao, string> = { agora: "AGORA", atrasado: "ATRASADO", falhou: "FALHOU", agendado: "", feito: "FEITO ✓", sem: "—" };

export const horaCurta = (h: number) => `${String(h).padStart(2, "0")}:00`;

export function AgendaItem({ item, compacto }: { item: ItemAgenda; compacto?: boolean }) {
  const t = TEXTOS[item.tipo];
  const alerta = item.situacao === "atrasado" || item.situacao === "falhou";
  const meu = item.quem === "voce";
  const chama = meu && (item.situacao === "agora" || alerta);
  const borda = alerta ? "border-l-2 border-warn" : item.situacao === "agora" ? "border-l-2 border-acc" : "border-l-2 border-line";
  return (
    <li className={`flex flex-col gap-2 bg-ink p-3 ${borda} ${item.situacao === "sem" ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden className={`h-2 w-2 shrink-0 ${MARCADOR[item.situacao]}`} />
        <span className={`min-w-0 flex-1 text-[15px] font-semibold ${item.situacao === "feito" ? "text-muted" : "text-paper"}`}>{t.titulo(item.n)}</span>
        <span className={`border px-1.5 font-mono text-[10px] font-bold ${meu ? "border-acc text-acc" : "border-line-soft text-muted"}`}>{meu ? "VOCÊ" : "AUTO"}</span>
        <span className={`font-mono text-[11px] font-bold ${alerta ? "text-warn" : item.situacao === "agora" ? "text-acc" : "text-muted"}`}>
          {ROTULO[item.situacao] || (item.hora ? horaCurta(item.hora) : "")}
        </span>
      </div>
      <p className="text-sm text-body">{item.detalhe}</p>
      {!compacto && item.situacao !== "feito" && item.situacao !== "sem" && (
        <details open={chama} className="group">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1 font-mono text-[11px] font-bold uppercase text-acc focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc">
            <span aria-hidden className="transition-transform group-open:rotate-90">▸</span> Como fazer
          </summary>
          <ol className="ml-5 flex list-decimal flex-col gap-1 text-sm text-body">
            {t.passos.map((p) => <li key={p}>{p}</li>)}
          </ol>
        </details>
      )}
      {!compacto && chama && t.botao && (
        <Link to={t.link(item.longoId)} className="inline-flex min-h-11 w-full items-center justify-center bg-acc px-4 font-mono text-xs font-bold uppercase text-ink hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acc sm:w-auto sm:self-start">
          {t.botao} →
        </Link>
      )}
    </li>
  );
}
