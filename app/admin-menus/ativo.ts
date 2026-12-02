// Núcleo copiável: descobre grupo e aba pelo caminho, e soma selos de pendência.
import type { Aba, Grupo, GrupoId, Pendencia } from "./tipos";

function casa(pathname: string, prefixo: string, exato?: boolean) {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (exato) return p === prefixo;
  return p === prefixo || p.startsWith(prefixo + "/");
}

export function abaDoGrupo(grupo: Grupo, pathname: string): Aba | null {
  // /admin (exato) só vale para a aba exata; as demais abas vêm primeiro.
  for (const a of grupo.abas) if (a.prefixos.some((x) => casa(pathname, x, a.exato))) return a;
  return null;
}

export function grupoDaUrl(menus: Grupo[], pathname: string): Grupo | null {
  for (const g of menus) {
    if (g.abas.length) {
      if (abaDoGrupo(g, pathname)) return g;
    } else if (g.prefixos?.some((x) => casa(pathname, x, g.exato))) return g;
  }
  return null;
}

export function abaAtiva(menus: Grupo[], grupo: GrupoId, pathname: string): string | null {
  const g = menus.find((m) => m.id === grupo);
  return g ? (abaDoGrupo(g, pathname)?.id ?? null) : null;
}

/** Soma só as pendências de tom "warn" do grupo (e da aba, se informada). */
export function somaSelo(pendencias: Pendencia[], grupo: GrupoId, aba?: string): number {
  return pendencias.filter((p) => p.grupo === grupo && p.tom === "warn" && (!aba || p.aba === aba)).reduce((s, p) => s + p.n, 0);
}
