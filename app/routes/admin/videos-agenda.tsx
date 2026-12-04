// Agenda de vídeos (/admin/videos/agenda): a semana de domingo a sábado, com o passo a passo (docs/agenda-videos.md).
import type { Route } from "./+types/videos-agenda";
import { adminMeta, Notice, PageTitle } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { carregarAgenda } from "~/video/agenda/agenda.server";
import { AgendaItem } from "~/video/agenda/ui/AgendaItem";
import { diaCurto, HojeNosVideos, nomeDoDia } from "~/video/agenda/ui/HojeNosVideos";

export const meta = () => adminMeta("Agenda de vídeos");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  return { agenda: await carregarAgenda() };
}

export default function AgendaVideos({ loaderData: { agenda } }: Route.ComponentProps) {
  if (!agenda) return <Notice tone="warn">Calendário de vídeos desligado em marca.ts.</Notice>;
  return (
    <>
      <PageTitle aside={<span className="font-mono text-xs font-bold uppercase text-muted">{agenda.semanaA ? "Semana com Lista" : "Semana sem Lista"}</span>}>Agenda de vídeos</PageTitle>
      <HojeNosVideos agenda={agenda} semLink />
      <div className="grid gap-4 lg:grid-cols-2">
        {Object.entries(agenda.semana).map(([dia, itens]) => {
          const eHoje = dia === agenda.hojeDia;
          return (
            <section key={dia} className={`flex flex-col gap-2 border bg-ink-2 p-4 ${eHoje ? "border-acc" : "border-line"} ${dia < agenda.hojeDia ? "opacity-70" : ""}`}>
              <h3 className={`flex items-center gap-2 font-display text-xl uppercase ${eHoje ? "text-acc" : "text-paper"}`}>
                {nomeDoDia(dia)} {diaCurto(dia)}
                {eHoje && <span className="bg-acc px-1.5 font-mono text-[10px] font-bold text-ink">HOJE</span>}
              </h3>
              {itens.length ? <ul className="flex flex-col gap-3">{itens.map((i) => <AgendaItem key={`${i.tipo}-${i.n ?? 0}`} item={i} />)}</ul> : <p className="text-sm text-muted">Dia livre.</p>}
            </section>
          );
        })}
      </div>
      <p className="text-xs text-muted">Horários de Brasília. "AUTO" sai sozinho; "VOCÊ" depende de você.</p>
    </>
  );
}
