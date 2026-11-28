// /midia-kit: mídia kit do site (noindex, follow; fora do sitemap e do rodapé, linkado do /anuncie). ?pdf=1 abre e já
// chama a impressão ("Salvar como PDF"). Plano: docs/anuncie-midia-kit.md (Parte C).
import type { Route } from "./+types/midia-kit";
import { seo } from "~/lib/seo";
import { SITE } from "~/lib/site";
import { dadosKit } from "~/midia-kit/dados.server";
import { MidiaKit } from "~/midia-kit/ui/MidiaKit";
import "~/midia-kit/ui/midia-kit.css";
import { carregarPrecos } from "~/patrocinado/precos.server";

export async function loader({ request }: Route.LoaderArgs) {
  const [dados, precos] = await Promise.all([dadosKit(), carregarPrecos()]);
  return { dados, precos, pdf: new URL(request.url).searchParams.get("pdf") === "1" };
}

export function headers() {
  return { "Cache-Control": "public, max-age=600" };
}

export const meta = () =>
  seo({
    title: "Mídia kit",
    description: `Mídia kit do ${SITE.name}: público, visitas com fonte e data, editorias, formatos, preços e regras do conteúdo patrocinado.`,
    path: "/midia-kit",
    noindex: true, // "noindex, follow"
  });

export default function MidiaKitRota({ loaderData }: Route.ComponentProps) {
  return <MidiaKit dados={loaderData.dados} precos={loaderData.precos} pdf={loaderData.pdf} />;
}
