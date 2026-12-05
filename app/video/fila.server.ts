// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Fila dos vídeos (tabela video_jobs): escolha do dia, roteiro, aprovação, entrega ao worker, resultado e limpeza.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { mediaDir } from "../../server-paths.mjs";
import { horaBR } from "~/social/core/agenda";
import { hashtagsMinusculas } from "~/social/core/texto";
import { lerOverrides } from "~/social/core/overrides";
import { MARCA } from "~/marca";
import { SOCIAL } from "~/social/config";
import { escolherModelo, lerEntrada, urlDaMateria } from "~/social/site.server";
import type { Foco } from "~/social/tipos";
import { candidatos, comandoCortes, lerCortes, lerDuracao } from "../../scripts/video/videoclip";
import { VIDEO, vozDaSecao, ENERGIA_VOZ, rankVideoAuto } from "./config";
import { ehVideoSrc } from "./layout";
import { pegarVez, soltarVez } from "./vez.server";
import { lerConfig } from "./config.server";
import { exec, hasDatabase, query } from "./db";
import { gerarVideo, SAIDA_SEM_MUSICA, textoDaFala, vozPorPartes } from "./gerador.server";
import { legendasDoVideo } from "./legendas";
import { fechamentoFinal, partesDoRoteiro, perguntaDoFechamento, textoFalado, type Imagem, type Roteiro } from "./roteiro";
import type { ItemPronuncia } from "./pronuncia";
import { dicionarioCompleto } from "./pronuncia.server";
import { dadosDaSerie, dicaDoPost, rotuloDaSerie, serieDeCalendario, serieDoFormato } from "./series.server";
import { termosDeDestaque, type FatosVideo } from "./cartoes";
import { fatosDe } from "./fatos.server";
import { gerarRoteiro, imagensDisponiveis, RoteiroForaDoTamanho, validarRoteiro } from "./roteiro.server";

export type StatusVideo = "aguardando" | "aprovado" | "gerando" | "pronto" | "falhou" | "descartado";

