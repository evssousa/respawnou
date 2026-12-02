// Leitura do painel de visitas para a página /admin (as consultas ficam em app/visitas, módulo copiável).
import { VISITAS } from "~/visitas/config";
import { diaBrasilia, isPeriodo, type Periodo } from "~/visitas/core/dia";
import { agora } from "~/visitas/server/coleta.server";
import { cartoes, dimensoes, paginas, resumoPeriodo, serie30 } from "~/visitas/server/consultas.server";

export async function carregarVisitas(request: Request) {
  const url = new URL(request.url);
  const rawP = url.searchParams.get("p");
  const periodo: Periodo = isPeriodo(rawP) && rawP !== "ontem" ? rawP : "7d";
  const tipo = url.searchParams.get("tipo") ?? "tudo";
  const filtro = VISITAS.filtros.some((f) => f.id === tipo) ? tipo : "tudo";
  const mais = url.searchParams.get("mais") === "1";
  const hoje = diaBrasilia();
  try {
    const [c, serie, pag, dims, resumo] = await Promise.all([cartoes(hoje), serie30(hoje), paginas(periodo, hoje, filtro, mais ? 25 : 10), dimensoes(periodo, hoje), resumoPeriodo(periodo, hoje)]);
    const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date());
    return { erro: false as const, dados: { hoje, hora, desde: c.total.desde, agora: agora(), periodo, filtro, mais, cartoes: c, serie, paginas: pag, dims, resumo } };
  } catch (e) {
    console.error(`[visitas] não consegui ler o painel: ${String((e as Error)?.message ?? e).slice(0, 120)}`);
    return { erro: true as const };
  }
}
