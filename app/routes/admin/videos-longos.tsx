// NÚCLEO (copiar igual para outro site)
// A tela antiga dos vídeos longos foi trocada pela página do YouTube (docs/video-horizontal-pagina.md, YP13): os links antigos
// (/admin/videos/longos e /admin/videos/longos/:id) seguem funcionando e levam para a nova, com o mesmo id e a mesma mensagem.
// Pode ser apagado (junto das 2 rotas em app/routes.ts) uma semana depois de o dono confirmar que não usa mais o endereço antigo.
import { redirect } from "react-router";
import type { Route } from "./+types/videos-longos";

export function loader({ request, params }: Route.LoaderArgs) {
  const url = new URL(request.url);
  return redirect(`/admin/videos/youtube${params.id ? `/${Number(params.id) || ""}` : ""}${url.search}`);
}
