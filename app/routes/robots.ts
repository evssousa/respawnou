import { absoluteUrl } from "~/lib/site";

export function loader() {
  const body = `User-agent: *
Allow: /
Disallow: /busca
Disallow: /admin
Disallow: /api/
Disallow: /pedido-patrocinado/

Sitemap: ${absoluteUrl("/sitemap.xml")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
