import { redirect } from "react-router";
import type { Route } from "./+types/atalho";
import { requireAdmin } from "~/lib/admin/auth.server";

// Atalhos de conveniência: /admin/anuncios e /admin/configuracao.
export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const { pathname } = new URL(request.url);
  return redirect(pathname.endsWith("/anuncios") ? "/admin/patrocinado" : "/admin/robo", 302);
}
