// Busca de matérias publicadas para o painel de link do editor visual (só admin). GET /admin/busca-materias?q=
import type { Route } from "./+types/busca-materias";
import { requireAdmin } from "~/lib/admin/auth.server";
import { listPosts } from "~/lib/admin/data.server";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (q.length < 3) return Response.json({ itens: [] }, { headers: { "Cache-Control": "no-store" } });
  const { rows } = await listPosts({ q, status: "published", page: 1 });
  return Response.json(
    { itens: rows.slice(0, 6).map((r) => ({ titulo: r.title, url: `/${r.section}/${r.slug}` })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
