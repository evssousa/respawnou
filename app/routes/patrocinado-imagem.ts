// Miniatura de uma imagem do pedido para o próprio cliente (só com o token certo). Privada: nunca em cache público.
import type { Route } from "./+types/patrocinado-imagem";
import { lerImagem } from "~/patrocinado/arquivos.server";
import { pedidoPorToken } from "~/patrocinado/pedidos.server";

export async function loader({ params }: Route.LoaderArgs) {
  const p = await pedidoPorToken(params.token);
  if (!p || !p.images.some((i) => i.file === params.file)) return new Response("Não encontrado", { status: 404 });
  const buf = await lerImagem(p.id, params.file);
  if (!buf) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
