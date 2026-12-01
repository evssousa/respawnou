// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Cortes verticais de um vídeo longo (docs/video-horizontal.md, VH10): quando o longo fica pronto, cada bloco escolhido vira um
// `video_jobs` já aprovado (o texto foi aprovado no longo) com o trailer do bloco na tela dividida. A voz sai do cache do longo
// (0 crédito; só o fechamento do corte é gerado na 1ª vez). Saem um por vez, pela fila do vertical, e entram no TikTok sozinhos.
import { existsSync } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { mediaDir } from "../../../server-paths.mjs";
import { MARCA } from "~/marca";
import { lerOverrides } from "~/social/core/overrides";
import { escolherModelo, lerEntrada } from "~/social/site.server";
import { exec, query } from "../db";
import { aprovar, trailerAutomatico } from "../fila.server";
import type { Imagem } from "../roteiro";
import { imagensDisponiveis } from "../roteiro.server";
import { horaBR } from "~/social/core/agenda";
import { agendaDosCortes, diaDePublicacao, instanteBR, quantosCortes } from "./calendario";
import { blocosDoCorte, fatosDoCorte, roteiroDoCorte, serieDoCorte } from "./cortes";
import type { Longo } from "./fila-longo.server";
import type { RoteiroLongo } from "./roteiro-longo";

export interface CorteResumo {
  id: number;
  bloco: number | null;
  /** Quando pode sair no TikTok (UTC, "AAAA-MM-DD HH:MM:SS"). */
  publish_at: string | null;
  status: string;
  progress: string | null;
  video: string | null;
  cover: string | null;
  error: string | null;
  serie: string;
}

/** Cortes já criados de um longo (para o painel). */
export async function cortesDoLongo(longoId: number): Promise<CorteResumo[]> {
  return query<CorteResumo>("SELECT id, bloco, DATE_FORMAT(publish_at, '%Y-%m-%d %H:%i:%s') AS publish_at, status, progress, video, cover, error, serie FROM video_jobs WHERE longo_id = ? AND status <> 'descartado' ORDER BY bloco", [longoId]).catch(() => []);
}

/** Screenshots da Steam do bloco copiadas para a pasta do vídeo (a pasta de fontes some em 7 dias; o corte pode ser refeito depois). */
async function copiarScreenshots(l: Longo, idx: number, imagens: string[]): Promise<Imagem[]> {
  const fontes = join(mediaDir(), "video", "fontes");
  const d = new Date();
  const rel = `video/uploads/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const out: Imagem[] = [];
  for (const [k, abs] of imagens.entries()) {
    if (!abs.startsWith(fontes) || !existsSync(abs)) continue;
    const nome = `l${l.id}-b${idx}-img${k}.jpg`;
    await mkdir(join(mediaDir(), rel), { recursive: true });
    await copyFile(abs, join(mediaDir(), rel, nome)).catch(() => undefined);
    if (existsSync(join(mediaDir(), rel, nome))) out.push({ src: `/media/${rel}/${nome}`, alt: "screenshot do jogo (Steam)" });
  }
  return out;
}

/**
 * Cria os cortes de um longo pronto (os `MARCA.video.longo.cortes` primeiros do ranking). `roteiro` = o da montagem (com os
 * materiais de cada bloco). Não repete corte que já existe. Devolve os ids criados. Nunca lança erro.
 */
export async function criarCortes(l: Longo, roteiro: RoteiroLongo): Promise<number[]> {
  const criados: number[] = [];
  const [voz] = await query<{ voice_id: string | null; voice_model: string | null }>("SELECT voice_id, voice_model FROM video_longos WHERE id = ?", [l.id]).catch(() => []);
  // Calendário (VH12): quantos cortes e o dia de cada um, a partir da publicação do longo (próximo domingo / quinta).
  const cal = MARCA.video.longo.calendario;
  const hoje = horaBR(new Date()).dia;
  const publicacao = diaDePublicacao(l.tipo, hoje, cal);
  const n = cal.ligado ? quantosCortes(l.tipo, publicacao, cal) : MARCA.video.longo.cortes;
  const escolhidos = blocosDoCorte(roteiro, n);
  const dias = agendaDosCortes(l.tipo, publicacao, escolhidos.length, hoje, cal);
  const sql = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");
  for (const [ordem, idx] of escolhidos.entries()) {
    const b = roteiro.blocos[idx];
    const postId = b.postId ?? l.itens[0]?.postId;
    if (!postId) continue;
    try {
      const serie = serieDoCorte(l.id, idx);
      const [ja] = await query<{ id: number }>("SELECT id FROM video_jobs WHERE post_id = ? AND serie = ?", [postId, serie]);
      if (ja) continue;
      const e = await lerEntrada(postId);
      if (!e) continue;
      const [fila] = await query<{ overrides: unknown }>("SELECT overrides FROM social_posts WHERE post_id = ? AND network = 'instagram' AND kind = 'feed' AND variante = 0", [postId]);
      const daMateria = imagensDisponiveis(e, lerOverrides(fila?.overrides));
      const daSteam = await copiarScreenshots(l, idx, b.materiais?.imagens ?? []);
      // Lista: as imagens do próprio item (Steam) primeiro; no Resumo, as da matéria.
      const imagens = (l.tipo === "lista" ? [...daSteam, ...daMateria] : [...daMateria, ...daSteam]).slice(0, 6);
      if (!imagens.length) continue;
      const script = roteiroDoCorte(b, imagens.length, MARCA.video.longo.fechamentoCorte);
      const r = await exec(
        "INSERT INTO video_jobs (post_id, longo_id, bloco, publish_at, origin, serie, model, images, facts, script, voice_id, voice_model) VALUES (?, ?, ?, ?, 'auto', ?, ?, ?, ?, ?, ?, ?)",
        [postId, l.id, idx, cal.ligado ? sql(instanteBR(dias[ordem], cal.cortes.hora)) : null, serie, escolherModelo(e), JSON.stringify(imagens), JSON.stringify(fatosDoCorte(b)), JSON.stringify(script), voz?.voice_id ?? null, voz?.voice_model ?? null],
      );
      const appid = b.appid ?? (l.tipo === "lista" ? l.itens[b.materia ?? b.posicao - 1]?.appid : l.itens.find((i) => i.postId === b.postId)?.appid) ?? null;
      // Trailer do bloco na metade de cima (o mesmo da Steam, do cache). Sem trailer, o corte sai em tela cheia.
      if (b.materiais?.trailer && appid) await trailerAutomatico(r.insertId, false, appid);
      await aprovar(r.insertId);
      criados.push(r.insertId);
    } catch (err) {
      console.warn(`[longo] #${l.id}: corte do bloco ${idx} falhou: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
    }
  }
  if (criados.length) console.log(`[longo] #${l.id}: ${criados.length} cortes verticais na fila (${criados.join(", ")})`);
  return criados;
}
