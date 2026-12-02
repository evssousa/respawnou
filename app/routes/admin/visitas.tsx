// Endereço antigo (/admin/visitas): o painel de visitas agora fica na página /admin.
import { redirect } from "react-router";
import type { Route } from "./+types/visitas";
import { requireAdmin } from "~/lib/admin/auth.server";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  return redirect(`/admin${new URL(request.url).search}`, 302);
}