export interface JobVideo {
  id: number;
  post_id: number;
  status: StatusVideo;
  origin: "auto" | "manual";
  script: Roteiro | null;
  images: Imagem[];
  focus: Record<string, Foco>;
  voice_id: string | null;
  voice_model: string | null;
  chars: number | null;
  duration_s: number | null;
  video: string | null;
  cover: string | null;
  captions: ReturnType<typeof legendasDoVideo> | null;
  error: string | null;
  attempts: number;
  created_at: string;
  approved_at: string | null;
  rendered_at: string | null;
  serie?: string;
  /** Corte de vídeo longo (VH10): o longo e o índice do bloco. */
  longo_id?: number | null;
  bloco?: number | null;
  model?: string | null;
  facts?: unknown;
  progress?: string | null;
  metrics_checked_at?: string | null;
  ig_status?: "enviando" | "publicado" | "falhou" | null;
  ig_permalink?: string | null;
  ig_published_at?: string | null;
  ig_error?: string | null;
  title?: string;
  section?: string;
  post_image?: string | null;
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

/** Legendas gravadas antes de 2026-11-29 podiam ter hashtags com maiúsculas: corrige ao ler. */
function minusculasNasLegendas(c: JobVideo["captions"]): JobVideo["captions"] {
  if (!c) return c;
  return { instagram: hashtagsMinusculas(c.instagram ?? ""), youtube: { title: hashtagsMinusculas(c.youtube?.title ?? ""), description: hashtagsMinusculas(c.youtube?.description ?? "") }, tiktok: hashtagsMinusculas(c.tiktok ?? "") };
}

function linha(r: Record<string, unknown>): JobVideo {
  return {
    ...(r as unknown as JobVideo),
    script: json<Roteiro | null>(r.script, null),
    images: json<Imagem[]>(r.images, []),
    focus: json<Record<string, Foco>>(r.focus, {}),
    captions: minusculasNasLegendas(json(r.captions, null)),
    facts: json(r.facts, null),
    duration_s: r.duration_s == null ? null : Number(r.duration_s),
  };
}

/** Cria o job (a matéria precisa estar publicada e ter imagens). O roteiro é pedido na hora; se falhar, o job fica `falhou` com o motivo. */
export async function criarJob(postId: number, origem: "auto" | "manual", serie = ""): Promise<{ id: number } | { erro: string }> {
  if (!hasDatabase()) return { erro: "sem banco" };
  const [ja] = await query<{ id: number; status: StatusVideo }>("SELECT id, status FROM video_jobs WHERE post_id = ? AND serie = ?", [postId, serie]);
  if (ja && ja.status !== "descartado") return { erro: "esta matéria já tem um vídeo (veja em /admin/videos)" };
  const e = await lerEntrada(postId, await dicaDoPost(postId));
  if (!e || !e.publicada) return { erro: "matéria não publicada" };
  const dados = serie ? await dadosDaSerie(serie, e) : { fatos: {}, imagens: [] };
  if (!dados) return { erro: `a série ${rotuloDaSerie(serie)} não tem dados suficientes para esta matéria` };
  const [fila] = await query<{ overrides: unknown }>("SELECT overrides FROM social_posts WHERE post_id = ? AND network = 'instagram' AND kind = 'feed'", [postId]);
  const imagens = imagensDisponiveis(e, lerOverrides(fila?.overrides), dados.imagens);
  if (imagens.length < (origem === "manual" ? 1 : VIDEO.minImagens)) return { erro: `poucas imagens utilizáveis (${imagens.length})` };
  const cfg = await lerConfig();
  if (ja) await exec("DELETE FROM video_jobs WHERE id = ?", [ja.id]); // descartado antes: recomeça
  const r = await exec("INSERT INTO video_jobs (post_id, origin, serie, model, images, voice_id, voice_model) VALUES (?, ?, ?, ?, ?, ?, ?)", [postId, origem, serie, escolherModelo(e), JSON.stringify(imagens), vozDaSecao(cfg, e.section) || null, cfg.model]);
  // O roteiro (Gemini) pode levar minutos: roda em segundo plano e a tela se atualiza sozinha (senão a hospedagem derruba o pedido com 503).
  await exec("UPDATE video_jobs SET progress = 'roteiro', locked_at = UTC_TIMESTAMP() WHERE id = ?", [r.insertId]);
  void gerarRoteiroDoJob(r.insertId).catch((e) => console.error("[video] roteiro:", e));
  return { id: r.insertId };
}

/**
 * Botão "Fazer vídeo desta matéria": `formato` "auto" (padrão: review vira Review em 60 s; artigo com 5 pontos vira Top 5; senão
 * avulso), "avulso" ou o nome de uma série válida para a matéria. Série sem dados cai em vídeo avulso.
 */
export async function criarJobDoFormato(postId: number, formato: string): Promise<{ id: number } | { erro: string }> {
  let serie = "";
  if (formato === "auto") {
    const [cfg, e] = await Promise.all([lerConfig(), lerEntrada(postId, await dicaDoPost(postId))]);
    serie = e ? serieDoFormato(e, escolherModelo(e), cfg) : "";
  } else if (formato !== "avulso") serie = formato;
  const r = await criarJob(postId, "manual", serie);
  if ("erro" in r && serie && formato === "auto") return criarJob(postId, "manual");
  return r;
}

/** Quantas vezes já tentamos de novo, sozinhos, o roteiro de cada job por causa de sobrecarga do Gemini. */
const tentativasGemini = new Map<number, number>();

/** (Re)gera o roteiro de um job que ainda não foi aprovado/gerado. */
export async function gerarRoteiroDoJob(id: number): Promise<string> {
  const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
  if (!j) return "Job não encontrado.";
  const job = linha(j);
  if (job.status === "gerando" || job.status === "pronto") return "Este vídeo já foi gerado ou está sendo gerado.";
  const e = await lerEntrada(job.post_id, await dicaDoPost(job.post_id));
  if (!e) return "Matéria não existe mais.";
  try {
    // Fatos da matéria congelados (cartões de dados): refeitos a cada roteiro novo, para pegar preço/nota atuais.
    const dadosSerie = job.serie ? await dadosDaSerie(job.serie, e) : null;
    const fatosVideo: FatosVideo = { ...fatosDe(e), ...(dadosSerie?.fatos ?? {}) };
    const roteiro = await gerarRoteiro(e, job.images, fatosVideo, job.serie ?? "");
    // O formato da tela escolhido continua no roteiro novo (as cenas mudam, então a imagem de baixo de cada uma não).
    if (job.script?.layout) roteiro.layout = job.script.layout;
    if (job.script?.topo != null) roteiro.topo = job.script.topo;
    await exec("UPDATE video_jobs SET script = ?, facts = ?, status = 'aguardando', error = NULL, progress = NULL WHERE id = ?", [JSON.stringify(roteiro), JSON.stringify(fatosVideo), id]);
    tentativasGemini.delete(id);
    // 1º roteiro: trailer automático da Steam (VH4), que liga a tela dividida. Sem jogo na Steam, segue em tela cheia.
    const primeiro = !job.script;
    if (primeiro) {
      const t = await trailerAutomatico(id);
      if (t.startsWith("ok")) console.log(`[video] job ${id}: trailer da Steam na tela dividida`);
    }
    // Notícia quente (VH13): confere o roteiro com a validação rígida e aprova sozinha (ou recusa com o motivo).
    if (primeiro && job.serie === "quente") await import("./longo/quente.server").then((m) => m.aprovarQuente(id));
    // "Aprovar sozinho": só aqui, com o roteiro já salvo, e só no 1º de um vídeo da escolha automática. Lançamentos da semana
    // cai na segunda (fora de qui/sáb/dom): nunca aprova sozinho; o dono aprova pelo painel.
    else if (primeiro && job.origin === "auto" && job.serie !== "lancamentos-semana" && (await lerConfig()).autoApprove) {
      const a = await aprovar(id);
      if (a.ok) console.log(`[video] job ${id}: aprovado sozinho`);
    }
    return "ok";
  } catch (err) {
    const bruto = String((err as Error)?.message ?? err);
    // Gemini sobrecarregado (503 / "high demand"): é passageiro. Tenta de novo sozinho (3, 6 e 9 minutos depois), até 3 vezes.
    const sobrecarga = /503|high demand|overload|UNAVAILABLE/i.test(bruto);
    const n = tentativasGemini.get(id) ?? 0;
    if (sobrecarga && n < 3) {
      tentativasGemini.set(id, n + 1);
      const espera = 3 * (n + 1);
      setTimeout(() => void gerarRoteiroDoJob(id).catch(() => undefined), espera * 60_000);
      const aviso = `O Gemini está sobrecarregado agora (erro 503, passa sozinho). Estou tentando de novo em ${espera} min (tentativa ${n + 2} de 4); você também pode clicar em "Gerar outro roteiro".`;
      await exec("UPDATE video_jobs SET status = 'falhou', error = ?, progress = NULL WHERE id = ?", [aviso, id]);
      return aviso;
    }
    tentativasGemini.delete(id);
    // Roteiro fora do tamanho: guarda o texto como rascunho (sem passar por cima de um roteiro que já era válido).
    // Notícia quente sai sem revisão, então não guarda rascunho.
    if (err instanceof RoteiroForaDoTamanho && job.serie !== "quente" && (!job.script || !validarRoteiro(job.script, job.images.length, e.section, job.facts as FatosVideo | null, job.serie ?? "").ok)) {
      await exec("UPDATE video_jobs SET script = ?, status = 'falhou', error = ?, progress = NULL WHERE id = ?", [JSON.stringify(err.rascunho), bruto.slice(0, 400), id]);
      if (!job.script) await trailerAutomatico(id);
      return bruto;
    }
    const msg = bruto.slice(0, 400);
    await exec("UPDATE video_jobs SET status = 'falhou', error = ?, progress = NULL WHERE id = ?", [msg, id]);
    return msg;
  }
}

/**
 * Pede um roteiro novo SEM esperar: marca o job como "gerando o roteiro" e roda o Gemini em segundo plano (pode levar minutos; o
 * pedido do navegador voltaria com 503 da hospedagem). A tela se atualiza sozinha quando termina.
 */
export async function pedirRoteiro(id: number): Promise<string> {
  const [j] = await query<{ status: string; progress: string | null; recente: number }>(
    "SELECT status, progress, (locked_at IS NOT NULL AND locked_at > UTC_TIMESTAMP() - INTERVAL 10 MINUTE) AS recente FROM video_jobs WHERE id = ?",
    [id],
  );
  if (!j) return "Job não encontrado.";
  if (j.status === "gerando" || j.status === "pronto") return "Este vídeo já foi gerado ou está sendo gerado.";
  if (j.progress === "roteiro" && Number(j.recente)) return "Já estou gerando o roteiro deste vídeo; aguarde um instante.";
  await exec("UPDATE video_jobs SET progress = 'roteiro', locked_at = UTC_TIMESTAMP(), error = NULL WHERE id = ?", [id]);
  void gerarRoteiroDoJob(id).catch((e) => console.error("[video] roteiro:", e));
  return "ok";
}

/** O dono ajustou o roteiro (e o foco por imagem): valida antes de gravar. */
export async function salvarRoteiro(id: number, roteiro: unknown, focus: Record<string, Foco> = {}): Promise<string> {
  const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
  if (!j) return "Job não encontrado.";
  const job = linha(j);
  if (job.status === "gerando" || job.status === "pronto") return "Este vídeo já foi gerado ou está sendo gerado.";
  const [pp] = await query<{ section: string }>("SELECT section FROM posts WHERE id = ?", [job.post_id]);
  const v = validarRoteiro(roteiro, job.images.length, pp?.section ?? "", (job.facts as FatosVideo | null) ?? null, job.serie ?? "");
  if (!v.ok) return `Roteiro inválido: ${v.erro}.`;
  await exec("UPDATE video_jobs SET script = ?, focus = ?, status = IF(status = 'falhou', 'aguardando', status), error = NULL WHERE id = ?", [JSON.stringify(v.roteiro), JSON.stringify(focus), id]);
  return "ok";
}

export const MAX_IMAGENS = 14;
const MAX_VIDEO_BYTES = 80 * 1024 * 1024;

/**
 * O dono enviou um trecho de material de divulgação (trailer/vídeo de imprensa) para recortar. Entra na lista de imagens como
 * item de vídeo; o crédito vira o texto exibido enquanto o trecho aparece. Nada é baixado de sites de terceiros.
 */
export async function adicionarVideo(id: number, file: File, credito: string): Promise<string> {
  const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
  if (!j) return "Job não encontrado.";
  const job = linha(j);
  if (job.status !== "aguardando" && job.status !== "falhou") return "Só dá para acrescentar vídeos enquanto o vídeo está em rascunho (use Editar e refazer).";
  if (job.images.length >= MAX_IMAGENS) return `Limite de ${MAX_IMAGENS} itens por vídeo.`;
  const cred = credito.replace(/[{}\\\r\n]/g, " ").trim().slice(0, 60);
  if (cred.length < 3) return "Informe o crédito/fonte do vídeo (ex.: Bandai Namco). Ele aparece na tela durante o trecho.";
  if (!file.size) return "Nenhum arquivo enviado.";
  if (file.size > MAX_VIDEO_BYTES) return "Vídeo maior que 80 MB.";
  const ext = file.type === "video/mp4" ? "mp4" : file.type === "video/webm" ? "webm" : "";
  if (!ext) return "Formato não aceito: use MP4 ou WebM.";
  const buf = Buffer.from(await file.arrayBuffer());
  const { rel, nome } = pastaUploads(id, `${createHash("sha1").update(buf).digest("hex").slice(0, 8)}.${ext}`);
  await mkdir(join(mediaDir(), rel), { recursive: true });
  await writeFile(join(mediaDir(), rel, nome), buf);
  return anexarVideo(id, job, rel, nome, cred);
}

/** Pasta e nome de um vídeo do job em `video/uploads/AAAA/MM/` (os enviados e os trailers automáticos). */
function pastaUploads(id: number, sufixo: string) {
  const d = new Date();
  return { rel: `video/uploads/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`, nome: `v${id}-${sufixo}` };
}

/**
 * Põe na lista do job um vídeo já gravado em `rel/nome`: confere se o ffmpeg abre (arquivo ruim é apagado), liga a tela dividida
 * no 1º vídeo de um roteiro sem formato escolhido e tira os quadros dos trechos em segundo plano. `trocar` = índice de um vídeo
 * que este substitui (o arquivo antigo é apagado).
 */
async function anexarVideo(id: number, job: JobVideo, rel: string, nome: string, cred: string, extra: Partial<Imagem> = {}, trocar?: number): Promise<string> {
  const caminho = join(mediaDir(), rel, nome);
  const { caminhoFfmpeg } = await import("./gerador.server");
  const binario = await caminhoFfmpeg();
  const info = await new Promise<string>((ok) => {
    const p = spawn(binario, ["-hide_banner", "-threads", "1", "-i", caminho], { stdio: ["ignore", "ignore", "pipe"] });
    let e = "";
    p.stderr.on("data", (x) => (e += String(x)));
    p.on("error", () => ok(""));
    p.on("close", () => ok(e));
  });
  const dur = lerDuracao(info);
  if (dur < 4 || !/Video:/.test(info)) {
    await rm(caminho, { force: true }).catch(() => undefined);
    return "Não deu para ler esse vídeo (ou ele tem menos de 4 segundos).";
  }
  const srcNovo = `/media/${rel}/${nome}`;
  const item: Imagem = { src: srcNovo, alt: `Vídeo: ${cred}`, duracao: Number(dur.toFixed(1)), ...extra };
  if (trocar != null && job.images[trocar]) {
    const antigo = job.images[trocar].src;
    const imagens = job.images.map((x, i) => (i === trocar ? item : x));
    await exec("UPDATE video_jobs SET images = ? WHERE id = ?", [JSON.stringify(imagens), id]);
    if (antigo !== srcNovo && /^\/media\/video\/uploads\/\d{4}\/\d{2}\/[\w.-]+$/.test(antigo)) await rm(join(mediaDir(), antigo.slice("/media/".length)), { force: true }).catch(() => undefined);
    void analisarVideoEnviado(id, srcNovo).catch((e) => console.error("[video] análise do vídeo enviado:", String((e as Error)?.message ?? e).slice(0, 160)));
    return "ok";
  }
  const imagensNovas = [...job.images, item];
  // 1º vídeo de um roteiro que ainda não escolheu formato: liga a tela dividida (vídeo em cima, imagem embaixo).
  const ligaDividido = !!job.script && job.script.layout === undefined;
  if (ligaDividido) await exec("UPDATE video_jobs SET images = ?, script = ? WHERE id = ?", [JSON.stringify(imagensNovas), JSON.stringify({ ...job.script, layout: "dividido", topo: job.images.length }), id]);
  else await exec("UPDATE video_jobs SET images = ? WHERE id = ?", [JSON.stringify(imagensNovas), id]);
  // Os quadros dos trechos (para escolher de onde cada cena começa) saem em segundo plano; a tela se atualiza sozinha.
  void analisarVideoEnviado(id, srcNovo).catch((e) => console.error("[video] análise do vídeo enviado:", String((e as Error)?.message ?? e).slice(0, 160)));
  return ligaDividido ? "ok_dividido" : "ok";
}

/** Pedido pelo dono ("Buscar/Outro trailer"): o motivo da falha fica no job (`error` com "Trailer: ") para o painel mostrar. */
async function avisoTrailer(id: number, outro: boolean, msg: string): Promise<string> {
  if (outro) await exec("UPDATE video_jobs SET error = ? WHERE id = ? AND status = 'aguardando'", [`Trailer: ${msg}`, id]).catch(() => undefined);
  return msg;
}

/**
 * Trailer automático da Steam (docs/video-horizontal.md, VH4). Sem `outro`: só no 1º roteiro, quando a matéria tem jogo na Steam,
 * o job ainda não tem vídeo e o dono não escolheu tela cheia; liga a tela dividida. Com `outro`: troca o trailer automático
 * atual pelo próximo da lista do jogo (ou acrescenta o 1º, se não houver). Nunca lança erro.
 */
export async function trailerAutomatico(id: number, outro = false, appidForcado?: number): Promise<string> {
  try {
    const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
    if (!j) return "Job não encontrado.";
    const job = linha(j);
    if (job.status !== "aguardando" && job.status !== "falhou") return "Só dá para trocar o trailer enquanto o vídeo está em rascunho.";
    const atual = job.images.findIndex((x) => x.steam);
    if (!outro && (job.images.some((x) => ehVideoSrc(x.src)) || job.script?.layout === "cheio")) return "já tem vídeo";
    if (atual < 0 && job.images.length >= MAX_IMAGENS) return `Limite de ${MAX_IMAGENS} itens por vídeo.`;
    const { appidDoPost, trailerSteam } = await import("./fontes/steam.server");
    const appid = atual >= 0 ? job.images[atual].steam!.appid : (appidForcado ?? (await appidDoPost(job.post_id)));
    if (!appid) return await avisoTrailer(id, outro, "esta matéria não tem jogo ligado na Steam (ligue o jogo na matéria ou envie o vídeo abaixo).");
    const n = atual >= 0 ? job.images[atual].steam!.filme + 1 : 0;
    const { rel, nome } = pastaUploads(id, `steam${appid}-${n}-${Date.now().toString(36)}.mp4`);
    await mkdir(join(mediaDir(), rel), { recursive: true });
    // "Buscando o trailer" no painel enquanto baixa (até ~1 min no HLS).
    await exec("UPDATE video_jobs SET progress = 'trailer', locked_at = UTC_TIMESTAMP() WHERE id = ? AND progress IS NULL", [id]);
    const t = await trailerSteam(appid, n, join(mediaDir(), rel, nome)).finally(() => exec("UPDATE video_jobs SET progress = NULL WHERE id = ? AND progress = 'trailer'", [id]).catch(() => undefined));
    if (!t) return await avisoTrailer(id, outro, "A Steam não tem trailer para este jogo (ou não respondeu agora).");
    const cred = t.credito.replace(/^Trailer:\s*/, "").slice(0, 60);
    const r = await anexarVideo(id, job, rel, nome, cred, { steam: { appid, filme: t.filme, total: t.total } }, atual >= 0 ? atual : undefined);
    if (r.startsWith("ok")) await exec("UPDATE video_jobs SET error = NULL WHERE id = ? AND error LIKE 'Trailer: %'", [id]);
    return r.startsWith("ok") ? r : await avisoTrailer(id, outro, r);
  } catch (e) {
    console.warn(`[video] trailer automático do job ${id}: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    return "Não deu para buscar o trailer agora.";
  }
}

/** Roda o ffmpeg e devolve o stderr (nunca lança): serve para ler duração e cortes e para tirar quadros. */
function ffmpegTexto(ff: string, args: string[]): Promise<string> {
  return new Promise((ok) => {
    const p = spawn(ff, args, { stdio: ["ignore", "ignore", "pipe"] });
    let e = "";
    p.stderr.on("data", (x) => (e += String(x)));
    p.on("error", () => ok(e));
    p.on("close", () => ok(e));
  });
}

/**
 * Analisa um vídeo enviado: duração, cortes de cena e um quadro (270 px) de cada ponto de partida possível. Os quadros vão para
 * `images[i].trechos`; no painel o dono vê esses quadros em cada cena de vídeo e escolhe de onde o trecho começa.
 */
export async function analisarVideoEnviado(id: number, src: string): Promise<void> {
  try {
    await analisarVideo(id, src);
  } catch (e) {
    // Falhou: grava lista vazia (a tela para de esperar e oferece o botão para tentar de novo).
    await gravarTrechos(id, src, [], 0).catch(() => undefined);
    throw e;
  }
}

async function gravarTrechos(id: number, src: string, trechos: { ss: number; thumb: string }[], dur: number): Promise<void> {
  const [j] = await query<{ images: unknown }>("SELECT images FROM video_jobs WHERE id = ?", [id]);
  const imagens = json<Imagem[]>(j?.images, []);
  const i = imagens.findIndex((x) => x.src === src);
  if (i < 0) return;
  imagens[i] = { ...imagens[i], ...(dur > 0 ? { duracao: Number(dur.toFixed(1)) } : {}), trechos };
  await exec("UPDATE video_jobs SET images = ? WHERE id = ?", [JSON.stringify(imagens), id]);
}

async function analisarVideo(id: number, src: string): Promise<void> {
  if (!/^\/media\/video\/uploads\/\d{4}\/\d{2}\/[\w.-]+$/.test(src)) return;
  const caminho = join(mediaDir(), src.slice("/media/".length));
  const { caminhoFfmpeg } = await import("./gerador.server");
  const ff = await caminhoFfmpeg();
  let info = "";
  for (let t = 1; t <= 3; t++) {
    info = await ffmpegTexto(ff, comandoCortes(caminho));
    if (lerDuracao(info) > 0) break;
    await new Promise((r) => setTimeout(r, 4000 * t)); // a hospedagem às vezes fica sem processos por instantes
  }
  const dur = lerDuracao(info);
  const pts = candidatos(dur, lerCortes(info));
  const semExt = src.replace(/\.\w+$/, "");
  const trechos: { ss: number; thumb: string }[] = [];
  for (const [k, ss] of pts.entries()) {
    const arq = join(mediaDir(), `${semExt}-t${k}.jpg`.slice("/media/".length));
    await ffmpegTexto(ff, ["-y", "-hide_banner", "-loglevel", "error", "-threads", "1", "-filter_threads", "1", "-ss", String(ss), "-i", caminho, "-frames:v", "1", "-vf", "scale=270:-2", "-q:v", "4", arq]);
    if (await stat(arq).then((x) => x.size > 0).catch(() => false)) trechos.push({ ss, thumb: `${semExt}-t${k}.jpg` });
  }
  await gravarTrechos(id, src, trechos, dur);
}

/** O dono enviou uma imagem própria para o vídeo: entra no fim da lista (os números das imagens existentes não mudam). */
export async function adicionarImagem(id: number, file: File): Promise<string> {
  const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
  if (!j) return "Job não encontrado.";
  const job = linha(j);
  if (job.status !== "aguardando" && job.status !== "falhou") return "Só dá para acrescentar imagens enquanto o vídeo está em rascunho (use Editar e refazer).";
  if (job.images.length >= MAX_IMAGENS) return `Limite de ${MAX_IMAGENS} imagens por vídeo.`;
  const { salvarUpload } = await import("~/social/server/uploads.server");
  const up = await salvarUpload(id, file);
  await exec("UPDATE video_jobs SET images = ? WHERE id = ?", [JSON.stringify([...job.images, { src: up.src, alt: "imagem enviada por você" }]), id]);
  return "ok";
}

/**
 * Botão "Publicar no Instagram (Reels)": envia o MP4 pronto, com a legenda sugerida e a capa. Roda em segundo plano (o Instagram leva
 * minutos para processar o vídeo); o painel atualiza sozinho. Só um envio por vídeo: publicado ou em andamento não repete.
 */
export async function publicarReel(id: number): Promise<string> {
  const { getConta, getToken, marcarTokenInvalido } = await import("~/social/server/conta.server");
  const conta = await getConta();
  const token = await getToken();
  if (!conta.hasToken || !token || conta.token_status !== "ok" || !conta.account_id) return "Instagram não conectado ou com token inválido (veja /admin/instagram).";
  const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
  if (!j || j.status !== "pronto" || !j.video) return "O vídeo precisa estar pronto para publicar.";
  const job = linha(j);
  if (job.ig_status === "publicado") return "Este vídeo já foi publicado no Instagram.";
  const { containerStatus, publicarReel: enviarReel, classificar } = await import("~/social/server/instagram.server");
  // Envio travado ou que "falhou": se o Instagram já publicou aquele contêiner, não envia de novo (a Meta às vezes publica e mesmo
  // assim devolve erro; sem isto o Reel saía duplicado ao clicar de novo).
  const antigo = typeof j.ig_container_id === "string" ? j.ig_container_id : "";
  if ((job.ig_status === "enviando" || job.ig_status === "falhou") && antigo) {
    try {
      if ((await containerStatus(antigo, token)) === "PUBLISHED") {
        await exec("UPDATE video_jobs SET ig_status = 'publicado', ig_published_at = UTC_TIMESTAMP(), ig_error = NULL WHERE id = ?", [id]);
        return "O Instagram já tinha publicado este vídeo (marquei como publicado).";
      }
    } catch {
      /* segue para tentar de novo */
    }
  }
  const r = await exec(
    "UPDATE video_jobs SET ig_status = 'enviando', ig_started_at = UTC_TIMESTAMP(), ig_error = NULL, ig_container_id = NULL WHERE id = ? AND status = 'pronto' AND (ig_status IS NULL OR ig_status = 'falhou' OR (ig_status = 'enviando' AND ig_started_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE))",
    [id],
  );
  if (!r.affected) return "Este vídeo já está sendo enviado ao Instagram.";
  const legenda = (job.captions?.instagram ?? "").trim() || `${job.title ?? MARCA.site}`;
  void (async () => {
    try {
      const { cota } = await import("~/social/server/instagram.server");
      if ((await cota(conta.account_id!, token)).uso >= 95) throw new Error("Cota diária da API do Instagram quase cheia: tente mais tarde.");
      const res = await enviarReel({
        contaId: conta.account_id!,
        token,
        videoUrl: `${SOCIAL.baseUrl}${job.video}`,
        legenda: legenda.slice(0, 2200),
        capaUrl: job.cover ? `${SOCIAL.baseUrl}${job.cover}` : undefined,
        aoCriarContainer: async (cid) => void (await exec("UPDATE video_jobs SET ig_container_id = ? WHERE id = ?", [cid, id])),
      });
      await exec("UPDATE video_jobs SET ig_status = 'publicado', ig_media_id = ?, ig_permalink = ?, ig_published_at = UTC_TIMESTAMP(), ig_error = NULL WHERE id = ?", [res.mediaId, res.link, id]);
    } catch (err) {
      const msg = String((err as Error)?.message ?? err).slice(0, 450);
      // Deu erro, mas o contêiner pode ter sido publicado mesmo assim: confere antes de marcar como falha.
      const [cj] = await query<{ ig_container_id: string | null }>("SELECT ig_container_id FROM video_jobs WHERE id = ?", [id]);
      if (cj?.ig_container_id && (await containerStatus(cj.ig_container_id, token).catch(() => "")) === "PUBLISHED") {
        await exec("UPDATE video_jobs SET ig_status = 'publicado', ig_published_at = UTC_TIMESTAMP(), ig_error = NULL WHERE id = ?", [id]);
        return;
      }
      if (classificar(err).acao === "token") await marcarTokenInvalido("Token do Instagram inválido: gere outro e cole em /admin/instagram.");
      await exec("UPDATE video_jobs SET ig_status = 'falhou', ig_error = ? WHERE id = ?", [msg, id]);
    }
  })();
  return "ok";
}

/** Aprova e começa a gerar o vídeo aqui no servidor (em segundo plano). */
export async function aprovar(id: number): Promise<{ ok: boolean; aviso?: string }> {
  const r = await exec("UPDATE video_jobs SET status = 'aprovado', approved_at = UTC_TIMESTAMP(), error = NULL, attempts = 0, locked_at = NULL WHERE id = ? AND status IN ('aguardando','falhou','pronto') AND script IS NOT NULL", [id]);
  if (!r.affected) return { ok: false, aviso: "Este vídeo não pode ser aprovado agora (sem roteiro ou já em geração)." };
  void processarFilaNoServidor();
  return { ok: true };
}

let gerandoAgora = false;
/** Vídeos cujo cancelamento foi pedido pelo dono (a geração em andamento para na hora). */
const cancelados = new Set<number>();
/** Quantas vezes cada vídeo já esperou a hospedagem liberar processos (o limite da conta estoura por instantes). */
const esperasDeProcesso = new Map<number, number>();

/** Gera, aqui no servidor, o próximo vídeo aprovado (um por vez; em segundo plano). O que sobrar fica `aprovado` e sai na próxima chamada. */
export async function processarFilaNoServidor(): Promise<void> {
  if (gerandoAgora || !hasDatabase()) return;
  if (!pegarVez("vertical")) return; // o longo está montando: este sai quando ele terminar
  gerandoAgora = true;
  let fez = 0;
  try {
    for (let n = 0, parar = false; n < 5 && !parar; n++) {
      const pacote = await proximo();
      if (!pacote) break;
      fez++;
      cancelados.delete(pacote.id);
      const dir = await mkdtemp(join(tmpdir(), "video-"));
      try {
        // Andamento para o painel ("g:42:Montando as cenas"); cada gravação também renova o sinal de vida (locked_at).
        let gravadoEm = 0;
        let gravadoPct = -1;
        const progresso = (pct: number, rotulo: string) => {
          const p = Math.max(0, Math.min(99, Math.round(pct)));
          const agora = Date.now();
          if (p === gravadoPct ? agora - gravadoEm < 30_000 : agora - gravadoEm < 2000 && p - gravadoPct < 3) return;
          gravadoEm = agora;
          gravadoPct = p;
          void exec("UPDATE video_jobs SET progress = ?, locked_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'gerando'", [`g:${p}:${rotulo}`.slice(0, 60), pacote.id]).catch(() => undefined);
        };
        progresso(1, "Começando");
        const out = await gerarVideo(pacote, dir, { qualidade: "leve", progresso, cacheVoz: pacote.cacheVoz ?? dirPrevia(), cancelado: () => cancelados.has(pacote.id) });
        if (cancelados.has(pacote.id)) throw new Error("geração cancelada");
        const semMusica = await readFile(join(dir, SAIDA_SEM_MUSICA)).catch(() => undefined);
        await concluir(pacote.id, { video: await readFile(join(dir, "saida.mp4")), videoSemMusica: semMusica, capa: out.capa, chars: out.chars, duracao: out.duracao });
        esperasDeProcesso.delete(pacote.id);
      } catch (err) {
        let msg = String((err as Error)?.message ?? err);
        if (cancelados.has(pacote.id) || /geração cancelada/.test(msg)) {
          cancelados.delete(pacote.id);
          console.log(`[video] #${pacote.id}: geração cancelada pelo dono`);
          continue;
        }
        if (/ENOENT/.test(msg) && /ffmpeg/i.test(msg)) msg = "ffmpeg não encontrado neste servidor. Confira se o ffmpeg-static foi instalado no deploy.";
        const espera = (esperasDeProcesso.get(pacote.id) ?? 0) + 1;
        if (/pthread_create|Resource temporarily unavailable/i.test(msg) && espera <= 4) {
          // A hospedagem ficou sem folga de processos por alguns instantes (limite da conta): volta para a fila e tenta de novo sozinho.
          esperasDeProcesso.set(pacote.id, espera);
          console.warn(`[video] #${pacote.id}: hospedagem sem processos livres; nova tentativa ${espera}/4 em ${espera * 3} min`);
          await exec("UPDATE video_jobs SET status = 'aprovado', progress = NULL, error = ?, locked_at = NULL, attempts = 0 WHERE id = ?", [`A hospedagem estava sem processos livres (limite da conta). Tento de novo sozinho em ${espera * 3} min (tentativa ${espera} de 4).`, pacote.id]);
          setTimeout(() => void processarFilaNoServidor(), espera * 3 * 60_000);
          parar = true;
        } else {
          esperasDeProcesso.delete(pacote.id);
          console.error(`[video] #${pacote.id} falhou: ${msg.slice(0, 200)}`);
          await falhar(pacote.id, msg);
        }
      } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  } finally {
    gerandoAgora = false;
    soltarVez("vertical");
    // Um longo aprovado que esperou a vez pode montar agora.
    if (fez) void import("./longo/fila-longo.server").then((m) => m.processarLongos()).catch(() => undefined);
  }
}

