// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Fonte Steam do vídeo (docs/video-horizontal.md, VH3): trailer oficial, screenshots e arte de um jogo, baixados para
// MEDIA_DIR/video/fontes/<appid>/ com cache de 7 dias. Um download por vez. Nunca lança erro: sem material = null.
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { mediaDir } from "../../../server-paths.mjs";
import { MARCA } from "~/marca";
import { steamGame } from "~/lib/robot/enrich.server";
import { comandoTarjas, lerTarjas } from "../../../scripts/video/horizontal";
import { comandoMedirLufs, comandoPretos, lerLufs, lerPretos } from "../../../scripts/video/horizontal-tv";
import { candidatos, comandoCortes, lerCortes, lerDuracao } from "../../../scripts/video/videoclip";
import { query } from "../db";
import { caminhoFfmpeg, rodar } from "../gerador.server";
import { cacheValido, comandoBaixarHls, creditoTrailer, escolherFilme, ordenarFilmes, origemDoFilme, STEAM_FONTE, type FilmeSteam } from "./steam";

export interface MateriaisSteam {
  appid: number;
  nome: string;
  /** Caminhos absolutos no disco. */
  trailer: string | null;
  imagens: string[];
  arte: string | null;
  credito: string;
  publishers: string[];
  /** Quando foi baixado (ms). */
  baixadoEm: number;
  /** true = veio do cache, sem rede. */
  doCache?: boolean;
}

/** Análise do trailer guardada ao lado dele (cortes de cena e tarjas pretas): a 2ª montagem não refaz (~45 s por trailer no PC). */
export interface AnaliseTrailer {
  dur: number;
  pts: number[];
  tarjas: string | null;
  /** Tamanho do arquivo analisado (se o trailer mudar, a análise é refeita). */
  bytes: number;
  /** Estilo TV: o trailer tem faixa de áudio e quanto ela mede (LUFS integrado; null = não medido ou sem áudio). */
  temAudio?: boolean;
  lufs?: number | null;
  /** Trechos de tela preta ([início, fim] em s), para o estilo TV não cortar neles. */
  pretos?: [number, number][];
}

export const dirFontes = () => join(mediaDir(), "video", "fontes");
const ua = () => `Mozilla/5.0 (${MARCA.video.userAgent})`;

// Um download por vez (o servidor tem 1 núcleo e a Steam não gosta de rajada).
let fila: Promise<unknown> = Promise.resolve();
function umPorVez<T>(f: () => Promise<T>): Promise<T> {
  const p = fila.then(f, f);
  fila = p.catch(() => undefined);
  return p;
}

async function baixarArquivo(url: string, destino: string, limite = 20 * 1024 * 1024): Promise<boolean> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": ua() }, signal: AbortSignal.timeout(90_000) });
    if (!r.ok) return false;
    if (Number(r.headers.get("content-length") ?? 0) > limite) return false;
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length > limite || b.length < 1000) return false;
    await writeFile(destino, b);
    return true;
  } catch {
    return false;
  }
}

async function lerCache(appid: number): Promise<MateriaisSteam | null> {
  try {
    const m = JSON.parse(await readFile(join(dirFontes(), String(appid), "info.json"), "utf8")) as MateriaisSteam;
    if (!cacheValido(m.baixadoEm, Date.now())) return null;
    if (m.trailer && !existsSync(m.trailer)) return null;
    // Sem trailer no cache: pode ter sido falha passageira (rede, ffmpeg). Tenta de novo depois de 30 min, não só em 7 dias.
    if (!m.trailer && Date.now() - m.baixadoEm > 30 * 60_000) return null;
    if (m.imagens.some((x) => !existsSync(x))) return null;
    return { ...m, doCache: true };
  } catch {
    return null;
  }
}

