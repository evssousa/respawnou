// Imagem privada de um pedido de patrocínio (só o admin; usada no painel e na prévia do rascunho).
import type { Route } from "./+types/patrocinado-arquivo";
import { requireAdmin } from "~/lib/admin/auth.server";
import { lerImagem } from "~/patrocinado/arquivos.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAdmin(request);
  const buf = await lerImagem(Number(params.id), params.file);
  if (!buf) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });
}
