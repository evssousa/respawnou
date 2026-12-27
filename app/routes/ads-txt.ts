// /ads.txt: declara quem pode vender anúncios no site. São duas partes:
//   1. a linha do nosso AdSense (só com ADSENSE_CLIENT configurado);
//   2. o arquivo da WeForAds (conta 1915), lido da origem para acompanhar as atualizações deles.
// Não trocar por redirecionamento: de 17 a 27/12/2026 apontou para o arquivo deles, que deu 404 e derrubou a nossa linha.
import { adsenseClient } from "~/lib/ads";

const WEFORADS_URL = "https://adstxt.weforads.com/1915.txt";
const VALIDADE_MS = 6 * 60 * 60 * 1000;
const NOVA_TENTATIVA_MS = 5 * 60 * 1000;

// Última cópia boa fica em memória: se a WeForAds sair do ar, continuamos servindo a anterior.
let parceiro = "";
let proximaBusca = 0;

async function arquivoParceiro(): Promise<string> {
  if (Date.now() < proximaBusca) return parceiro;
  proximaBusca = Date.now() + NOVA_TENTATIVA_MS;
  try {
    const res = await fetch(WEFORADS_URL, { signal: AbortSignal.timeout(2000) });
    const texto = res.ok ? await res.text() : "";
    // Página de erro ou arquivo de outra conta não substitui a cópia boa.
    if (!/^weforads\.com,\s*1915,/m.test(texto)) throw new Error(`resposta inesperada (HTTP ${res.status})`);
    parceiro = texto.trim() + "\n";
    proximaBusca = Date.now() + VALIDADE_MS;
  } catch (err) {
    console.error("[ads.txt] WeForAds:", err);
  }
  return parceiro;
}

export async function loader() {
  const client = adsenseClient();
  // f08c47fec0942fa0 é o ID fixo do Google na Trustworthy Accountability Group (TAG).
  const nossa = client ? `google.com, ${client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n` : "";
  // Se a nossa linha também vier no arquivo deles, não repete.
  const deles = (await arquivoParceiro()).split("\n").filter((l) => l.trim() !== nossa.trim()).join("\n");
  const body = nossa + deles;
  if (!body) return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
