import { Link, useRouteLoaderData } from "react-router";
import "~/visitas/ui/visitas.css";
import type { Route } from "./+types/home";
import { adminMeta, Card, PageTitle, Pill, Stat, when } from "~/components/admin-ui";
import { MENUS } from "~/admin-menus/menus";
import type { Pendencia } from "~/admin-menus/tipos";
import { requireAdmin } from "~/lib/admin/auth.server";
import { dashboard, getSettings } from "~/lib/admin/data.server";
import { carregarVisitas } from "~/lib/admin/visitas-loader.server";
import { Painel as PainelVisitas } from "~/visitas/ui/Painel";
import { carregarAgenda } from "~/video/agenda/agenda.server";
import { HojeNosVideos } from "~/video/agenda/ui/HojeNosVideos";

export const meta = () => adminMeta("Painel");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const [d, settings, visitas, agenda] = await Promise.all([dashboard(), getSettings(), carregarVisitas(request), carregarAgenda().catch(() => null)]);
  return { ...d, settings, visitas, agenda };
}

export default function AdminHome({ loaderData: d }: Route.ComponentProps) {
  const layoutData = useRouteLoaderData("routes/admin/layout") as { pendencias?: Pendencia[] } | undefined;
  const itens: { grupo: string; texto: string; to: string; tom: "warn" | "acc" }[] = [...(layoutData?.pendencias ?? [])];
  if (d.posts.drafts > 0) itens.push({ grupo: "materias", texto: `${d.posts.drafts} rascunho(s) esperando revisão`, to: "/admin/materias?status=draft", tom: "acc" });
  const rotulo = (id: string) => MENUS.find((g) => g.id === id)?.rotuloCurto ?? id;
  return (
    <>
      <PageTitle>Painel</PageTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Publicadas hoje" value={`${d.posts.today}/${d.settings.posts_per_day}`} />
        <Stat label="Últimos 7 dias" value={d.posts.week} />
        <Stat label="Total no ar" value={d.posts.total} />
        <Stat label="Pautas na fila (48 h)" value={d.queue.fresh} tone={d.queue.fresh === 0 ? "warn" : undefined} />
      </div>

      {d.agenda && <HojeNosVideos agenda={d.agenda} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Últimas execuções do robô">
          <ul className="flex flex-col divide-y divide-line">
            {d.runs.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-2 text-sm">
                <span className="flex items-center gap-2">
                  <Pill status={r.status} />
                  <span className="font-mono text-xs font-bold text-paper">{r.job}</span>
                  <span className="ml-auto font-mono text-xs text-muted">{when(r.started_at)}</span>
                </span>
                {r.message && <span className="line-clamp-2 text-body">{r.message}</span>}
              </li>
            ))}
          </ul>
          <Link to="/admin/robo" className="mt-3 inline-block font-mono text-xs font-bold text-acc">
            VER TUDO →
          </Link>
        </Card>

        <Card title="Precisa de você">
          {itens.length === 0 ? (
            <p className="text-sm text-muted">Nada pendente.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {itens.map((p) => (
                <li key={p.texto} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-20 shrink-0 font-mono text-[10px] uppercase text-muted">{rotulo(p.grupo)}</span>
                  <Link to={p.to} className={p.tom === "warn" ? "text-warn underline" : "text-paper underline"}>
                    {p.texto}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {d.visitas.erro ? (
        <p role="alert" className="border-l-4 border-warn bg-ink-2 px-4 py-3 text-sm text-warn">
          Não deu para ler as visitas agora.{" "}
          <Link to="/admin" reloadDocument className="underline">
            Tentar de novo
          </Link>
        </p>
      ) : (
        <PainelVisitas d={d.visitas.dados} />
      )}
    </>
  );
}