/** Ficha do jogo na appdetails (null: sem dados, não é jogo ou falha de rede). */
async function dadosApp(appid: number): Promise<Record<string, unknown> | null> {
  const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=brazilian&cc=BR`, {
    headers: { "User-Agent": ua() },
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!r?.ok) return null;
  const j = (await r.json().catch(() => null)) as Record<string, { success: boolean; data?: Record<string, unknown> }> | null;
  const d = j?.[String(appid)]?.data;
  return !d || (d.type && d.type !== "game") ? null : d;
}

/** Baixa um trailer para `destino` (direto ou HLS, até 90 s e 120 MB). */
async function baixarFilme(filme: FilmeSteam, destino: string): Promise<boolean> {
  const origem = origemDoFilme(filme);
  if (!origem) return false;
  if (origem.tipo === "direto") return baixarArquivo(origem.url, destino, STEAM_FONTE.maxBytes);
  const ok = await rodar(await caminhoFfmpeg(), comandoBaixarHls(origem.url, destino, ua()), dirname(destino)).then(
    () => true,
    () => false,
  );
  if (ok && existsSync(destino) && (await stat(destino)).size <= STEAM_FONTE.maxBytes) return true;
  await rm(destino, { force: true });
  return false;
}

async function baixar(appid: number): Promise<MateriaisSteam | null> {
  const d = await dadosApp(appid);
  if (!d) return null;
  const pasta = join(dirFontes(), String(appid));
  await rm(pasta, { recursive: true, force: true });
  await mkdir(pasta, { recursive: true });

  const filme = escolherFilme(d.movies as FilmeSteam[] | undefined);
  const trailer = filme && (await baixarFilme(filme, join(pasta, "trailer.mp4"))) ? join(pasta, "trailer.mp4") : null;
  if (!trailer) console.warn(`[steam] appid ${appid}: ${filme ? `falha ao baixar o trailer (${origemDoFilme(filme)?.tipo})` : `a Steam não lista trailer baixável (${Array.isArray(d.movies) ? d.movies.length : 0} filmes)`}`);
  const imagens: string[] = [];
  const shots = ((d.screenshots as { path_full: string }[] | undefined) ?? []).slice(0, STEAM_FONTE.maxScreenshots);
  for (const s of shots) {
    const destino = join(pasta, `img${imagens.length}.jpg`);
    if (await baixarArquivo(s.path_full, destino)) imagens.push(destino);
  }
  const arteDestino = join(pasta, "arte.jpg");
  const arte =
    (await baixarArquivo(`https://cdn.akamai.steamstatic.com/steam/apps/${appid}/library_hero.jpg`, arteDestino)) ||
    (d.header_image ? await baixarArquivo(String(d.header_image), arteDestino) : false);
  if (!trailer && !imagens.length) {
    await rm(pasta, { recursive: true, force: true });
    return null;
  }
  const publishers = ((d.publishers as string[] | undefined) ?? []).filter(Boolean);
  const m: MateriaisSteam = {
    appid,
    nome: String(d.name ?? appid),
    trailer,
    imagens,
    arte: arte ? arteDestino : null,
    credito: creditoTrailer(publishers),
    publishers,
    baixadoEm: Date.now(),
  };
  await writeFile(join(pasta, "info.json"), JSON.stringify(m, null, 2));
  await writeFile(join(pasta, "total.txt"), String(ordenarFilmes(d.movies as FilmeSteam[] | undefined).length));
  return m;
}

/** Trailer, screenshots e arte do jogo (cache de 7 dias). null: fonte desligada no site, appid sem dados ou falha de rede. */
export async function materiaisSteam(appid: number): Promise<MateriaisSteam | null> {
  if (MARCA.video.longo.fonteVideo !== "steam" || !Number.isInteger(appid) || appid <= 0) return null;
  const c = await lerCache(appid);
  if (c) return c;
  return umPorVez(async () => (await lerCache(appid)) ?? (await baixar(appid).catch(() => null)));
}

// Links das imagens para o painel quando o jogo ainda não foi baixado (1 h em memória: o painel recarrega a página).
const linksPainel = new Map<number, { em: number; v: { arte: string | null; imagens: string[] } | null }>();

/**
 * Arte grande e screenshots para mostrar no painel (escolha da miniatura), na ordem da montagem: do cache baixado (via
 * `urlDe`) ou, sem cache, os links da Steam. Não baixa nada.
 */
export async function imagensSteamParaPainel(appid: number, urlDe: (abs: string) => string): Promise<{ arte: string | null; imagens: string[] } | null> {
  if (MARCA.video.longo.fonteVideo !== "steam" || !Number.isInteger(appid) || appid <= 0) return null;
  const c = await lerCache(appid);
  if (c) return { arte: c.arte ? urlDe(c.arte) : null, imagens: c.imagens.map(urlDe) };
  const m = linksPainel.get(appid);
  if (m && Date.now() - m.em < 3600_000) return m.v;
  const d = await dadosApp(appid);
  const v = d
    ? {
        arte: `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/library_hero.jpg`,
        imagens: ((d.screenshots as { path_full: string }[] | undefined) ?? []).slice(0, STEAM_FONTE.maxScreenshots).map((s) => s.path_full),
      }
    : null;
  linksPainel.set(appid, { em: Date.now(), v });
  return v;
}

/**
 * Trailer nº `n` do jogo (0 = o em destaque, o mesmo do cache; passa do fim = volta ao 1º) gravado em `destino`.
 * Para o vídeo vertical (VH4): o arquivo fica junto dos vídeos do job e não some com a limpeza de 7 dias das fontes.
 */
