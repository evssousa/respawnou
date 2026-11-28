// Números do mídia kit [SITE: adaptador]. Automáticos: visitas (módulo app/visitas), matérias publicadas e jogos do
// Arcade. Manuais: settings.media_kit. Sem banco ou com erro, nenhum número automático aparece (nunca dados de exemplo).
import { hasDatabase, query } from "~/lib/db.server";
import { ARCADE_GAMES } from "~/lib/arcade";
import { lerManual } from "./manual.server";
import { estadoManual, formatDateBR, periodoVisitas, pct, todayInBrazil, type Aparelhos, type DadosKit, type Numero } from "./regras";

let cache: { em: number; d: DadosKit } | null = null;

export async function dadosKit(): Promise<DadosKit> {
  if (cache && Date.now() - cache.em < 10 * 60_000) return cache.d;
  const hoje = todayInBrazil();
  const numeros: Numero[] = [];
  let visitas: DadosKit["visitas"] = null;
  let coletaDesde: string | null = null;
  let aparelhos: Aparelhos | null = null;
  const porEditoria: Record<string, number> = {};

  if (hasDatabase()) {
    try {
      const [ini] = await query<{ desde: string | null }>("SELECT MIN(day) AS desde FROM visit_daily WHERE visitors > 0");
      coletaDesde = ini?.desde ? String(ini.desde).slice(0, 10) : null;
      visitas = periodoVisitas(coletaDesde, hoje);
      if (visitas) {
        const p = [visitas.de, visitas.ate];
        const [t] = await query<{ v: number | null; pv: number | null }>("SELECT SUM(visitors) AS v, SUM(pageviews) AS pv FROM visit_daily WHERE day BETWEEN ? AND ?", p);
        const dims = await query<{ dim: string; value: string; n: number }>(
          "SELECT dim, value, SUM(n) AS n FROM visit_dims WHERE day BETWEEN ? AND ? AND dim IN ('aparelho','origem') GROUP BY dim, value",
          p,
        );
        const soma = (dim: string, f: (v: string) => boolean = () => true) =>
          dims.filter((d) => d.dim === dim && f(d.value)).reduce((s, d) => s + Number(d.n), 0);
        const apoio = `Últimos ${visitas.dias} dias · contagem própria`;
        const v = Number(t?.v ?? 0);
        const pv = Number(t?.pv ?? 0);
        if (v > 0) numeros.push({ id: "visitantes", rotulo: "Visitantes", valor: v, apoio, auto: true, destaque: true });
        if (pv > 0) numeros.push({ id: "paginas", rotulo: "Páginas vistas", valor: pv, apoio, auto: true });
        if (v > 0) numeros.push({ id: "media", rotulo: "Visitantes por dia", valor: Math.round(v / visitas.dias), apoio: `Média dos últimos ${visitas.dias} dias`, auto: true });
        const totAp = soma("aparelho");
        const cel = pct(soma("aparelho", (x) => x === "celular"), totAp);
        if (cel != null && cel > 0) numeros.push({ id: "celular", rotulo: "Leem no celular", valor: cel, sufixo: "%", apoio, auto: true });
        const totOrigem = soma("origem", (x) => x !== "interno");
        const busca = pct(soma("origem", (x) => x === "busca"), totOrigem);
        if (busca != null && busca > 0) numeros.push({ id: "busca", rotulo: "Chegam pela busca", valor: busca, sufixo: "%", apoio, auto: true });
        if (totAp >= 100) {
          const a = (x: string) => pct(soma("aparelho", (y) => y === x), totAp) ?? 0;
          aparelhos = { celular: a("celular"), computador: a("computador"), tablet: a("tablet") };
        }
      }
      const eds = await query<{ section: string; n: number }>(
        "SELECT section, COUNT(*) AS n FROM posts WHERE status = 'published' AND published_at <= UTC_TIMESTAMP() AND sponsor_order_id IS NULL GROUP BY section",
      );
      let total = 0;
      for (const e of eds) {
        porEditoria[e.section] = Number(e.n);
        total += Number(e.n);
      }
      if (total > 0) numeros.push({ id: "materias", rotulo: "Matérias publicadas", valor: total, apoio: `Em ${formatDateBR(hoje)} · contagem do site`, auto: true });
    } catch (e) {
      console.error("[midia-kit] números:", e);
      visitas = null;
      aparelhos = null;
      numeros.length = 0;
    }
  }

  numeros.push({ id: "arcade", rotulo: "Jogos no Arcade", valor: ARCADE_GAMES.length, apoio: "Jogos próprios, grátis", auto: true });

  const manual = await lerManual();
  if (estadoManual(manual.instagram, hoje) === "ok")
    numeros.push({ id: "instagram", rotulo: "Seguidores no Instagram", valor: manual.instagram.valor!, apoio: `@respawnou.com.br · informado em ${formatDateBR(manual.instagram.data!)}`, auto: false });
  if (estadoManual(manual.indexadas, hoje) === "ok")
    numeros.push({ id: "indexadas", rotulo: "Páginas no Google", valor: manual.indexadas.valor!, apoio: `Google Search Console · informado em ${formatDateBR(manual.indexadas.data!)}`, auto: false });

  const d: DadosKit = { hoje, visitas, coletaDesde, numeros, aparelhos, porEditoria };
  cache = { em: Date.now(), d };
  return d;
}

export const limparCacheKit = () => {
  cache = null;
};
