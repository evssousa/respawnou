// Aviso do Mercado Pago (webhook, evento "Order") das matérias patrocinadas (docs/patrocinado.md, PT9).
// Nunca confia no corpo: consulta a order na API. Order de outro site da mesma conta é ignorada com 200.
// A assinatura é conferida e a falha fica no histórico, mas não bloqueia: o que publica é a consulta à API.
import type { Route } from "./+types/api.patrocinado-mp";
import { hasDatabase } from "~/lib/db.server";
import { assinaturaValida } from "~/patrocinado/mercadopago.server";
import { evento } from "~/patrocinado/pedidos.server";
import { processarOrder } from "~/patrocinado/publicar.server";

export const loader = () => new Response("ok", { headers: { "Cache-Control": "no-store" } });

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST" || !hasDatabase()) return new Response("ok");
  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as { type?: string; topic?: string; action?: string; data?: { id?: string | number } };
  const type = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? body.type ?? body.topic ?? "";
  const id = String(url.searchParams.get("data.id") ?? body.data?.id ?? url.searchParams.get("id") ?? "");

  if (type !== "order" || !id) {
    await evento(null, "mp_aviso", { type, id, acao: body.action, ignorado: true });
    return new Response("ok");
  }
  if (assinaturaValida(request, id) === false) await evento(null, "erro", { onde: "aviso", msg: "assinatura inválida (processado mesmo assim pela consulta à API)", id });
  try {
    return new Response(await processarOrder(id));
  } catch (e) {
    console.error("[patrocinado] aviso:", e);
    return new Response("erro", { status: 500 }); // o Mercado Pago tenta de novo
  }
}