export async function trailerSteam(appid: number, n: number, destino: string): Promise<{ filme: number; total: number; credito: string } | null> {
  if (MARCA.video.longo.fonteVideo !== "steam" || !Number.isInteger(appid) || appid <= 0) return null;
  return umPorVez(async () => {
    if (n === 0) {
      const c = await lerCache(appid);
      if (c?.trailer) {
        await copyFile(c.trailer, destino);
        const total = Number((await readFile(join(dirFontes(), String(appid), "total.txt"), "utf8").catch(() => "1")) || 1);
        return { filme: 0, total, credito: c.credito };
      }
    }
    const d = await dadosApp(appid).catch(() => null);
    if (!d) return null;
    const filmes = ordenarFilmes(d.movies as FilmeSteam[] | undefined);
    if (!filmes.length) return null;
    const k = ((n % filmes.length) + filmes.length) % filmes.length;
    if (!(await baixarFilme(filmes[k], destino))) return null;
    return { filme: k, total: filmes.length, credito: creditoTrailer((d.publishers as string[] | undefined) ?? []) };
  });
}

/** Cortes de cena e tarjas do trailer, lidos de `<trailer>.analise.json` quando já existem para esse arquivo. */
export async function analisarTrailer(arquivo: string, dir: string): Promise<AnaliseTrailer> {
  const cache = `${arquivo}.analise.json`;
  const bytes = (await stat(arquivo)).size;
  const ff = await caminhoFfmpeg();
  /** Áudio do trailer (estilo TV): tem faixa? quantos LUFS? Medido uma vez e guardado junto. */
  const medirAudio = async (): Promise<Pick<AnaliseTrailer, "temAudio" | "lufs">> => {
    const saida = await rodar(ff, comandoMedirLufs(arquivo), dir).catch(() => "");
    const m = lerLufs(saida);
    return { temAudio: m !== null, lufs: m?.lufs ?? null };
  };
  const medirPretos = async (dur: number) => lerPretos(await rodar(ff, comandoPretos(arquivo), dir).catch(() => ""), dur);
  try {
    const a = JSON.parse(await readFile(cache, "utf8")) as AnaliseTrailer;
    if (a.bytes === bytes && a.dur > 0) {
      // Análise de antes do estilo TV: só falta medir o áudio e as telas pretas.
      if (a.temAudio === undefined || a.pretos === undefined) {
        if (a.temAudio === undefined) Object.assign(a, await medirAudio());
        a.pretos = await medirPretos(a.dur);
        await writeFile(cache, JSON.stringify(a)).catch(() => undefined);
      }
      return a;
    }
  } catch {
    /* sem análise guardada */
  }
  const info = await rodar(ff, comandoCortes(arquivo), dir).catch(() => "");
  const dur = lerDuracao(info);
  const tarjas = lerTarjas(await rodar(ff, comandoTarjas(arquivo, Math.max(0, dur * 0.4)), dir).catch(() => ""));
  const a: AnaliseTrailer = { dur, pts: candidatos(dur, lerCortes(info), 30), tarjas, bytes, ...(await medirAudio()), pretos: await medirPretos(dur) };
  if (dur > 0) await writeFile(cache, JSON.stringify(a)).catch(() => undefined);
  return a;
}

/** appid da Steam de uma matéria: o do jogo ligado a ela (games.steam_appid) ou, sem ele, a busca pelo nome exato do jogo. */
export async function appidDoPost(postId: number): Promise<number | null> {
  type Linha = { steam_appid: number | null; name: string | null };
  const [r] = await query<Linha>("SELECT g.steam_appid, g.name FROM posts p LEFT JOIN games g ON g.id = p.game_id WHERE p.id = ?", [postId]).catch(() => [] as Linha[]);
  if (r?.steam_appid) return Number(r.steam_appid);
  if (!r?.name) return null;
  return (await steamGame(r.name).catch(() => null))?.appId ?? null;
}

/** Apaga as pastas de fonte com mais de 7 dias. Devolve quantas apagou. */
export async function limparFontes(): Promise<number> {
  let n = 0;
  try {
    for (const f of await readdir(dirFontes())) {
      const pasta = join(dirFontes(), f);
      const info = join(pasta, "info.json");
      const quando = (await stat(existsSync(info) ? info : pasta)).mtimeMs;
      if (cacheValido(quando, Date.now())) continue;
      await rm(pasta, { recursive: true, force: true });
      n++;
    }
  } catch {
    /* sem pasta de fontes */
  }
  return n;
}
