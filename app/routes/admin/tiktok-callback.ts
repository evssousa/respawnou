// GET /admin/tiktok/callback — volta do login com o TikTok (docs/tiktok.md, TT8). Só admin. Confere o state do cookie,
// troca o código pelos tokens (guardados criptografados) e volta ao painel. Este endereço é o "Redirect URI" do app.
import { redirect } from "react-router";
import type { Route } from "./+types/tiktok-callback";
import { requireAdmin } from "~/lib/admin/auth.server";
import { conectarComCodigo } from "~/social/server/tiktok-conta.server";
import { cookieApagar, estadoConfere, lerCookieState, voltar } from "~/social/server/tiktok-oauth.server";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const url = new URL(request.url);
  const headers = { "Set-Cookie": cookieApagar(), "Cache-Control": "no-store" };
  const erro = url.searchParams.get("error");
  if (erro) {
    const desc = url.searchParams.get("error_description");
    return redirect(voltar("erro", erro === "access_denied" ? "Login cancelado no TikTok." : `O TikTok recusou: ${desc || erro}`), { headers });
  }
  if (!estadoConfere(url.searchParams.get("state"), lerCookieState(request.headers.get("Cookie")))) {
    console.warn("[tiktok] callback com state diferente do cookie: recusado");
    return redirect(voltar("erro", "estado"), { headers });
  }
  const code = url.searchParams.get("code");
  if (!code) return redirect(voltar("erro", "O TikTok não devolveu o código de acesso."), { headers });
  try {
    const r = await conectarComCodigo(code);
    console.log(`[tiktok] conectado: @${r.username ?? "?"}`);
    return redirect(voltar("ok", `conectado-${r.username ?? r.nome ?? ""}`), { headers });
  } catch (e) {
    console.warn(`[tiktok] callback falhou: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return redirect(voltar("erro", `Não deu para conectar: ${String((e as Error)?.message ?? e).slice(0, 150)}`), { headers });
  }
}
