// Painel → Anúncios → Agenda: extras das matérias patrocinadas (destaque na home, log e lateral) por data.
import { Link } from "react-router";
import type { Route } from "./+types/anuncios-agenda";
import { adminMeta, Card, PageTitle } from "~/components/admin-ui";
import { cx } from "~/components/ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { EXTRAS } from "~/patrocinado/config";
import { agendaDosExtras, proximasVagas } from "~/patrocinado/extras.server";
import { quandoBR } from "~/patrocinado/precos";
import type { ExtraCodigo } from "~/patrocinado/tipos";

export const meta = () => adminMeta("Agenda dos extras");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const [agenda, vagas] = await Promise.all([
    agendaDosExtras().catch(() => []),
    proximasVagas().catch((): Partial<Record<ExtraCodigo, string | null>> => ({})),
  ]);
  return {
    agenda: agenda.map((b) => ({ id: b.id, orderId: b.orderId, kind: b.kind, opcao: b.opcao, startsAt: b.startsAt, endsAt: b.endsAt, anunciante: b.anunciante ?? b.titulo ?? `#${b.orderId}` })),
    vagas,
    agora: new Date().toISOString(),
  };
}

type D = Route.ComponentProps["loaderData"];

export default function AdminAnunciosAgenda({ loaderData: d }: Route.ComponentProps) {
  return (
    <>
      <PageTitle>Agenda dos extras</PageTitle>
      <Agenda agenda={d.agenda} vagas={d.vagas} agora={d.agora} />
    </>
  );
}

/** Agenda dos extras: ativos e agendados nas próximas 2 semanas, por tipo. */
function Agenda({ agenda, vagas, agora }: { agenda: D["agenda"]; vagas: D["vagas"]; agora: string }) {
  const blocos: ExtraCodigo[] = ["home_principal", "home_log", "lateral"];
  return (
    <Card>
      <div className="grid gap-4 lg:grid-cols-3">
        {blocos.map((k) => {
          const itens = agenda.filter((b) => b.kind === k);
          const prox = vagas[k];
          return (
            <div key={k} className="flex flex-col gap-2">
              <p className="font-mono text-xs font-bold uppercase text-body">{EXTRAS[k].nome}</p>
              <ul className="flex flex-col divide-y divide-line border-y border-line">
                {itens.map((b) => {
                  const ativo = Date.parse(b.startsAt) <= Date.parse(agora);
                  return (
                    <li key={b.id} className="flex flex-col gap-1 py-2 text-sm">
                      <span className="font-mono text-xs text-paper">
                        {quandoBR(b.startsAt).replace(" às ", " ")} → {b.endsAt ? quandoBR(b.endsAt).replace(" às ", " ") : "sempre"}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <Link to={`/admin/patrocinado/${b.orderId}`} className="truncate text-body hover:text-acc">
                          #{b.orderId} {b.anunciante}
                        </Link>
                        <span className={cx("px-2 py-0.5 font-mono text-[11px] font-bold uppercase", ativo ? "bg-acc/15 text-acc" : "bg-paper/10 text-paper")}>{ativo ? "ativo" : "agendado"}</span>
                      </span>
                    </li>
                  );
                })}
                {itens.length === 0 && <li className="py-2 text-sm text-muted">Nenhum extra agendado.</li>}
              </ul>
              {prox && <p className="font-mono text-[11px] text-muted">PRÓXIMA VAGA LIVRE: {Date.parse(prox) <= Date.parse(agora) + 60_000 ? "agora" : quandoBR(prox).replace(" às ", " ")}</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
