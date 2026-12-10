// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Gerador do vídeo horizontal longo (docs/video-horizontal.md, VH0.8): voz por partes, linha do tempo, cortes de trailer,
// screenshots com movimento, quadros, uma parte por vez (cada uma em uma passada), junção sem recodificar, áudio global
// (voz, respiros do trailer, trilha por bloco com abaixamento, efeitos), miniaturas e o texto do YouTube.
// Protótipo: os materiais vêm do disco (scripts/video/fixtures/steam); no servidor (VH7) virão de /media.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import sharp from "sharp";
import { MARCA } from "~/marca";
import { classificar, gerarAss, palavrasDoAlinhamento, type Palavra } from "../../../scripts/video/ass";
import { comandoEfeitos, somDoCartao, type EventoEfeito } from "../../../scripts/video/efeitos";
import { capitulos, comandoAudioLongo, comandoConcatAudio, comandoCorteH, comandoDivididoH, comandoFundoH, comandoImagemH, comandoJuntarH, comandoMusicaFaixa, comandoMux, comandoParte, comandoRespiros, comandoTrilhaParte, definirThreads, comandoVozGlobal, H, planoLongo, tempoDeTrailer, segmentosTrilho, type CamadaPng, type DuracoesVoz, type Parte } from "../../../scripts/video/horizontal";
import { ESTILOS } from "../../../scripts/video/musica";
import { sintetizar } from "../../../scripts/video/elevenlabs";
import type { ItemPronuncia } from "../../../scripts/video/falar";
import { alinhamentoEscalado, vozWindows } from "../../../scripts/video/voz-windows";
import { VIDEO } from "../config";
import { caminhoFfmpeg, rodar } from "../gerador.server";
import { jpgKenBurns, jpgMosaico, miniaturas, pngCartaoH, pngPalavraGigante, pngCartaoNumero, pngFundoGrade, pngHud, pngPainelDividido, pngPreviaTexto, pngsTrilho, pngTelaFinal, pngVinhetaEscura, pngVinhetaTexto } from "../render/quadros-h.server";
import { faladosPorGrupo, falasComId } from "./cortes";
import { arteEscolhida, indiceDaArte, opcoesArte } from "./editor-longo";
import { mostraRanking, textoDaPrevia, type RoteiroLongo } from "./roteiro-longo";
import { faixaDaEdicao } from "./faixas-musica.server";
import { textoYoutube } from "./youtube-texto";
import { analisarTrailer } from "../fontes/steam.server";

export interface PacoteLongo {
  roteiro: RoteiroLongo;
  /** Pasta onde os caminhos relativos de `materiais` são resolvidos. */
  baseMateriais: string;
  voz: "falsa" | "windows" | "eleven";
  /** Voz da ElevenLabs (no servidor). Cada fala tem cache próprio em `cacheDir` (os cortes do VH10 reaproveitam). */
  eleven?: { chave: string; voz: string; modelo: string; velocidade: number; estabilidade?: number; estilo?: number; dic: ItemPronuncia[]; pausa: number; cacheDir: string };
  respiro: boolean;
  /** Estilo TV: som do trailer sob a voz, em dB (−22, −18 ou −14). */
  trailerSobVoz?: number;
  leve: boolean;
  /** Threads do x264: 1 na VPS (padrão), 0 = todos os núcleos (teste local). */
  threads?: number;
  /** Pula as partes já montadas (`parteK.ok` na pasta): retoma depois de o servidor cair no meio. */
  retomar?: boolean;
  /** Quadros PNG de conferência no fim (teste local; o servidor não precisa). Padrão: true. */
  conferencia?: boolean;
}

/** Chave de cache de uma fala: mesmo texto falado, mesma voz e mesmos ajustes = mesmo áudio. */
export const chaveVozLonga = (falado: string, e: NonNullable<PacoteLongo["eleven"]>) =>
  createHash("sha1").update(JSON.stringify([falado, e.voz, e.modelo, e.velocidade, e.estabilidade ?? null, e.estilo ?? null])).digest("hex").slice(0, 20);