/**
 * Cancela a geração: o ffmpeg em andamento é encerrado e o vídeo volta para rascunho (nada é perdido: roteiro, imagens e escolhas
 * ficam). Vale também para vídeo aprovado que ainda espera na fila.
 */
export async function cancelarGeracao(id: number): Promise<boolean> {
  const [j] = await query<{ status: string }>("SELECT status FROM video_jobs WHERE id = ?", [id]);
  if (!j || (j.status !== "gerando" && j.status !== "aprovado")) return false;
  if (j.status === "gerando") cancelados.add(id);
  esperasDeProcesso.delete(id);
  await exec("UPDATE video_jobs SET status = 'aguardando', progress = NULL, locked_at = NULL, error = 'Geração cancelada por você. O roteiro e as escolhas estão salvos: aprove de novo quando quiser.' WHERE id = ? AND status IN ('gerando','aprovado')", [id]);
  return true;
}

/** Apaga do disco o MP4 e a capa de um job (só caminhos de /media/video). */
async function apagarArquivosDoJob(id: number): Promise<void> {
  const [v] = await query<{ video: string | null; cover: string | null }>("SELECT video, cover FROM video_jobs WHERE id = ?", [id]);
  for (const f of [v?.video, v?.cover, v?.video ? caminhoSemMusica(v.video) : null]) {
    if (!f || !/^\/media\/video\/\d{4}\/\d{2}\/[\w.-]+$/.test(f)) continue;
    await rm(join(mediaDir(), f.slice("/media/".length)), { force: true }).catch(() => undefined);
  }
  await exec("UPDATE video_jobs SET video = NULL, cover = NULL WHERE id = ?", [id]);
  const [im] = await query<{ images: unknown }>("SELECT images FROM video_jobs WHERE id = ?", [id]);
  for (const x of json<Imagem[]>(im?.images, [])) {
    if (/^\/media\/video\/uploads\/\d{4}\/\d{2}\/[\w.-]+$/.test(x.src)) await rm(join(mediaDir(), x.src.slice("/media/".length)), { force: true }).catch(() => undefined);
    for (const t of x.trechos ?? []) {
      if (/^\/media\/video\/uploads\/\d{4}\/\d{2}\/[\w.-]+\.jpg$/.test(t.thumb)) await rm(join(mediaDir(), t.thumb.slice("/media/".length)), { force: true }).catch(() => undefined);
    }
  }
}

