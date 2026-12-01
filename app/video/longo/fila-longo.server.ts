// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts e app/video/longo/site.server.ts)
// Fila do vídeo horizontal longo (docs/video-horizontal.md, VH7): criar (seleção + roteiro do Gemini), salvar, aprovar e
// montar no servidor, uma parte por vez, retomando de onde parou se o app reiniciar no meio. Nunca monta junto com o vertical.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { mediaDir } from "../../../server-paths.mjs";
import { horaBR } from "~/social/core/agenda";
import { MARCA } from "~/marca";
import { lerEntrada } from "~/social/site.server";
import { ENERGIA_VOZ, VIDEO, vozDaSecao } from "../config";
import { lerConfig } from "../config.server";
import { exec, hasDatabase, query } from "../db";
import { dicionarioCompleto } from "../pronuncia.server";
import { imagensDisponiveis } from "../roteiro.server";
import { pegarVez, soltarVez } from "../vez.server";
import { gerarLongo } from "./gerador-longo.server";
import { gerarRoteiroLongo, materiaLongaDoPost } from "./roteiro-longo.server";
import { validarRoteiroLongo, type BlocoLongo, type RoteiroLongo } from "./roteiro-longo";
import { periodoDaSemana } from "./selecao";
import { noticiasDaSemana } from "./site.server";
import { textoYoutube } from "./youtube-texto";

export type StatusLongo = "aguardando" | "aprovado" | "gerando" | "pronto" | "falhou" | "descartado";

export interface ItemLongo {
  postId: number;
  titulo: string;
  appid: number | null;
  views: number;
}

export interface Longo {
  id: number;
  tipo: "resumo" | "lista";
  edicao: number;
  periodo_ini: string;
  periodo_fim: string;
  status: StatusLongo;
  progress: string | null;
  origin: "auto" | "manual";
  itens: ItemLongo[];
  script: RoteiroLongo | null;
  partes: { feitas: number[]; total: number } | null;
  chars: number | null;
  duration_s: number | null;
  video: string | null;
  covers: string[];
  captions: { titulos: string[]; descricao: string } | null;
  error: string | null;
  attempts: number;
  created_at: string;
  approved_at: string | null;
  rendered_at: string | null;
}

const json = <T,>(v: unknown, fb: T): T => {
  if (v == null) return fb;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fb;
    }
  }
  return v as T;
};
const dia = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "").slice(0, 10));
const quando = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString() : String(v));

function linha(r: Record<string, unknown>): Longo {
  return {
    id: Number(r.id),
    tipo: r.tipo as Longo["tipo"],
    edicao: Number(r.edicao),
    periodo_ini: dia(r.periodo_ini),
    periodo_fim: dia(r.periodo_fim),
    status: r.status as StatusLongo,
    progress: (r.progress as string | null) ?? null,
    origin: r.origin as Longo["origin"],
    itens: json<ItemLongo[]>(r.itens, []),
    script: json<RoteiroLongo | null>(r.script, null),
    partes: json<Longo["partes"]>(r.partes, null),
    chars: r.chars == null ? null : Number(r.chars),
    duration_s: r.duration_s == null ? null : Number(r.duration_s),
    video: (r.video as string | null) ?? null,
    covers: json<string[]>(r.covers, []),
    captions: json<Longo["captions"]>(r.captions, null),
    error: (r.error as string | null) ?? null,
    attempts: Number(r.attempts ?? 0),
    created_at: quando(r.created_at) ?? "",
    approved_at: quando(r.approved_at),
    rendered_at: quando(r.rendered_at),
  };
}

export const dirLongos = () => join(mediaDir(), "video", "longos");
/** Pasta de trabalho de um longo (fica entre tentativas: é dela que a montagem retoma). */
const dirTrabalho = (id: number) => join(dirLongos(), "trabalho", `l${id}`);
/** Cache das falas da ElevenLabs (14 dias: os cortes verticais do VH10 saem até 6 dias depois e reaproveitam). */
export const dirVozLonga = () => join(dirLongos(), "voz");

export async function obterLongo(id: number): Promise<Longo | null> {
  const [r] = await query<Record<string, unknown>>("SELECT * FROM video_longos WHERE id = ?", [id]);
  return r ? linha(r) : null;
}

export async function listarLongos(limite = 10): Promise<Longo[]> {
  const rows = await query<Record<string, unknown>>("SELECT * FROM video_longos WHERE status <> 'descartado' ORDER BY created_at DESC, id DESC LIMIT ?", [limite]);
  return rows.map(linha);
}

/**
 * Cria um Resumo da semana: escolhe as `n` notícias mais lidas dos últimos 7 dias e pede o roteiro ao Gemini em segundo plano
 * (a tela se atualiza sozinha). Uma edição nova por chamada (edição = a última + 1).
 */
