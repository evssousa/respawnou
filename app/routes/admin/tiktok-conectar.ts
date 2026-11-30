// GET /admin/tiktok/conectar — começa o login com o TikTok (docs/tiktok.md, TT8). Só admin. O botão do painel é um <a href>
// comum (navegação de documento), não <Link>: esta rota só redireciona.
import { redirect } from "react-router";
import type { Route } from "./+types/tiktok-conectar";
import { requireAdmin } from "~/lib/admin/auth.server";
import { chaveOk } from "~/social/server/cripto.server";
import { cookieState, novoState, voltar } from "~/social/server/tiktok-oauth.server";
import { temCredenciais, urlAutorizacao } from "~/social/server/tiktok.server";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  if (!temCredenciais()) return redirect(voltar("erro", "Faltam TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET no Coolify."));
  if (!chaveOk()) return redirect(voltar("erro", "Falta a SOCIAL_KEY no Coolify (64 caracteres hexadecimais)."));
  const state = novoState();
  return redirect(urlAutorizacao(state), { headers: { "Set-Cookie": cookieState(state), "Cache-Control": "no-store" } });
}
