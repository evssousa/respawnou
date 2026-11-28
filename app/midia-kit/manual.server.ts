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
