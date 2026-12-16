// Tabela de preços editável no painel (settings.sponsored_prices). Cache de 1 minuto; sem banco ou valor inválido,
// vale o padrão do config.ts. O pedido sempre guarda o preço do momento da aprovação (price_cents).
import { exec, json, query } from "./db";
import { TABELA_PADRAO, type TabelaPrecos } from "./precos";

const CHAVE = "sponsored_prices";
let cache: { em: number; t: TabelaPrecos } | null = null;

const ok = (n: unknown, min: number) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= 10_000_000;

/** Valida e completa com o padrão o que faltar. */
export function normalizar(v: Partial<TabelaPrecos> | null | undefined): TabelaPrecos {
  const t: TabelaPrecos = structuredClone(TABELA_PADRAO);
  for (const k of Object.keys(t.pacotes) as (keyof TabelaPrecos["pacotes"])[]) if (ok(v?.pacotes?.[k], 100)) t.pacotes[k] = v!.pacotes![k];
  for (const k of Object.keys(t.duracoes) as (keyof TabelaPrecos["duracoes"])[]) if (ok(v?.duracoes?.[k], 0)) t.duracoes[k] = v!.duracoes![k];
  for (const k of Object.keys(t.prorrogacao) as (keyof TabelaPrecos["prorrogacao"])[]) if (ok(v?.prorrogacao?.[k], 100)) t.prorrogacao[k] = v!.prorrogacao![k];
  for (const c of Object.keys(t.extras) as (keyof TabelaPrecos["extras"])[]) {
    for (const o of Object.keys(t.extras[c])) if (ok(v?.extras?.[c]?.[o], 100)) t.extras[c][o] = v!.extras![c][o];
    if (typeof v?.extrasAtivos?.[c] === "boolean") t.extrasAtivos[c] = v.extrasAtivos[c];
    // Extra que entrou no código depois de a tabela ser gravada nasce desligado.
    else if (v?.extrasAtivos && typeof v.extrasAtivos === "object") t.extrasAtivos[c] = false;
  }
  return t;
}

export async function carregarPrecos(): Promise<TabelaPrecos> {
  if (cache && Date.now() - cache.em < 60_000) return cache.t;
  try {
    const [r] = await query<{ value: unknown }>("SELECT value FROM settings WHERE name = ?", [CHAVE]);
    cache = { em: Date.now(), t: normalizar(json<Partial<TabelaPrecos> | null>(r?.value, null)) };
  } catch {
    cache = { em: Date.now(), t: TABELA_PADRAO };
  }
  return cache.t;
}

export async function salvarPrecos(t: TabelaPrecos | null) {
  if (t) await exec("INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [CHAVE, JSON.stringify(normalizar(t))]);
  else await exec("DELETE FROM settings WHERE name = ?", [CHAVE]);
  cache = null;
}
