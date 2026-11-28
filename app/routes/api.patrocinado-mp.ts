// Aviso de pagamento do Mercado Pago (webhook) das matérias patrocinadas (docs/patrocinado.md, PT9).
// Nunca confia no corpo: consulta o pagamento na API. Pagamento de outro site da mesma conta é ignorado com 200.
import type { Route } from "./+types/api.patrocinado-mp";
import { hasDatabase } from "~/lib/db.server";
import { assinaturaValida } from "~/patrocinado/mercadopago.server";
import { evento } from "~/patrocinado/pedidos.server";
import { processarPagamento } from "~/patrocinado/publicar.server";

export const loader = () => new Response("ok", { headers: { "Cache-Control": "no-store" } });

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST" || !hasDatabase()) return new Response("ok");
  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as { type?: string; topic?: string; action?: string; data?: { id?: string | number } };
  const type = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? body.type ?? body.topic ?? "";
  const id = String(url.searchParams.get("data.id") ?? body.data?.id ?? url.searchParams.get("id") ?? "");

  if (type !== "payment" || !id) {
    await evento(null, "mp_aviso", { type, id, ignorado: true });
    return new Response("ok");
  }
  if (!assinaturaValida(request, id)) {
    await evento(null, "erro", { onde: "aviso", msg: "assinatura inválida", id });
    return new Response("assinatura inválida", { status: 401 });
  }
  try {
    const res = await processarPagamento(id);
    return new Response(res);
  } catch (e) {
    console.error("[patrocinado] aviso:", e);
    return new Response("erro", { status: 500 }); // o Mercado Pago tenta de novo
  }
}