export async function criarLongo(o: { origem: "auto" | "manual"; n?: number; periodo?: { ini: string; fim: string } }): Promise<{ id: number } | { erro: string }> {
  if (!hasDatabase()) return { erro: "sem banco" };
  const periodo = o.periodo ?? periodoDaSemana(horaBR(new Date()).dia);
  const escolhidas = await noticiasDaSemana(periodo.ini, periodo.fim, Math.min(7, Math.max(3, o.n ?? 7)));
  if (escolhidas.length < 3) return { erro: `só ${escolhidas.length} notícias elegíveis entre ${periodo.ini} e ${periodo.fim} (precisa de 3)` };
  const itens: ItemLongo[] = escolhidas.map((c) => ({ postId: c.postId, titulo: c.titulo, appid: c.appid, views: c.views }));
  const [u] = await query<{ n: number | null }>("SELECT MAX(edicao) AS n FROM video_longos WHERE tipo = 'resumo'");
  const edicao = Number(u?.n ?? 0) + 1;
  const r = await exec("INSERT INTO video_longos (tipo, edicao, periodo_ini, periodo_fim, origin, itens, progress, locked_at) VALUES ('resumo', ?, ?, ?, ?, ?, 'roteiro', UTC_TIMESTAMP())", [
    edicao,
    periodo.ini,
    periodo.fim,
    o.origem,
    JSON.stringify(itens),
  ]);
  void gerarRoteiroDoLongo(r.insertId).catch((e) => console.error("[longo] roteiro:", String((e as Error)?.message ?? e).slice(0, 200)));
  return { id: r.insertId };
}

/** (Re)escreve o roteiro pelo Gemini (1 correção automática). Só em rascunho. */
export async function gerarRoteiroDoLongo(id: number): Promise<string> {
  const l = await obterLongo(id);
  if (!l) return "Vídeo não encontrado.";
  if (l.status !== "aguardando" && l.status !== "falhou") return "Este vídeo já foi aprovado ou gerado.";
  await exec("UPDATE video_longos SET progress = 'roteiro', locked_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
  try {
    const materias = (await Promise.all(l.itens.map((i) => materiaLongaDoPost(i.postId).catch(() => null)))).filter((m) => m !== null);
    if (materias.length !== l.itens.length) throw new Error("uma das matérias escolhidas não está mais publicada; crie o vídeo de novo");
    const g = await gerarRoteiroLongo({ tipo: l.tipo, edicao: l.edicao, periodo: { ini: l.periodo_ini, fim: l.periodo_fim }, materias });
    await exec("UPDATE video_longos SET script = ?, status = 'aguardando', progress = NULL, error = NULL, locked_at = NULL WHERE id = ?", [JSON.stringify(g.roteiro), id]);
    console.log(`[longo] #${id}: roteiro pronto (${g.modelo}${g.correcao ? ", com 1 correção" : ""})`);
    return "ok";
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).slice(0, 900);
    await exec("UPDATE video_longos SET status = 'falhou', progress = NULL, error = ?, locked_at = NULL WHERE id = ?", [`Roteiro: ${msg}`, id]);
    return msg;
  }
}

/** Grava o roteiro editado pelo dono (só em rascunho). Devolve "ok" ou o motivo da recusa. */
export async function salvarLongo(id: number, roteiro: RoteiroLongo): Promise<string> {
  const erros = validarRoteiroLongo(roteiro);
  if (erros.length) return `Roteiro com problema: ${erros.join("; ")}.`;
  const r = await exec("UPDATE video_longos SET script = ?, status = IF(status = 'falhou', 'aguardando', status), error = NULL WHERE id = ? AND status IN ('aguardando','falhou')", [JSON.stringify(roteiro), id]);
  return r.affected ? "ok" : "Só dá para mudar o roteiro enquanto o vídeo está em rascunho.";
}

export async function aprovarLongo(id: number): Promise<string> {
  const r = await exec("UPDATE video_longos SET status = 'aprovado', approved_at = UTC_TIMESTAMP(), error = NULL, attempts = 0, locked_at = NULL WHERE id = ? AND status IN ('aguardando','falhou') AND script IS NOT NULL", [id]);
  if (!r.affected) return "Este vídeo não pode ser aprovado agora (sem roteiro ou já em geração).";
  void processarLongos();
  return "ok";
}

export async function descartarLongo(id: number): Promise<boolean> {
  const r = await exec("UPDATE video_longos SET status = 'descartado', progress = NULL WHERE id = ? AND status <> 'gerando'", [id]);
  if (r.affected) await rm(dirTrabalho(id), { recursive: true, force: true }).catch(() => undefined);
  return r.affected > 0;
}

