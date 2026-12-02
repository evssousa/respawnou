import { Outlet, type ShouldRevalidateFunctionArgs } from "react-router";
import type { Route } from "./+types/layout";
import { pendencias } from "~/admin-menus/pendencias.server";
import { AdminShell } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { hasDatabase } from "~/lib/db.server";

// Tudo dentro de /admin (menos login/sair) passa por aqui: sem sessão, vai para o login.
export async function loader({ request }: Route.LoaderArgs) {
  const email = await requireAdmin(request);
  const hasDb = hasDatabase();
  return { email, hasDb, pendencias: hasDb ? await pendencias() : [] };
}

// Recalcula as pendências só ao trocar de página ou depois de uma ação (não a cada atualização automática, nem em ?aba=).
export function shouldRevalidate({ currentUrl, nextUrl, formMethod }: ShouldRevalidateFunctionArgs) {
  if (formMethod && formMethod.toUpperCase() !== "GET") return true;
  return currentUrl.pathname !== nextUrl.pathname;
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  return (
    <AdminShell email={loaderData.email} pendencias={loaderData.pendencias}>
      {loaderData.hasDb ? <Outlet /> : <p className="text-warn">Sem banco de dados configurado (DB_NAME/DB_USER): o painel precisa do MySQL.</p>}
    </AdminShell>
  );
}