/** Exclui o vídeo (pronto, com falha ou rascunho): some da lista e os arquivos são apagados na hora. Não mexe em vídeo sendo gerado. */
export async function descartar(id: number): Promise<boolean> {
  const r = await exec("UPDATE video_jobs SET status = 'descartado' WHERE id = ? AND status NOT IN ('gerando')", [id]);
  if (!r.affected) return false;
  await apagarArquivosDoJob(id);
  return true;
}

/** "Editar e refazer": volta um vídeo pronto para o rascunho (roteiro, imagens e enquadramentos editáveis); só gera de novo ao aprovar. O MP4 antigo continua até o novo ficar pronto. */
export async function reabrir(id: number): Promise<boolean> {
  const r = await exec("UPDATE video_jobs SET status = 'aguardando', error = NULL, ig_status = NULL, ig_container_id = NULL, ig_media_id = NULL, ig_permalink = NULL, ig_published_at = NULL, ig_error = NULL WHERE id = ? AND status = 'pronto' AND script IS NOT NULL AND (ig_status IS NULL OR ig_status <> 'enviando')", [id]);
  // TikTok: tira da fila o vídeo antigo que ainda não saiu (o novo entra de novo quando ficar pronto).
  if (r.affected > 0)
    await exec(
      "DELETE FROM social_posts WHERE network = 'tiktok' AND kind = 'reel' AND status IN ('pending','preview','failed','skipped') AND CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.videoJobId')) AS UNSIGNED) = ?",
      [id],
    ).catch(() => undefined);
  return r.affected > 0;
}

