// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Só no teste local (docs/video-horizontal.md, VH0.6): baixa trailer, screenshots e arte de jogos da Steam para
// scripts/video/fixtures/steam/<appid>/ (fora do git). Uso, da raiz do projeto:
//   npx tsx --tsconfig tsconfig.json scripts/video/baixar-steam.ts <appid> <appid> ...
// Formato visto em 2026-11-30: a API não entrega mais MP4 direto, só streaming (`hls_h264`, `dash_h264`, `dash_av1`).
// O trailer é baixado do HLS H.264 pelo próprio ffmpeg (até 90 s, sem recodificar).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { caminhoFfmpeg } from "~/video/gerador.server";

const RAIZ = resolve("scripts/video/fixtures/steam");
const UA = "Mozilla/5.0 (respawnou teste local)";

interface Filme {
  name: string;
  highlight?: boolean;
  mp4?: Record<string, string>;
  webm?: Record<string, string>;
  hls_h264?: string;
  dash_h264?: string;
}

async function baixarArquivo(url: string, destino: string): Promise<boolean> {
  const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
  if (!r?.ok) return false;
  await writeFile(destino, Buffer.from(await r.arrayBuffer()));
  return true;
}

async function um(appid: string, ff: string) {
  const pasta = join(RAIZ, appid);
  await mkdir(pasta, { recursive: true });
  const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=brazilian&cc=BR`, { headers: { "User-Agent": UA } });
  const j = (await r.json()) as Record<string, { success: boolean; data?: Record<string, unknown> }>;
  const d = j[appid]?.data;
  if (!d) throw new Error(`appid ${appid}: a Steam não devolveu dados`);
  const nome = String(d.name ?? appid);
  const filmes = (d.movies as Filme[] | undefined) ?? [];
  const filme = filmes.find((m) => m.highlight) ?? filmes[0];
  let trailer = "";
  if (filme && !existsSync(join(pasta, "trailer.mp4"))) {
    const direto = filme.mp4?.max ?? filme.mp4?.["480"] ?? filme.webm?.max;
    if (direto) {
      if (await baixarArquivo(direto, join(pasta, "trailer.mp4"))) trailer = "mp4";
    } else if (filme.hls_h264) {
      const p = spawnSync(ff, ["-y", "-hide_banner", "-loglevel", "error", "-user_agent", UA, "-i", filme.hls_h264, "-t", "90", "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy", "-bsf:a", "aac_adtstoasc", join(pasta, "trailer.mp4")], { encoding: "utf8" });
      trailer = p.status === 0 ? "hls" : `falhou: ${String(p.stderr).slice(-200)}`;
    }
  } else if (existsSync(join(pasta, "trailer.mp4"))) trailer = "já existia";
  const shots = ((d.screenshots as { path_full: string }[] | undefined) ?? []).slice(0, 6);
  let n = 0;
  for (const [i, s] of shots.entries()) if (existsSync(join(pasta, `img${i}.jpg`)) || (await baixarArquivo(s.path_full, join(pasta, `img${i}.jpg`)))) n++;
  const arte = (await baixarArquivo(`https://cdn.akamai.steamstatic.com/steam/apps/${appid}/library_hero.jpg`, join(pasta, "arte.jpg"))) || (d.header_image ? await baixarArquivo(String(d.header_image), join(pasta, "arte.jpg")) : false);
  const info = {
    appid: Number(appid),
    nome,
    publishers: d.publishers ?? [],
    lancamento: (d.release_date as { date?: string } | undefined)?.date ?? null,
    preco: (d.price_overview as { final_formatted?: string } | undefined)?.final_formatted ?? (d.is_free ? "Grátis" : null),
    plataformas: Object.entries((d.platforms as Record<string, boolean>) ?? {}).filter(([, v]) => v).map(([k]) => k),
    metacritic: (d.metacritic as { score?: number } | undefined)?.score ?? null,
    trailer: filme?.name ?? null,
  };
  await writeFile(join(pasta, "info.json"), JSON.stringify(info, null, 2));
  console.log(`${appid} ${nome}: trailer ${trailer || "sem"} · ${n} screenshots · arte ${arte ? "ok" : "sem"}`);
}

const ids = process.argv.slice(2).filter((x) => /^\d+$/.test(x));
if (!ids.length) {
  console.error("Uso: npx tsx --tsconfig tsconfig.json scripts/video/baixar-steam.ts <appid> <appid> ...");
  process.exit(1);
}
const ff = await caminhoFfmpeg();
for (const id of ids) await um(id, ff).catch((e) => console.error(`${id}: ${(e as Error).message}`));
