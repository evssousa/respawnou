// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Passos 2 a 4 de um vídeo: conferir, montar e publicar (docs/video-horizontal-pagina.md). Esqueleto do YP0: o conteúdo entra nos próximos passos.
import { isRouteErrorResponse } from "react-router";
import type { Route } from "./+types/videos-youtube-video";
import { adminMeta, Notice, PageTitle } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { hasDatabase } from "~/lib/db.server";

export const meta = () => adminMeta("Vídeos do YouTube");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  return { semBanco: !hasDatabase() };
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const msg = isRouteErrorResponse(error) ? String(error.data ?? error.statusText) : error instanceof Error ? error.message : "Erro desconhecido";
  return (
    <>
      <PageTitle>Vídeos do YouTube</PageTitle>
      <Notice tone="warn">{msg}</Notice>
      <p className="mt-3 text-xs text-muted">Copie esta mensagem e mande no chat para eu corrigir.</p>
    </>
  );
}

export default function VideosYoutubeVideo({ loaderData: d }: Route.ComponentProps) {
  if (d.semBanco) return <Notice tone="warn">Sem banco de dados neste ambiente.</Notice>;
  return <PageTitle>Vídeos do YouTube</PageTitle>;
}
