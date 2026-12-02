import { Outlet, useLocation, useRouteLoaderData } from "react-router";
import { grupoDaUrl } from "~/admin-menus/ativo";
import { AdminSection } from "~/admin-menus/AdminSection";
import { MENUS } from "~/admin-menus/menus";
import type { Pendencia } from "~/admin-menus/tipos";
import { TituloDeGrupo } from "~/components/admin-ui";

// Layout sem endereço próprio: desenha o cabeçalho do grupo (abas + "Precisa de você") acima da página.
export default function AdminGrupo() {
  const { pathname } = useLocation();
  const dados = useRouteLoaderData("routes/admin/layout") as { pendencias?: Pendencia[] } | undefined;
  const grupo = grupoDaUrl(MENUS, pathname);
  const comAbas = Boolean(grupo && grupo.abas.length > 0);
  return (
    <TituloDeGrupo.Provider value={comAbas}>
      {grupo && comAbas && <AdminSection grupo={grupo} pendencias={dados?.pendencias ?? []} />}
      <Outlet />
    </TituloDeGrupo.Provider>
  );
}