/**
 * Voz de uma fala com cache (mp3 + alinhamento ao lado): usada pela montagem e pela prévia do painel. `novos` = caracteres
 * gastos agora (0 quando veio do cache).
 */
export async function vozEmCache(e: NonNullable<PacoteLongo["eleven"]>, falados: string[], i: number): Promise<{ mp3: Buffer; novos: number }> {
  const falado = falados[i];
  const chave = chaveVozLonga(falado, e);
  const noCache = join(e.cacheDir, `${chave}.mp3`);
  const pronto = await readFile(noCache).catch(() => null);
  if (pronto) return { mp3: pronto, novos: 0 };
  const sint = await sintetizar({ chave: e.chave, voz: e.voz, modelo: e.modelo, velocidade: e.velocidade, estabilidade: e.estabilidade, estilo: e.estilo, texto: falado, antes: falados[i - 1]?.slice(-300), depois: falados[i + 1]?.slice(0, 300) });
  const mp3 = sint.mp3 as Buffer;
  await mkdir(e.cacheDir, { recursive: true });
  await writeFile(noCache, mp3);
  // Alinhamento ao lado (mesmo formato do cache do vertical): o corte vertical do bloco (VH10) acha tudo aqui, 0 crédito.
  await writeFile(join(e.cacheDir, `${chave}.json`), JSON.stringify(sint.alinhamento));
  return { mp3, novos: falado.length };
}

export interface ResultadoLongo {
  mp4: string;
  miniaturas: string[];
  youtube: string;
  duracao: number;
  caracteres: number;
  capitulos: { t: number; rotulo: string }[];
  /** Estilo TV: arquivo .srt com a fala (opcional no YouTube). */
  legendas?: string;
  tempos: Record<string, number>;
}

const NOMES_MES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
const periodoExtenso = (ini: string, fim: string) => {
  const [, mi, di] = ini.split("-").map(Number);
  const [, mf, df] = fim.split("-").map(Number);
  return mi === mf ? `${di} A ${df} DE ${NOMES_MES[mf - 1]}` : `${di} DE ${NOMES_MES[mi - 1]} A ${df} DE ${NOMES_MES[mf - 1]}`;
};

/**
 * Voz de todas as falas (uma parte por fala, arquivo `voz-<id>` na pasta). ElevenLabs: o texto falado passa pela pronúncia e cada
 * fala tem cache próprio; Windows/falsa: voz do computador ou um tom (teste). `caracteres` = o que a ElevenLabs cobrou agora
 * (0 do cache) ou, nas outras vozes, o texto todo (estimativa).
 */
export async function vozesDoLongo(p: PacoteLongo, falas: { id: string; texto: string }[], dir: string, ff1: (args: string[]) => Promise<string>): Promise<{ vozes: Map<string, { arquivo: string; dur: number }>; caracteres: number }> {
  const vozes = new Map<string, { arquivo: string; dur: number }>();
  const e = p.voz === "eleven" ? p.eleven : undefined;
  if (p.voz === "eleven" && !e) throw new Error("voz da ElevenLabs sem configuração");
  const falados = e ? faladosPorGrupo(falas, e.dic, e.pausa).map((t, i) => t || falas[i].texto) : [];
  let caracteresEleven = 0;
  for (const [i, f] of falas.entries()) {
    if (e) {
      const { mp3, novos } = await vozEmCache(e, falados, i);
      caracteresEleven += novos;
      await writeFile(join(dir, `voz-${f.id}.mp3`), mp3);
      // O mp3 da ElevenLabs é CBR de 128 kbps: a duração sai do tamanho.
      vozes.set(f.id, { arquivo: `voz-${f.id}.mp3`, dur: (mp3.length * 8) / 128_000 });
      continue;
    }
    const w = p.voz === "windows" ? await vozWindows(f.texto, dir, `voz-${f.id}`) : null;
    if (w) vozes.set(f.id, { arquivo: basename(w.arquivo), dur: w.dur });
    else {
      const dur = Math.max(0.6, [...f.texto].length * 0.065);
      await ff1(["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", `sine=frequency=220:duration=${dur.toFixed(2)}`, `voz-${f.id}.wav`]);
      vozes.set(f.id, { arquivo: `voz-${f.id}.wav`, dur });
    }
  }
  return { vozes, caracteres: e ? caracteresEleven : falas.reduce((a, f) => a + f.texto.length, 0) };
}

