// NÚCLEO: cartão "Hoje nos vídeos": o que é do dono, o que sai sozinho e a próxima tarefa.
import { Link } from "react-router";
import { Card } from "~/components/admin-ui";
import { diaDaSemana } from "../../longo/calendario";
import type { Agenda } from "../agenda.server";
import { NOMES_DIA, TEXTOS } from "../textos";
import { AgendaItem, horaCurta } from "./AgendaItem";

export const diaCurto = (dia: string) => `${dia.slice(8)}/${dia.slice(5, 7)}`;
export const nomeDoDia = (dia: string) => NOMES_DIA[diaDaSemana(dia)];

export function HojeNosVideos({ agenda, semLink }: { agenda: Agenda; semLink?: boolean }) {
  const { hoje, hojeDia, semanaA } = agenda;
  const p = hoje.proximo;
  return (
    <Card title="Hoje nos vídeos">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase text-muted">
          {nomeDoDia(hojeDia)}, {diaCurto(hojeDia)} · {semanaA ? "semana com Lista" : "semana sem Lista"}
        </p>
        {!semLink && <Link to="/admin/videos/agenda" className="font-mono text-xs font-bold text-acc">VER A SEMANA →</Link>}
      </div>
      <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-2">
          <h3 className="font-mono text-[11px] font-bold uppercase text-paper">Sua parte</h3>
          {hoje.voce.length ? (
            <ul className="flex flex-col gap-3">{hoje.voce.map((i) => <AgendaItem key={`${i.tipo}-${i.dia}-${i.n ?? 0}`} item={i} />)}</ul>
          ) : (
            <p className="text-sm text-acc">✓ Nada para você hoje nos vídeos.</p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="font-mono text-[11px] font-bold uppercase text-paper">Sai sozinho</h3>
          {hoje.auto.length ? (
            <ul className="flex flex-col gap-3">{hoje.auto.map((i) => <AgendaItem key={`${i.tipo}-${i.n ?? 0}`} item={i} compacto />)}</ul>
          ) : (
            <p className="text-sm text-muted">Nada automático hoje.</p>
          )}
        </div>
      </div>
      {p && (
        <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
          Próxima tarefa sua: <span className="text-paper">{nomeDoDia(p.dia)}, {diaCurto(p.dia)}</span> às {horaCurta(p.hora)} · {TEXTOS[p.tipo].titulo(p.n)}
        </p>
      )}
    </Card>
  );
}