// ───────────── Geração no servidor ─────────────

export interface PacoteWorker {
  id: number;
  titulo: string;
  secao: string;
  /** Estilo fixo da trilha da série (vazio = pelo id do vídeo). */
  trilha?: string;
  roteiro: Roteiro;
  imagens: { src: string; url: string; foco: Foco; alt?: string; focoBaixo?: string; focoTopo?: string }[];
  voz: string;
  modelo: string;
  velocidade: number;
  estabilidade: number;
  estilo: number;
  efeitos: boolean;
  musica?: "baixa" | "media" | "alta";
  falado: string;
  pronuncia: ItemPronuncia[];
  termos: string[];
  fatos: FatosVideo | null;
  pausa: number;
  chaveSecao: string;
  /** Índice da imagem escolhida para a capa/abertura (opcional). */
  capa?: number;
  fechamento: string;
  /** Pergunta do cartão de fechamento (null = cartão de sempre). */
  pergunta: string | null;
  cta: string;
  baseUrl: string;
  /** Pasta do cache da voz (o corte de vídeo longo usa a do longo: a voz do bloco já está lá). */
  cacheVoz?: string;
}

/** Pega o job aprovado mais antigo (ou o pedido) e o marca como `gerando`. */
export async function proximo(idPedido?: number): Promise<PacoteWorker | null> {
  await recuperarPresos();
  const [j] = await query<Record<string, unknown>>(`SELECT * FROM video_jobs WHERE status = 'aprovado' ${idPedido ? "AND id = ?" : ""} ORDER BY approved_at LIMIT 1`, idPedido ? [idPedido] : []);
  if (!j) return null;
  const r = await exec("UPDATE video_jobs SET status = 'gerando', locked_at = UTC_TIMESTAMP(), attempts = attempts + 1 WHERE id = ? AND status = 'aprovado'", [j.id]);
  if (!r.affected) return null;
  const job = linha(j);
  const pacote = await pacoteDoJob(job);
  if (!pacote) {
    await exec("UPDATE video_jobs SET status = 'falhou', error = 'sem roteiro ou matéria' WHERE id = ?", [job.id]);
    return null;
  }
  return pacote;
}

