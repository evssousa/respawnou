// Números que o dono informa no painel (seguidores, páginas no Google), em settings.media_kit [COMUM]. Cache de 60 s.
import { db, hasDatabase, json, query } from "~/lib/db.server";
import type { ManualKit } from "./regras";

const VAZIO: ManualKit = { instagram: { valor: null, data: null }, indexadas: { valor: null, data: null } };
let cache: { em: number; m: ManualKit } | null = null;

export async function lerManual(): Promise<ManualKit> {
  if (!hasDatabase()) return VAZIO;
  if (cache && Date.now() - cache.em < 60_000) return cache.m;
  try {
    const [r] = await query<{ value: unknown }>("SELECT value FROM settings WHERE name = 'media_kit'");
    const v = json<Partial<ManualKit> | null>(r?.value, null);
    cache = { em: Date.now(), m: { instagram: v?.instagram ?? VAZIO.instagram, indexadas: v?.indexadas ?? VAZIO.indexadas } };
  } catch {
    cache = { em: Date.now(), m: VAZIO };
  }
  return cache.m;
}

export async function salvarManual(m: ManualKit) {
  await db().query("INSERT INTO settings (name, value) VALUES ('media_kit', ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [JSON.stringify(m)]);
  cache = null;
}

// Liga/desliga do mídia kit (settings.media_kit_ativo). Desligado: o público é mandado para /anuncie e o card some
// do /anuncie; o admin logado continua vendo a página (com aviso). Padrão: desligado.
let ativoCache: { em: number; v: boolean } | null = null;

export async function kitAtivo(): Promise<boolean> {
  if (!hasDatabase()) return false;
  if (ativoCache && Date.now() - ativoCache.em < 60_000) return ativoCache.v;
  try {
    const [r] = await query<{ value: unknown }>("SELECT value FROM settings WHERE name = 'media_kit_ativo'");
    ativoCache = { em: Date.now(), v: json<boolean>(r?.value, false) === true };
  } catch {
    ativoCache = { em: Date.now(), v: false };
  }
  return ativoCache.v;
}

export async function definirKitAtivo(v: boolean) {
  await db().query("INSERT INTO settings (name, value) VALUES ('media_kit_ativo', ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [JSON.stringify(v)]);
  ativoCache = null;
}