/** `gerando` sem sinal de vida há 15 min (o app reiniciou no meio): volta para `aprovado` e retoma; depois de 3 tentativas, `falhou`. */
export async function recuperarPresosLongos(): Promise<void> {
  await exec("UPDATE video_longos SET status = 'falhou', progress = NULL, error = 'a montagem parou 3 vezes no meio; veja o log do servidor', locked_at = NULL WHERE status = 'gerando' AND locked_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE AND attempts >= 3");
  await exec("UPDATE video_longos SET status = 'aprovado', locked_at = NULL WHERE status = 'gerando' AND locked_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE");
  // Roteiro que ficou "escrevendo" (o app reiniciou durante o Gemini).
  await exec("UPDATE video_longos SET progress = NULL, status = 'falhou', error = 'O roteiro não terminou (o servidor reiniciou). Peça outro roteiro.' WHERE progress = 'roteiro' AND locked_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE");
}

/** Caminho absoluto de uma imagem da matéria (só as guardadas no servidor, em /media). */
const absMedia = (src: string) => (src.startsWith("/media/") ? join(mediaDir(), src.slice("/media/".length)) : "");

/** Trailer, screenshots e arte de cada bloco: Steam (cache de 7 dias) ou, sem trailer, as imagens da própria matéria. */
async function materiaisDosBlocos(l: Longo, r: RoteiroLongo): Promise<RoteiroLongo> {
  const { materiaisSteam } = await import("../fontes/steam.server");
  const blocos: BlocoLongo[] = [];
  for (const b of r.blocos) {
    const item = l.itens[b.posicao - 1];
    const appid = b.appid ?? item?.appid ?? null;
    const m = appid ? await materiaisSteam(appid) : null;
    let imagens = m?.imagens ?? [];
    let arte = m?.arte ?? undefined;
    if (imagens.length < 2 && item) {
      const e = await lerEntrada(item.postId).catch(() => null);
      const daMateria = e ? imagensDisponiveis(e).map((x) => absMedia(x.src)).filter((x) => x && existsSync(x)) : [];
      imagens = [...imagens, ...daMateria].slice(0, 6);
      arte ??= daMateria[0];
    }
    blocos.push({ ...b, materiais: { trailer: m?.trailer ?? undefined, imagens, arte, credito: m?.trailer ? m.credito : undefined } });
  }
  return { ...r, blocos };
}

let montando = false;

/** Monta, aqui no servidor, o próximo longo aprovado (um por vez, nunca junto com o vertical). */
export async function processarLongos(): Promise<void> {
  if (montando || !hasDatabase()) return;
  if (!pegarVez("longo")) return; // o vertical está montando: o próximo ciclo do robô tenta de novo
  montando = true;
  let fez = false;
  try {
    await recuperarPresosLongos();
    const [j] = await query<Record<string, unknown>>("SELECT * FROM video_longos WHERE status = 'aprovado' ORDER BY approved_at LIMIT 1");
    if (!j) return;
    const ok = await exec("UPDATE video_longos SET status = 'gerando', locked_at = UTC_TIMESTAMP(), attempts = attempts + 1 WHERE id = ? AND status = 'aprovado'", [j.id]);
    if (!ok.affected) return;
    fez = true;
    await montarLongo(linha(j));
  } finally {
    montando = false;
    soltarVez("longo");
    // Terminou um longo: o vertical que esperou a vez pode montar agora.
    if (fez) void import("../fila.server").then((m) => m.processarFilaNoServidor()).catch(() => undefined);
  }
}