/** Tudo que o gerador precisa de um job (voz, imagens, fatos, texto falado). `null` se faltar roteiro ou matéria. */
async function pacoteDoJob(job: JobVideo): Promise<PacoteWorker | null> {
  const e = await lerEntrada(job.post_id, await dicaDoPost(job.post_id));
  if (!job.script || !e) return null;
  const cfg = await lerConfig();
  const voz = job.voice_id || vozDaSecao(cfg, e.section);
  // "arte:1" = o slide 1 do post do feed (já gerado, se existir); sem ele, o worker usa a primeira imagem comum.
  const [feed] = await query<{ images: unknown }>("SELECT images FROM social_posts WHERE post_id = ? AND network = 'instagram' AND kind = 'feed'", [job.post_id]);
  const arte1 = json<string[]>(feed?.images, [])[0] ?? null;
  const abs = (s: string) => (s === "arte:1" ? (arte1 ? `${SOCIAL.baseUrl}${arte1}` : s) : s.startsWith("http") || s.startsWith("arte:") || s.startsWith("yt:") ? s : `${SOCIAL.baseUrl}${s}`);
  const dic = await dicionarioCompleto();
  // Corte de vídeo longo (VH10): chip "#3 DA SEMANA", trilha do clima do bloco e a voz do cache do longo.
  const corte = job.longo_id ? await dadosDoCorte(job.longo_id, job.bloco ?? 0) : null;
  return {
    id: job.id,
    titulo: e.titulo,
    secao: corte?.chip || rotuloDaSerie(job.serie ?? "") || (SOCIAL.rotuloSecao[e.section] ?? e.section.toUpperCase()),
    trilha: corte?.trilha ?? MARCA.video.series[job.serie ?? ""]?.trilha,
    ...(corte ? { cacheVoz: dirVozDosLongos() } : {}),
    chaveSecao: e.section,
    roteiro: job.script,
    imagens: job.images.map((x, i) => ({ src: x.src, url: abs(x.src), foco: job.focus[String(i)] ?? "auto", alt: x.alt, focoBaixo: job.focus[`b:${i}`] ?? undefined, focoTopo: job.focus[`t:${i}`] ?? undefined })),
    capa: job.focus["_capa"] != null && Number.isInteger(Number(job.focus["_capa"])) ? Number(job.focus["_capa"]) : undefined,
    voz,
    modelo: job.voice_model || cfg.model,
    velocidade: Math.min(1.2, Math.max(0.7, cfg.speed * ENERGIA_VOZ[cfg.energia].velocidade)),
    efeitos: cfg.efeitos,
    musica: cfg.musica,
    estabilidade: ENERGIA_VOZ[cfg.energia].estabilidade,
    estilo: ENERGIA_VOZ[cfg.energia].estilo,
    falado: textoFalado(job.script, dic, VIDEO.voz.pausaAntesNumero),
    pronuncia: dic,
    fatos: (job.facts as FatosVideo | null) ?? null,
    termos: termosDeDestaque(job.script, (job.facts as FatosVideo | null) ?? null),
    pausa: VIDEO.voz.pausaAntesNumero,
    fechamento: fechamentoFinal(job.script),
    pergunta: perguntaDoFechamento(job.script),
    cta: VIDEO.ctaCartao,
    baseUrl: SOCIAL.baseUrl,
  };
}

/** Cache da voz dos longos (o mesmo de `dirVozLonga` em longo/fila-longo.server.ts, sem importar aquele módulo aqui). */
const dirVozDosLongos = () => join(mediaDir(), "video", "longos", "voz");

async function dadosDoCorte(longoId: number, bloco: number): Promise<{ chip: string; trilha: string } | null> {
  const [l] = await query<{ tipo: "resumo" | "lista"; script: unknown }>("SELECT tipo, script FROM video_longos WHERE id = ?", [longoId]).catch(() => []);
  const r = json<{ blocos?: { posicao: number; clima?: string }[]; lista?: { ranking: boolean } } | null>(l?.script, null);
  const b = r?.blocos?.[bloco];
  if (!l || !b) return null;
  const { chipDoCorte } = await import("./longo/cortes");
  return { chip: chipDoCorte({ tipo: l.tipo, lista: r?.lista as never }, b), trilha: b.clima ?? "energia" };
}

// ───────────── Prévia da voz ("Ouvir a narração") ─────────────

const dirPrevia = () => join(mediaDir(), "video", "previa");

export interface PreviaVoz {
  /** Uma entrada por parte: 0 = gancho, 1..n = cenas, última = fechamento. Cada parte tem o próprio áudio. */
  partes: { texto: string; url: string; dur: number; chars: number }[];
  /** Para cada parte: o texto do roteiro SALVO ainda é o mesmo de quando a voz foi gerada? */
  validas: boolean[];
  /** Caracteres de todas as partes (créditos da ElevenLabs, se tudo fosse gerado do zero). */
  chars: number;
}

/**
 * Prévia da voz do roteiro salvo: o áudio de cada parte (gancho, cenas, fechamento) e se ele ainda vale (o texto daquela parte não mudou
 * desde que a voz foi gerada). `null` se nunca foi gerada.
 */
