// NÚCLEO: cartão "Hoje nos vídeos" do Painel: o checklist de hoje, o que ficou para trás e a próxima tarefa.
import { Link } from "react-router";
import { Card } from "~/components/admin-ui";
import type { Agenda } from "../agenda.server";
import { diaCurto, nomeCurto, nomeDoDia } from "./datas";
import { TarefaLinha } from "./TarefaLinha";

export function HojeNosVideos({ agenda }: { agenda: Agenda }) {
  const { hojeDia, porDia, atrasadas, proxima } = agenda;
  const hoje = porDia[hojeDia] ?? [];
  const pendentes = hoje.filter((t) => t.situacao !== "feita").length;
  return (
    <Card title="Hoje nos vídeos">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase text-muted">{nomeDoDia(hojeDia)}, {diaCurto(hojeDia)}{hoje.length ? ` · ${pendentes} por fazer` : ""}</p>
        <Link to="/admin/videos/agenda" className="font-mono text-xs font-bold text-acc">ABRIR A AGENDA →</Link>
      </div>
      {hoje.length ? (
        <ul className="divide-y divide-line">{hoje.map((t) => <TarefaLinha key={t.chave} t={t} compacta />)}</ul>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-acc">✓ Nada para você hoje nos vídeos.</p>
          {proxima && <p className="text-sm text-muted">Próxima: {nomeCurto(proxima.dia)} {diaCurto(proxima.dia)} · {proxima.titulo}</p>}
        </div>
      )}
      {atrasadas.length > 0 && (
        <Link to={`/admin/videos/agenda?dia=${atrasadas[0].dia}`} className="mt-3 block border-t border-line pt-3 text-sm text-warn hover:underline">
          ■ {atrasadas.length === 1 ? "1 tarefa ficou" : `${atrasadas.length} tarefas ficaram`} para trás →
        </Link>
      )}
    </Card>
  );
}
