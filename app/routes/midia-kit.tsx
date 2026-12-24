// /midia-kit: mídia kit do site (noindex, follow; fora do sitemap e do rodapé, linkado do /anuncie). ?pdf=1 abre e já
// chama a impressão ("Salvar como PDF"). Plano: docs/anuncie-midia-kit.md (Parte C).
import { data, redirect } from "react-router";
import type { Route } from "./+types/midia-kit";
import { isAdmin } from "~/lib/admin/auth.server";
import { kitAtivo } from "~/midia-kit/manual.server";
import { seo } from "~/lib/seo";
import { SITE } from "~/lib/site";
import { dadosKit } from "~/midia-kit/dados.server";
import { MidiaKit } from "~/midia-kit/ui/MidiaKit";
import "~/midia-kit/ui/midia-kit.css";
import { carregarPrecos } from "~/patrocinado/precos.server";

export async function loader({ request }: Route.LoaderArgs) {
  const ativo = await kitAtivo();
  // Desativado no painel: o público vai para o /anuncie; o admin logado vê a página (com aviso), sem cache público.
  if (!ativo && !(await isAdmin(request))) throw redirect("/anuncie", 302);
  const [dados, precos] = await Promise.all([dadosKit(), carregarPrecos()]);
  return data(
    { dados, precos, pdf: new URL(request.url).searchParams.get("pdf") === "1", previa: !ativo },
    { headers: { "Cache-Control": ativo ? "public, max-age=600" : "private, no-store" } },
  );
}

export function headers({ loaderHeaders }: Route.HeadersArgs) {
  return loaderHeaders;
}

export const meta = () =>
  seo({
    title: "Mídia kit",
    description: `Mídia kit do ${SITE.name}: público, visitas com fonte e data, editorias, formatos, preços e regras do conteúdo patrocinado.`,
    path: "/midia-kit",
    noindex: true, // "noindex, follow"
  });

export default function MidiaKitRota({ loaderData }: Route.ComponentProps) {
  return (
    <>
      {loaderData.previa && (
        <p className="mx-auto mt-6 max-w-[1000px] border-l-4 border-warn bg-ink-2 px-4 py-3 text-sm text-warn print:hidden">
          Mídia kit DESATIVADO: só você (admin) vê esta página; o público é mandado para o /anuncie. Ative em /admin/anuncios/ajustes → Mídia kit.
        </p>
      )}
      <MidiaKit dados={loaderData.dados} precos={loaderData.precos} pdf={loaderData.pdf} />
    </>
  );
}