export async function lerPrevia(job: Pick<JobVideo, "id" | "script">): Promise<PreviaVoz | null> {
  try {
    const meta = JSON.parse(await readFile(join(dirPrevia(), `j${job.id}.json`), "utf8")) as Omit<PreviaVoz, "validas">;
    if (!job.script || !Array.isArray(meta.partes)) return null;
    const atuais = partesDoRoteiro(job.script);
    return { ...meta, validas: meta.partes.map((x, i) => x.texto === atuais[i]) };
  } catch {
    return null;
  }
}

/**
 * Pede a voz das partes do roteiro SEM esperar (a ElevenLabs leva alguns segundos). Só as partes cujo texto mudou são geradas (as outras
 * vêm do cache e não gastam nada); a geração do vídeo reaproveita estes mesmos áudios. O dono ouve tudo ou cena por cena.
 */
export async function pedirPreviaVoz(id: number): Promise<string> {
  const [j] = await query<{ status: string; progress: string | null; recente: number; script: unknown }>(
    "SELECT status, progress, script, (locked_at IS NOT NULL AND locked_at > UTC_TIMESTAMP() - INTERVAL 5 MINUTE) AS recente FROM video_jobs WHERE id = ?",
    [id],
  );
  if (!j) return "Job não encontrado.";
  if (j.status !== "aguardando" && j.status !== "falhou") return "A prévia da voz só vale para vídeo em rascunho.";
  if (!j.script) return "Este vídeo ainda não tem roteiro.";
  if (j.progress === "voz" && Number(j.recente)) return "Já estou gerando a voz deste vídeo; aguarde um instante.";
  await exec("UPDATE video_jobs SET progress = 'voz', locked_at = UTC_TIMESTAMP(), error = NULL WHERE id = ?", [id]);
  void gerarPreviaVoz(id).catch((e) => console.error("[video] prévia da voz:", String((e as Error)?.message ?? e).slice(0, 200)));
  return "ok";
}

async function gerarPreviaVoz(id: number): Promise<void> {
  try {
    const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
    if (!j) return;
    const job = linha(j);
    const pacote = await pacoteDoJob(job);
    if (!pacote) throw new Error("sem roteiro ou matéria");
    const { fala } = textoDaFala(pacote);
    const partes = await vozPorPartes(pacote, fala, { cacheDir: pacote.cacheVoz ?? dirPrevia() });
    const textos = partesDoRoteiro(job.script!);
    const previa: Omit<PreviaVoz, "validas"> = {
      partes: partes.map((x, i) => ({ texto: textos[i] ?? "", url: `/media/video/${pacote.cacheVoz ? "longos/voz" : "previa"}/${x.chave}.mp3`, dur: Number(x.dur.toFixed(2)), chars: x.falado.length })),
      chars: partes.reduce((n, x) => n + x.falado.length, 0),
    };
    await mkdir(dirPrevia(), { recursive: true });
    await writeFile(join(dirPrevia(), `j${id}.json`), JSON.stringify(previa));
    await exec("UPDATE video_jobs SET progress = NULL, error = NULL WHERE id = ?", [id]);
  } catch (err) {
    const msg = String((err as Error)?.message ?? err).slice(0, 400);
    await exec("UPDATE video_jobs SET progress = NULL, status = 'falhou', error = ? WHERE id = ? AND status IN ('aguardando','falhou')", [`Não gerou a prévia da voz: ${msg}`, id]);
  }
}

