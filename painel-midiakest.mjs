// Liga o site do cliente ao painel da Mídia Kest. Copie este arquivo para a raiz do site, sem mudar nada nele.
// Uso no server-app.js, antes dos arquivos estáticos e das rotas:
//   import { painelMidiaKest } from "./painel-midiakest.mjs";
//   app.use(painelMidiaKest({ livres: ["/api/pagamentos/"] }));
// Variáveis: MIDIAKEST_URL e MIDIAKEST_CHAVE. Sem elas, o site funciona normalmente, fora do controle do painel.

const PAGINA = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Site indisponível no momento</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:18px/1.6 system-ui,sans-serif;color:#1b1f1c;background:#fff}main{max-width:32rem;padding:2rem}h1{font-size:2rem;line-height:1.15;margin:0 0 1rem}p{margin:0 0 1rem}a{color:inherit}</style></head>
<body><main><h1>Site indisponível no momento</h1><p>Tente de novo mais tarde.</p><p><a href="%PAINEL%/cliente">Sou responsável por este site</a></p></main></body></html>`;

// Uma pessoa abrindo uma página: o navegador diz que é navegação, não é robô nem pré-carregamento.
const ROBO = /bot|crawl|spider|slurp|preview|monitor|curl|wget|headless|lighthouse|facebookexternalhit|whatsapp/i;
const ehVisita = (h) => h["sec-fetch-mode"] === "navigate" && h["sec-fetch-dest"] === "document" && !/prefetch|prerender/.test(`${h["sec-purpose"] ?? ""}${h.purpose ?? ""}`) && !ROBO.test(h["user-agent"] ?? "");

/**
 * livres: caminhos que continuam respondendo com o site fora do ar. Terminado em "/", vale para tudo o que começa assim.
 * Coloque aqui os avisos de pagamento (webhooks), para nenhuma venda já feita se perder.
 */
export function painelMidiaKest({ url = process.env.MIDIAKEST_URL, chave = process.env.MIDIAKEST_CHAVE, livres = [], cada = 60_000 } = {}) {
  if (!url || !chave) {
    console.warn("[midiakest] sem MIDIAKEST_URL ou MIDIAKEST_CHAVE: este site não responde ao painel");
    return (_req, _res, next) => next();
  }
  const base = new URL(url).origin;
  const pagina = PAGINA.replace("%PAINEL%", base);
  // O teste de saúde do servidor usa /robots.txt: ele precisa responder mesmo com o site fora do ar.
  const abertos = ["/robots.txt", ...livres];
  let ligado = true;
  let falhou = "";
  // Páginas abertas por pessoas desde a última resposta do painel. Só o número: nada sobre quem visitou.
  let visitas = 0;

  const conferir = async () => {
    let problema = "";
    const contadas = Math.min(visitas, 100_000);
    try {
      const r = await fetch(`${base}/api/sites/estado?visitas=${contadas}`, { headers: { Authorization: `Bearer ${chave}` }, redirect: "error", signal: AbortSignal.timeout(8000) });
      const d = r.ok ? await r.json() : null;
      // Painel fora do ar ou resposta estranha: fica como estava. Um problema no painel nunca derruba o site.
      if (typeof d?.ligado === "boolean") {
        visitas -= contadas;
        if (d.ligado !== ligado) console.log(`[midiakest] o painel ${d.ligado ? "colocou o site no ar" : "tirou o site do ar"}`);
        ligado = d.ligado;
      } else problema = `resposta ${r.status}`;
    } catch (e) {
      problema = e?.message ?? "sem resposta";
    }
    if (problema && problema !== falhou) console.warn(`[midiakest] painel: ${problema}. O site continua ${ligado ? "no ar" : "fora do ar"}.`);
    falhou = problema;
  };
  let primeira = conferir().then(() => (primeira = null));
  setInterval(conferir, cada).unref();

  return async (req, res, next) => {
    if (primeira) await primeira;
    const caminho = req.url.split("?")[0];
    if (ligado && req.method === "GET" && ehVisita(req.headers))
      res.on("finish", () => res.statusCode === 200 && String(res.getHeader("content-type") ?? "").startsWith("text/html") && visitas++);
    if (ligado || abertos.some((l) => caminho === l || (l.endsWith("/") && caminho.startsWith(l)))) return next();
    // 503 diz ao Google que é temporário.
    res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "3600" });
    res.end(req.method === "HEAD" ? undefined : pagina);
  };
}