async function montarLongo(l: Longo): Promise<void> {
  const t0 = Date.now();
  const dir = dirTrabalho(l.id);
  try {
    if (!l.script) throw new Error("sem roteiro");
    const cfg = await lerConfig();
    const voz = vozDaSecao(cfg, "noticias");
    const chave = process.env.ELEVENLABS_API_KEY;
    if (!chave) throw new Error("ELEVENLABS_API_KEY ausente");
    if (!voz) throw new Error("nenhuma voz configurada (painel de vídeos → Configuração)");
    const roteiro = await materiaisDosBlocos(l, l.script);
    // Roteiro mudou desde a última tentativa: as partes montadas não servem mais.
    const hash = createHash("sha1").update(JSON.stringify(roteiro)).update(voz).digest("hex");
    if ((await readFile(join(dir, "roteiro.hash"), "utf8").catch(() => "")) !== hash) await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "roteiro.hash"), hash);

    let gravadoEm = 0;
    const progresso = (pct: number, rotulo: string, feitas?: number[], total?: number) => {
      const agora = Date.now();
      if (agora - gravadoEm < 5000 && pct < 99 && !feitas) return;
      gravadoEm = agora;
      void exec("UPDATE video_longos SET progress = ?, partes = COALESCE(?, partes), locked_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'gerando'", [
        `g:${Math.round(Math.min(99, pct))}:${rotulo}`.slice(0, 60),
        feitas ? JSON.stringify({ feitas, total }) : null,
        l.id,
      ]).catch(() => undefined);
    };
    progresso(1, "Começando");
    const energia = ENERGIA_VOZ[cfg.energia];
    const out = await gerarLongo(
      {
        roteiro,
        baseMateriais: "",
        voz: "eleven",
        eleven: { chave, voz, modelo: cfg.model, velocidade: Math.min(1.2, Math.max(0.7, cfg.speed * energia.velocidade)), estabilidade: energia.estabilidade, estilo: energia.estilo, dic: await dicionarioCompleto(), pausa: VIDEO.voz.pausaAntesNumero, cacheDir: dirVozLonga() },
        respiro: false, // decisão 7: sem o áudio original do trailer em produção
        leve: true,
        threads: 1,
        retomar: true,
        conferencia: false,
      },
      dir,
      { progresso, log: (m) => console.log(`[longo] #${l.id}: ${m}`) },
    );
    await concluirLongo(l, roteiro, dir, out);
    console.log(`[longo] #${l.id}: pronto em ${((Date.now() - t0) / 60000).toFixed(1)} min (${out.duracao.toFixed(0)} s de vídeo, ${out.caracteres} caracteres novos de voz)`);
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).slice(0, 900);
    console.error(`[longo] #${l.id} falhou: ${msg.slice(0, 200)}`);
    // As partes prontas ficam na pasta: "Aprovar" de novo retoma de onde parou.
    await exec("UPDATE video_longos SET status = 'falhou', progress = NULL, error = ?, locked_at = NULL WHERE id = ?", [msg, l.id]);
  }
}

/** Copia o vídeo e as miniaturas para /media, grava título/descrição/capítulos e marca `pronto`. A pasta de trabalho é apagada. */
async function concluirLongo(l: Longo, roteiro: RoteiroLongo, dir: string, out: Awaited<ReturnType<typeof gerarLongo>>): Promise<void> {
  const d = new Date();
  const rel = `video/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const hash = createHash("sha1").update(`${l.id}-${Date.now()}`).digest("hex").slice(0, 8);
  const base = `l${l.id}-${hash}`;
  await mkdir(join(mediaDir(), rel), { recursive: true });
  await copyFile(out.mp4, join(mediaDir(), rel, `${base}.mp4`));
  const covers: string[] = [];
  for (const [i, m] of out.miniaturas.entries()) {
    const nome = `${base}-${i === 0 ? "a" : "b"}.jpg`;
    await copyFile(m, join(mediaDir(), rel, nome));
    covers.push(`/media/${rel}/${nome}`);
  }
  const yt = textoYoutube(roteiro, out.capitulos, { avisoVoz: MARCA.video.avisoVoz, hashtags: ["games", "noticiasdegames", "gamesbr"] });
  await exec(
    "UPDATE video_longos SET status = 'pronto', progress = NULL, video = ?, covers = ?, captions = ?, chars = ?, duration_s = ?, error = NULL, locked_at = NULL, rendered_at = UTC_TIMESTAMP() WHERE id = ?",
    [`/media/${rel}/${base}.mp4`, JSON.stringify(covers), JSON.stringify(yt), Math.round(out.caracteres), Math.round(out.duracao * 10) / 10, l.id],
  );
  await rm(dir, { recursive: true, force: true }).catch(() => undefined);
}

/** Limpeza diária: falas com mais de 14 dias e pastas de trabalho de longos que não estão mais na fila. */
export async function limparLongos(): Promise<void> {
  const velho = async (caminho: string, dias: number) => Date.now() - (await stat(caminho)).mtimeMs > dias * 86400_000;
  try {
    for (const f of await readdir(dirVozLonga())) if (await velho(join(dirVozLonga(), f), 14)) await rm(join(dirVozLonga(), f), { force: true });
  } catch {
    /* sem cache de voz */
  }
  try {
    const ativos = new Set((await query<{ id: number }>("SELECT id FROM video_longos WHERE status IN ('aprovado','gerando','falhou')")).map((x) => `l${x.id}`));
    for (const f of await readdir(join(dirLongos(), "trabalho"))) if (!ativos.has(f) && (await velho(join(dirLongos(), "trabalho", f), 1))) await rm(join(dirLongos(), "trabalho", f), { recursive: true, force: true });
  } catch {
    /* sem pasta de trabalho */
  }
}