/** Grava o vídeo e a capa enviados pelo worker e marca `pronto` (com as legendas por rede). */
export async function concluir(id: number, arq: { video: Buffer; videoSemMusica?: Buffer; capa: Buffer; chars: number; duracao: number }): Promise<void> {
  const [j] = await query<Record<string, unknown>>("SELECT * FROM video_jobs WHERE id = ?", [id]);
  if (!j) throw new Error("job não existe");
  const job = linha(j);
  const e = await lerEntrada(job.post_id, await dicaDoPost(job.post_id));
  const d = new Date();
  const dir = `video/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const hash = createHash("sha1").update(arq.video).digest("hex").slice(0, 8);
  await mkdir(join(mediaDir(), dir), { recursive: true });
  await writeFile(join(mediaDir(), dir, `v${id}-${hash}.mp4`), arq.video);
  await writeFile(join(mediaDir(), dir, `v${id}-${hash}.jpg`), arq.capa);
  // Versão do TikTok, sem a música de fundo (o som em alta entra no app). Mesmo nome com "-tiktok": ver caminhoSemMusica().
  if (arq.videoSemMusica) await writeFile(join(mediaDir(), dir, `v${id}-${hash}-tiktok.mp4`), arq.videoSemMusica);
  const legendas = e && job.script ? legendasDoVideo(e, escolherModelo(e), job.script, urlDaMateria(e)) : null;
  await exec(
    "UPDATE video_jobs SET status = 'pronto', progress = NULL, video = ?, cover = ?, chars = ?, duration_s = ?, captions = ?, error = NULL, locked_at = NULL, rendered_at = UTC_TIMESTAMP() WHERE id = ?",
    [`/media/${dir}/v${id}-${hash}.mp4`, `/media/${dir}/v${id}-${hash}.jpg`, Math.round(arq.chars), Math.round(arq.duracao * 10) / 10, legendas ? JSON.stringify(legendas) : null, id],
  );
  // TikTok (docs/tiktok.md): o vídeo pronto entra na fila e o ciclo roda logo. Nunca derruba a conclusão do vídeo.
  void import("~/social/server/tiktok-fila.server")
    .then(async (m) => {
      const r = await m.enfileirarVideo(id);
      if (r.ok) {
        const t = await m.tickTikTok();
        console.log(`[tiktok] depois do vídeo ${id}: ${t.acao}`);
      }
    })
    .catch((e) => console.warn(`[tiktok] gancho do vídeo ${id} falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`));
}

/** Endereço da versão sem música (TikTok) de um vídeo: `/media/video/.../v12-ab12cd34.mp4` → `...-tiktok.mp4`. */
export const caminhoSemMusica = (video: string) => video.replace(/\.mp4$/, "-tiktok.mp4");

export const falhar = (id: number, msg: string) => exec("UPDATE video_jobs SET status = 'falhou', progress = NULL, error = ?, locked_at = NULL WHERE id = ?", [msg.slice(0, 900), id]);

/** `gerando` preso há mais de 20 min (o worker caiu): volta para `aprovado`; depois de 2 tentativas, `falhou`. */
export async function recuperarPresos(): Promise<void> {
  await exec("UPDATE video_jobs SET status = 'falhou', error = 'o gerador não respondeu (2 tentativas)', locked_at = NULL WHERE status = 'gerando' AND locked_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE AND attempts >= 2");
  await exec("UPDATE video_jobs SET status = 'aprovado', locked_at = NULL WHERE status = 'gerando' AND locked_at < UTC_TIMESTAMP() - INTERVAL 15 MINUTE");
}

// ───────────── Escolha automática do dia ─────────────

/** Uma vez por dia, depois da hora configurada: cria o job da melhor matéria das últimas 36 h. Falha aqui nunca derruba a coleta. */
export async function escolherDoDia(): Promise<string> {
  if (!hasDatabase()) return "sem banco";
  const cfg = await lerConfig();
  if (!cfg.enabled || cfg.perDay < 1) return "desligado";
  // Séries de calendário (grátis da semana: quinta; lançamentos da semana: segunda) vêm antes da escolha comum, com horário próprio.
  const cal = await serieDeCalendario(cfg);
  if (cal) {
    const r = await criarJob(cal.postId, "auto", cal.serie);
    if (!("erro" in r)) return `job ${r.id} criado (série ${cal.serie})`;
    console.warn(`[video] série ${cal.serie} não criou: ${r.erro}`);
  }
  const { hora, dia } = horaBR(new Date());
  if (hora < cfg.hour) return "ainda não é a hora";
  const inicio = new Date(`${dia}T03:00:00Z`).toISOString().slice(0, 19).replace("T", " ");
  const [hoje] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM video_jobs WHERE origin = 'auto' AND longo_id IS NULL AND serie <> 'quente' AND created_at >= ?", [inicio]);
  if (Number(hoje?.n ?? 0) >= cfg.perDay) return "já criado hoje";
  const candidatos = await query<{ id: number; v: number | null }>(
    `SELECT p.id, (SELECT SUM(vp.views) FROM visit_pages vp WHERE vp.day >= UTC_DATE() - INTERVAL 1 DAY AND vp.path = CONCAT('/', p.section, '/', p.slug)) AS v
       FROM posts p WHERE p.status = 'published' AND p.published_at <= UTC_TIMESTAMP() AND p.sponsor_order_id IS NULL AND p.published_at > UTC_TIMESTAMP() - INTERVAL ${VIDEO.janelaHoras} HOUR
         AND NOT EXISTS (SELECT 1 FROM video_jobs j WHERE j.post_id = p.id) ORDER BY p.published_at DESC LIMIT 40`,
  ).catch(() => [] as { id: number; v: number | null }[]);
  let melhor: { id: number; rank: number; v: number; rumor: boolean } | null = null;
  for (const c of candidatos) {
    const e = await lerEntrada(c.id, await dicaDoPost(c.id));
    if (!e) continue;
    const rank = rankVideoAuto(e.section, escolherModelo(e));
    if (rank < 0) continue;
    const [fila] = await query<{ overrides: unknown }>("SELECT overrides FROM social_posts WHERE post_id = ? AND network = 'instagram' AND kind = 'feed'", [c.id]);
    if (imagensDisponiveis(e, lerOverrides(fila?.overrides)).length < VIDEO.minImagens) continue;
    const rumor = /rumor|vazamento/i.test(`${e.titulo} ${e.tags.join(" ")}`);
    const cand = { id: c.id, rank, v: Number(c.v ?? 0), rumor };
    if (!melhor || (melhor.rumor && !cand.rumor) || (melhor.rumor === cand.rumor && (cand.rank < melhor.rank || (cand.rank === melhor.rank && cand.v > melhor.v)))) melhor = cand;
  }
  if (!melhor) return "nenhuma matéria boa para vídeo";
  const eFormato = await lerEntrada(melhor.id, await dicaDoPost(melhor.id));
  const formato = eFormato ? serieDoFormato(eFormato, escolherModelo(eFormato), cfg) : "";
  let r = await criarJob(melhor.id, "auto", formato);
  if ("erro" in r && formato) r = await criarJob(melhor.id, "auto"); // sem dados para a série: vídeo avulso
  if ("erro" in r) return `não criou: ${r.erro}`;
  return `job ${r.id} criado`;
}

// ───────────── Painel e limpeza ─────────────

/** Um job com o título e a seção da matéria (para a prévia da capa). */
export async function obterJob(id: number): Promise<(JobVideo & { titulo_post: string; secao_post: string }) | null> {
  const [r] = await query<Record<string, unknown>>("SELECT j.*, p.title AS titulo_post, p.section AS secao_post FROM video_jobs j JOIN posts p ON p.id = j.post_id WHERE j.id = ?", [id]);
  return r ? ({ ...linha(r), titulo_post: String(r.titulo_post ?? ""), secao_post: String(r.secao_post ?? "") }) : null;
}

/** Vídeos em andamento e prontos ainda não publicados (os já publicados vão para a lista recolhida). */
export async function listarJobs(limite = 10): Promise<JobVideo[]> {
  await exec("UPDATE video_jobs SET progress = NULL WHERE (progress IN ('roteiro','voz','trailer') AND (locked_at IS NULL OR locked_at < UTC_TIMESTAMP() - INTERVAL 10 MINUTE)) OR (progress LIKE 'g:%' AND status <> 'gerando')").catch(() => undefined);
  const rows = await query<Record<string, unknown>>(
    "SELECT j.*, p.title, p.section, p.image_url AS post_image FROM video_jobs j JOIN posts p ON p.id = j.post_id WHERE j.status <> 'descartado' AND (j.ig_status IS NULL OR j.ig_status <> 'publicado') ORDER BY j.created_at DESC, j.id DESC LIMIT ?",
    [limite],
  );
  return rows.map(linha);
}

/** Vídeos já publicados no Instagram (mais recentes primeiro), com busca pelo título da matéria. Os arquivos continuam disponíveis para postar em outro lugar. */
export async function listarPublicados(busca = "", limite = 40): Promise<{ itens: JobVideo[]; total: number }> {
  const like = `%${busca.replace(/[%_\\]/g, "").trim()}%`;
  const filtro = busca.trim() ? "AND p.title LIKE ?" : "";
  const args = busca.trim() ? [like] : [];
  const rows = await query<Record<string, unknown>>(
    `SELECT j.*, p.title, p.section, p.image_url AS post_image FROM video_jobs j JOIN posts p ON p.id = j.post_id WHERE j.status = 'pronto' AND j.ig_status = 'publicado' ${filtro} ORDER BY j.ig_published_at DESC, j.id DESC LIMIT ?`,
    [...args, limite],
  );
  const [t] = await query<{ n: number }>(`SELECT COUNT(*) AS n FROM video_jobs j JOIN posts p ON p.id = j.post_id WHERE j.status = 'pronto' AND j.ig_status = 'publicado' ${filtro}`, args);
  return { itens: rows.map(linha), total: Number(t?.n ?? 0) };
}

export async function resumoMes(): Promise<{ prontos: number; creditos: number; aguardando: number }> {
  const [m] = await query<{ n: number; c: number | null }>("SELECT COUNT(*) AS n, SUM(chars) AS c FROM video_jobs WHERE status = 'pronto' AND rendered_at >= DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01')");
  const [a] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM video_jobs WHERE status = 'aguardando'");
  return { prontos: Number(m?.n ?? 0), creditos: Number(m?.c ?? 0), aguardando: Number(a?.n ?? 0) };
}

/** Apaga os arquivos: descartados em 7 dias; prontos em 45 dias (ou 30 dias depois da última publicação, quando houver). */
export async function limparArquivos(): Promise<number> {
  // Lançamentos da semana nasce na segunda e o dono aprova pelo painel; sem aprovação até quarta ~12h (50 h), o rascunho é descartado.
  await exec("UPDATE video_jobs SET status = 'descartado' WHERE serie = 'lancamentos-semana' AND status = 'aguardando' AND created_at < UTC_TIMESTAMP() - INTERVAL 50 HOUR").catch(() => undefined);
  const velhos = await query<{ id: number; video: string | null; cover: string | null; status: string; rendered_at: string | null; created_at: string }>(
    `SELECT id, video, cover, status, rendered_at, created_at FROM video_jobs WHERE video IS NOT NULL AND (
       (status = 'descartado' AND created_at < UTC_TIMESTAMP() - INTERVAL 7 DAY) OR (status = 'pronto' AND rendered_at < UTC_TIMESTAMP() - INTERVAL 45 DAY))`,
  );
  // Vozes de prévia (mp3 e tempos) com mais de 3 dias.
  try {
    for (const f of await readdir(dirPrevia())) {
      const caminho = join(dirPrevia(), f);
      if (Date.now() - (await stat(caminho)).mtimeMs > 3 * 86400_000) await rm(caminho, { force: true });
    }
  } catch {
    /* sem pasta de prévias */
  }
  // Trailers, screenshots e arte da Steam com mais de 7 dias (VH3).
  await import("./fontes/steam.server").then((m) => m.limparFontes()).catch(() => 0);
  let n = 0;
  for (const v of velhos) {
    for (const f of [v.video, v.cover, v.video ? caminhoSemMusica(v.video) : null]) {
      if (!f || !/^\/media\/video\/\d{4}\/\d{2}\/[\w.-]+$/.test(f)) continue;
      await rm(join(mediaDir(), f.slice("/media/".length)), { force: true }).catch(() => undefined);
    }
    await exec("UPDATE video_jobs SET video = NULL, cover = NULL WHERE id = ?", [v.id]);
    n++;
  }
  return n;
}