export async function gerarLongo(p: PacoteLongo, dir: string, o: { log?: (m: string) => void; progresso?: (pct: number, rotulo: string, feitas?: number[], total?: number) => void } = {}): Promise<ResultadoLongo> {
  // Estilo programa de TV (docs/video-formato-tv.md): outro gerador (import tardio: ele usa funções deste arquivo).
  if (p.roteiro.estilo === "tv") return (await import("./gerador-tv.server")).gerarLongoTV(p, dir, o);
  const r = p.roteiro;
  const log = o.log ?? (() => undefined);
  const tempos: Record<string, number> = {};
  let marco = Date.now();
  const fase = (nome: string) => {
    tempos[nome] = (Date.now() - marco) / 1000;
    marco = Date.now();
  };
  const ff = await caminhoFfmpeg();
  definirThreads(p.threads ?? 1);
  await mkdir(join(dir, "fonts"), { recursive: true });
  await copyFile(join(process.cwd(), MARCA.fontes.legenda.ttf), join(dir, "fonts", basename(MARCA.fontes.legenda.ttf)));
  const mat = (rel?: string) => (rel ? join(p.baseMateriais, rel) : "");
  const ff1 = (args: string[], total?: number) => rodar(ff, args, dir, total ? { total } : {});

  // 1) Voz: uma parte por fala.
  log("voz");
  const falas = falasComId(r);
  o.progresso?.(2, "Gerando a narração");
  const { vozes, caracteres } = await vozesDoLongo(p, falas, dir, ff1);
  const dv = (id: string) => vozes.get(id)?.dur ?? 0;
  const d: DuracoesVoz = {
    gancho: dv("gancho"),
    blocos: r.blocos.map((b, i) => ({ rotulo: dv(`b${i}-rotulo`), gancho: dv(`b${i}-gancho`), cenas: b.cenas.map((_, k) => dv(`b${i}-c${k}`)) })),
    previas: r.previas.map((_, k) => dv(`previa${k}`)),
    fechamento: dv("fechamento"),
  };
  fase("voz");

  // 2) Linha do tempo, capítulos e trilho.
  const plano = planoLongo(r, d, { respiro: p.respiro });
  const caps = capitulos(r, plano);
  const trilho = await pngsTrilho(segmentosTrilho(caps, plano.total));
  await writeFile(join(dir, "trilho-fundo.png"), trilho.fundo);
  await writeFile(join(dir, "trilho-fendas.png"), trilho.fendas);
  const tt = tempoDeTrailer(plano);
  log(`plano: ${plano.partes.length} partes, ${plano.total.toFixed(1)} s; trailer ${tt.segundos.toFixed(0)} s (${(tt.fracao * 100).toFixed(0)}%)`);

  // 3) Trailers: cortes de cena e pontos de partida por bloco.
  const pontos: { arquivo: string; pts: number[]; dur: number; tarjas?: string | null }[] = [];
  for (const b of r.blocos) {
    const arquivo = mat(b.materiais?.trailer);
    if (!arquivo) {
      pontos.push({ arquivo: "", pts: [], dur: 0 });
      continue;
    }
    // Cortes e tarjas ficam guardados ao lado do trailer (VH3): a 2ª montagem com o mesmo trailer não refaz.
    const { pts, dur, tarjas } = await analisarTrailer(arquivo, dir);
    if (tarjas) log(`tarjas pretas em ${basename(arquivo)}: recorte ${tarjas}`);
    pontos.push({ arquivo, pts, dur, tarjas });
  }
  /** Ponto de partida do corte `ordem` do trailer do bloco (espalhado pelo trailer, sem repetir em sequência). */
  const ssDe = (bloco: number, ordem: number, dur: number) => {
    const pt = pontos[bloco];
    if (!pt.pts.length) return 0;
    const i = (ordem * 7 + bloco * 3 + 2) % pt.pts.length;
    return Math.max(0, Math.min(pt.pts[i], pt.dur - dur - 0.5));
  };
  fase("trailers");

  // 4) Quadros fixos.
  log("quadros");
  const salvarPng = async (nome: string, b: Buffer) => (await writeFile(join(dir, nome), b), nome);
  await salvarPng("vinheta-escura.png", await pngVinhetaEscura());
  await salvarPng("fundo-grade.png", await pngFundoGrade());
  // Lista: "LISTA" + o título do artigo (VH11).
  const tituloLista = (r.lista?.titulo ?? "").replace(/\s+/g, " ").trim();
  await salvarPng(
    "vinheta-texto.png",
    await pngVinhetaTexto(r.tipo === "resumo" ? "Resumo da semana" : "Lista", r.tipo === "lista" && tituloLista ? (tituloLista.length > 64 ? `${tituloLista.slice(0, 63).trimEnd()}…` : tituloLista) : `Edição ${r.edicao} · ${periodoExtenso(r.periodo.ini, r.periodo.fim)}`),
  );
  await salvarPng("tela-final.png", await pngTelaFinal(r.pergunta, MARCA.dominio));
  await salvarPng("previa-texto.png", await pngPreviaTexto(...textoDaPrevia(r)));
  await salvarPng("hud-logo.png", await pngHud(0, 0, false));
  for (const [i, b] of r.blocos.entries()) {
    await salvarPng(`numero-${i}.png`, await pngCartaoNumero(b.posicao, b.titulo_curto, b.status));
    await salvarPng(`hud-${i}.png`, await pngHud(b.posicao, r.tipo === "resumo" ? Math.max(...r.blocos.map((x) => x.posicao)) : r.blocos.length));
  }
  const kb = new Map<string, string>();
  const imagemKB = async (arquivo: string) => {
    if (!kb.has(arquivo)) {
      const nome = `kb-${kb.size}.jpg`;
      await writeFile(join(dir, nome), await jpgKenBurns(await readFile(arquivo)));
      kb.set(arquivo, nome);
    }
    return kb.get(arquivo)!;
  };
  fase("quadros");

  // 5) Partes.
  const partesMp4: string[] = [];
  const eventos: EventoEfeito[] = [];
  let nMov = 0;
  const feitas: number[] = [];
  for (const [k, parte] of plano.partes.entries()) {
    const t0 = Date.now();
    const b = parte.bloco !== undefined ? r.blocos[parte.bloco] : undefined;
    // Parte já montada numa tentativa anterior: os quadros e eventos são refeitos (rápido), o ffmpeg não.
    const pronta = !!p.retomar && existsSync(join(dir, `parte${k}.ok`)) && existsSync(join(dir, `parte${k}.mp4`));
    const ffParte = pronta ? async () => "" : ff1;
    const clips: string[] = [];
    const creditos: { ini: number; fim: number; texto: string }[] = [];
    for (const [j, v] of parte.visuais.entries()) {
      const saida = `p${k}-v${j}.mp4`;
      const bv = r.blocos[v.bloco];
      if (v.tipo === "trailer" && pontos[v.bloco]?.arquivo) {
        await ffParte(comandoCorteH({ arquivo: pontos[v.bloco].arquivo, ss: ssDe(v.bloco, v.ordem, v.dur), dur: v.dur, saida, leve: p.leve, tarjas: pontos[v.bloco].tarjas, soco: parte.tipo !== "previa" }));
        if (bv.materiais?.credito && parte.tipo === "bloco") creditos.push({ ini: v.ini, fim: v.ini + v.dur, texto: bv.materiais.credito });
      } else if (v.tipo === "dividido" && pontos[v.bloco]?.arquivo) {
        const c = parte.cartoes[v.cartao ?? 0];
        const cartao = c ? await pngCartaoH(c.tipo, bv.fatos ?? {}, H.dividido.escalaCartao) : null;
        await salvarPng(`painel-${k}-${j}.png`, await pngPainelDividido(cartao));
        await ffParte(comandoDivididoH({ arquivo: pontos[v.bloco].arquivo, ss: ssDe(v.bloco, v.ordem, v.dur), dur: v.dur, painel: `painel-${k}-${j}.png`, saida, leve: p.leve, tarjas: pontos[v.bloco].tarjas }));
      } else if (v.tipo === "imagem" || ((v.tipo === "trailer" || v.tipo === "dividido") && !pontos[v.bloco]?.arquivo)) {
        const imgs = bv.materiais?.imagens ?? [];
        const img = imgs.length ? await imagemKB(mat(imgs[v.ordem % imgs.length])) : "fundo-grade.png";
        await ffParte(comandoImagemH({ arquivo: img, dur: v.dur, movimento: nMov++, saida, leve: p.leve }));
      } else if (v.tipo === "mosaico") {
        const imgs = await Promise.all(r.blocos.flatMap((x) => (x.materiais?.imagens ?? []).slice(0, 2)).slice(0, 4).map((x) => readFile(mat(x))));
        await writeFile(join(dir, "mosaico.jpg"), await jpgMosaico(imgs));
        await ffParte(comandoImagemH({ arquivo: "mosaico.jpg", dur: v.dur, movimento: 0, saida, leve: p.leve }));
      } else {
        await ffParte(comandoFundoH({ arquivo: parte.tipo === "telaFinal" ? "tela-final.png" : "fundo-grade.png", dur: v.dur, saida, leve: p.leve }));
      }
      clips.push(saida);
    }

    // Palavras da fala com tempo (legenda, palavras gigantes, socos de zoom). Sem o "Número X.", que já está na tela.
    const palavras: Palavra[] = [];
    for (const v of parte.vozes) {
      if (/-rotulo$/.test(v.id)) continue;
      for (const w of palavrasDoAlinhamento(alinhamentoEscalado(v.texto, v.dur))) palavras.push({ texto: w.texto, ini: w.ini + v.ini, fim: w.fim + v.ini });
    }
    const tremidas: number[] = [];
    const socos: number[] = [];

    // Camadas por tipo de parte.
    const camadas: CamadaPng[] = [];
    if (parte.tipo === "gancho" || parte.tipo === "bloco" || parte.tipo === "fechamento") camadas.push({ arquivo: "vinheta-escura.png" });
    // Logo e nome do site o vídeo inteiro (a vinheta já os mostra grandes; no item, o contador traz a logo depois do número).
    if (parte.tipo === "gancho" || parte.tipo === "fechamento" || parte.tipo === "telaFinal") camadas.push({ arquivo: "hud-logo.png" });
    if (parte.tipo === "bloco") camadas.push({ arquivo: "hud-logo.png", ini: 0, fim: 1.6 });
    if (parte.tipo === "vinheta") camadas.push({ arquivo: "vinheta-texto.png", ini: 0.2, fadeIn: 0.3, y: "24*pow(1-min(max((t-0.2)/0.4,0),1),3)" });
    if (parte.tipo === "bloco") {
      const i = parte.bloco!;
      camadas.push({ arquivo: `numero-${i}.png`, ini: 0, fim: 1.6, fadeIn: 0.2, fadeOut: 0.25, x: "-160*pow(1-min(t/0.35,1),3)" });
      camadas.push({ arquivo: `hud-${i}.png`, ini: 1.6, fadeIn: 0.2 });
      for (const [ci, c] of parte.cartoes.entries()) {
        if (c.modo !== "canto") continue;
        const png = await pngCartaoH(c.tipo, b?.fatos ?? {}, H.cartao.escala);
        if (!png) continue;
        const nome = await salvarPng(`cartao-${k}-${ci}.png`, png.png);
        // Mola: entra de baixo, passa um pouco do ponto e assenta (u de 0 a 1 em 0,45 s).
        const u = `min(max((t-${c.ini.toFixed(3)})/0.45,0),1)`;
        camadas.push({ arquivo: nome, ini: c.ini, fim: c.ini + c.dur, fadeIn: 0.15, fadeOut: 0.2, x: H.cartao.x, y: `${H.cartao.y}+80*cos(PI*1.5*${u})*(1-${u})` });
        if (c.tipo === "nota" || c.tipo === "preco" || c.tipo === "status") tremidas.push(c.ini);
      }
      // Palavras gigantes: no instante em que a fala diz a palavra (1ª palavra do destaque).
      const norm = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9%]/g, "");
      for (const [di, dest] of (b?.destaques ?? []).slice(0, 2).entries()) {
        const alvo = norm(dest.split(/\s+/)[0]);
        const w = palavras.find((x) => x.ini >= 1.6 && norm(x.texto) === alvo);
        if (!w) continue;
        const nome = await salvarPng(`palavra-${k}-${di}.png`, await pngPalavraGigante(dest));
        camadas.push({ arquivo: nome, ini: w.ini, fim: w.ini + 0.75, fadeIn: 0.06, fadeOut: 0.14, y: `-40*pow(1-min(max((t-${w.ini.toFixed(3)})/0.18,0),1),2)` });
        tremidas.push(w.ini);
        socos.push(w.ini);
        eventos.push({ t: parte.ini + w.ini, tipo: "pop" });
      }
      tremidas.push(0.02);
    }
    if (parte.tipo === "previa") camadas.push({ arquivo: "hud-logo.png" }, { arquivo: "previa-texto.png" });

    // Soco de zoom quando a fala diz um número (até 3 por parte).
    if (parte.tipo === "bloco" || parte.tipo === "gancho") {
      const classes = classificar(palavras, b?.jogo ? [b.jogo] : []);
      palavras.forEach((w, i) => {
        if (classes[i]?.classe === "numero" && socos.length < 4 && !socos.some((t) => Math.abs(t - w.ini) < 1.5)) socos.push(w.ini);
      });
    }
    // Flash nas trocas de visual (menos na vinheta e na tela final).
    const flashes = parte.tipo === "vinheta" || parte.tipo === "telaFinal" ? [] : parte.visuais.filter((v) => v.ini > 0).map((v) => v.ini);

    // Legenda da parte.
    let ass: string | undefined;
    if (palavras.length) {
      ass = `parte${k}.ass`;
      const termos = b?.jogo ? [b.jogo] : [];
      await writeFile(join(dir, ass), gerarAss(palavras, { tela: "horizontal", termos, creditos }));
    }
    const comTrilho = parte.tipo === "vinheta" || parte.tipo === "bloco" || parte.tipo === "previa";
    const saidaParte = `parte${k}.mp4`;
    await ffParte(
      comandoParte({ clips, dur: parte.dur, camadas, previa: parte.tipo === "previa", faixaVinheta: parte.tipo === "vinheta", trilho: comTrilho ? { fundo: "trilho-fundo.png", fendas: "trilho-fendas.png", iniGlobal: parte.ini, total: plano.total } : undefined, ass, camera: { tremidas, socos }, flashes, saida: saidaParte, leve: p.leve }),
      parte.dur,
    );
    for (const c of clips) await rm(join(dir, c), { force: true });
    if (!pronta) await writeFile(join(dir, `parte${k}.ok`), "ok");
    feitas.push(k);
    o.progresso?.(8 + (80 * (k + 1)) / plano.partes.length, `Parte ${k + 1} de ${plano.partes.length}`, feitas, plano.partes.length);
    partesMp4.push(saidaParte);
    eventosDaParte(parte, eventos);
    const seg = (Date.now() - t0) / 1000;
    tempos[`parte ${k} (${parte.tipo})`] = seg;
    log(`parte ${k + 1}/${plano.partes.length} (${parte.tipo}, ${parte.dur.toFixed(1)} s): ${pronta ? "já estava pronta" : `${seg.toFixed(1)} s`}`);
  }
  marco = Date.now();

  // 6) Junta as partes.
  o.progresso?.(90, "Juntando as partes e o áudio", feitas, plano.partes.length);
  await writeFile(join(dir, "partes.txt"), partesMp4.map((x) => `file '${x}'`).join("\n"));
  await ff1(comandoJuntarH("partes.txt", "video.mp4"));
  fase("junção");

  // 7) Áudio.
  log("áudio");
  const vozGlobal: { arquivo: string; ini: number }[] = [];
  for (const parte of plano.partes) for (const v of parte.vozes) vozGlobal.push({ arquivo: vozes.get(v.id)!.arquivo, ini: parte.ini + v.ini });
  await ff1(comandoVozGlobal({ partes: vozGlobal, total: plano.total, saida: "voz.wav" }));
  let respiro: string | undefined;
  if (p.respiro) {
    const trechos = plano.partes
      .filter((x) => x.tipo === "bloco" && x.respiro && pontos[x.bloco!]?.arquivo)
      .map((x) => {
        const v0 = x.visuais.find((v) => v.tipo === "trailer");
        return { arquivo: pontos[x.bloco!].arquivo, ss: ssDe(x.bloco!, v0?.ordem ?? 0, v0?.dur ?? 4) + x.respiro!.ini, dur: x.respiro!.dur, ini: x.ini + x.respiro!.ini };
      });
    if (trechos.length) {
      await ff1(comandoRespiros({ trechos, total: plano.total, saida: "respiro.wav" }));
      respiro = "respiro.wav";
    }
  }
  const estiloDe = (x: Parte) => {
    const nome = x.tipo === "bloco" ? (r.blocos[x.bloco!].clima ?? "energia") : x.tipo === "previa" ? "tensao" : "energia";
    return ESTILOS.find((e) => e.nome === nome) ?? ESTILOS[0];
  };
  // Música de fundo: faixa real do dono (assets/musica ou MEDIA_DIR/video/musica), se houver; senão a trilha sintetizada.
  const faixa = await faixaDaEdicao(r.edicao).catch(() => null);
  if (faixa) {
    log(`música de fundo: ${basename(faixa)}`);
    await ff1(comandoMusicaFaixa(faixa, plano.total, "musica.wav"));
  } else {
    const trilhas: string[] = [];
    for (const [k, x] of plano.partes.entries()) {
      await ff1(comandoTrilhaParte(estiloDe(x), x.dur, `mus${k}.wav`));
      trilhas.push(`mus${k}.wav`);
    }
    await ff1(comandoConcatAudio(trilhas, "musica.wav", { st: Math.max(0, plano.total - 3), d: 3 }));
  }
  await ff1(comandoEfeitos(eventos.sort((a, b) => a.t - b.t), plano.total, "efeitos.wav", p.leve));
  const vol = VIDEO.musica.media;
  await ff1(comandoAudioLongo({ voz: "voz.wav", respiro, musica: "musica.wav", efeitos: "efeitos.wav", volumeMusica: vol.volume, razao: vol.razao, total: plano.total, saida: "audio.wav" }));
  await ff1(comandoMux("video.mp4", "audio.wav", "resumo.mp4"));
  fase("áudio e junção final");

  // 8) Miniaturas e texto do YouTube.
  const mini = await miniaturasDoLongo(r, mat, join(dir, "fundo-grade.png"));
  await writeFile(join(dir, "miniatura-a.jpg"), mini.a);
  await writeFile(join(dir, "miniatura-b.jpg"), mini.b);
  const yt = textoYoutube(r, caps, { total: plano.total, avisoVoz: MARCA.video.avisoVoz, hashtags: MARCA.video.longo.hashtags, tags: MARCA.video.longo.tags });
  await writeFile(
    join(dir, "youtube.txt"),
    `TÍTULOS (escolha um):\n${yt.titulos.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n\nDESCRIÇÃO:\n${yt.descricao}\n\nTAGS:\n${(yt.tags ?? []).join(", ")}\n`,
    "utf8",
  );

  // 9) Quadros de conferência (meio de cada parte e 0,5 s de cada bloco). Só no teste local.
  for (const [k, x] of p.conferencia === false ? [] : plano.partes.entries()) {
    await ff1(["-y", "-hide_banner", "-loglevel", "error", "-ss", (x.ini + x.dur / 2).toFixed(2), "-i", "resumo.mp4", "-frames:v", "1", `quadro_${k}_${x.tipo}.png`]);
    if (x.tipo === "bloco") await ff1(["-y", "-hide_banner", "-loglevel", "error", "-ss", (x.ini + 0.5).toFixed(2), "-i", "resumo.mp4", "-frames:v", "1", `quadro_numero_${x.bloco}.png`]);
  }
  const miniCheck = await sharp(mini.a).resize(320, 180).jpeg().toBuffer();
  await writeFile(join(dir, "miniatura-a-320.jpg"), miniCheck);
  fase("miniaturas e quadros");

  return { mp4: join(dir, "resumo.mp4"), miniaturas: [join(dir, "miniatura-a.jpg"), join(dir, "miniatura-b.jpg")], youtube: join(dir, "youtube.txt"), duracao: plano.total, caracteres, capitulos: caps, tempos };
}

