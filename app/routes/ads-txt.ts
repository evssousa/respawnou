// /ads.txt: declara quem pode vender anúncios no site. Só a linha do nosso AdSense (de ADSENSE_CLIENT).
import { adsenseClient } from "~/lib/ads";

export function loader() {
  const client = adsenseClient();
  const headers = { "Content-Type": "text/plain; charset=utf-8" };
  if (!client) return new Response("Not found\n", { status: 404, headers });
  // f08c47fec0942fa0 é o ID fixo do Google na Trustworthy Accountability Group (TAG).
  return new Response(`google.com, ${client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`, { headers: { ...headers, "Cache-Control": "public, max-age=3600" } });
}