/**
 * Miniaturas A e B: fundo = a arte escolhida no painel entre as candidatas do bloco nº 1 (arte grande da Steam e
 * screenshots); sem nenhuma no disco, o fundo de grade. Também usada para refazer só as miniaturas de um vídeo pronto.
 */
export async function miniaturasDoLongo(r: RoteiroLongo, mat: (rel?: string) => string, fundo: string): Promise<{ a: Buffer; b: Buffer }> {
  const um = r.blocos[indiceDaArte(r)];
  const opcoes = opcoesArte(um?.materiais?.arte, um?.materiais?.imagens ?? []).filter((x) => existsSync(mat(x)));
  const escolhida = arteEscolhida(opcoes, r.miniatura.arte);
  const arte = escolhida ? await readFile(mat(escolhida)) : await readFile(fundo);
  // Lista sem ranking: chip "LISTA" e, no lugar do "#1" da miniatura B, quantos itens a lista tem.
  const chip = r.tipo === "resumo" ? `RESUMO #${r.edicao}` : mostraRanking(r) ? `TOP ${r.blocos.length}` : "LISTA";
  return miniaturas({ arte, a: r.miniatura.a, destaqueA: r.miniatura.destaqueA, b: r.miniatura.b, escalaA: r.miniatura.escalaA, escalaB: r.miniatura.escalaB, chip, numero: mostraRanking(r) ? "#1" : String(r.blocos.length) });
}

/** Efeitos sonoros da parte (instantes globais). */
function eventosDaParte(x: Parte, out: EventoEfeito[]) {
  const t = (s: number) => Math.max(0, x.ini + s);
  if (x.tipo === "gancho") out.push({ t: 0, tipo: "impacto" });
  if (x.tipo === "vinheta") out.push({ t: t(-0.2), tipo: "whoosh" }, { t: t(0.2), tipo: "impacto" });
  if (x.tipo === "bloco") {
    out.push({ t: t(-0.2), tipo: "whoosh" }, { t: t(0.02), tipo: "impacto" }, { t: t(1.6), tipo: "tique" });
    for (const c of x.cartoes) out.push({ t: t(c.ini), tipo: c.tipo === "status" || c.tipo === "citacao" ? "tique" : somDoCartao(c.tipo) });
  }
  if (x.tipo === "previa") out.push({ t: t(0), tipo: "subida" }, { t: t(Math.max(0.8, x.dur - 0.15)), tipo: "impacto" });
  if (x.tipo === "fechamento" || x.tipo === "telaFinal") out.push({ t: t(-0.2), tipo: "whoosh" });
}

