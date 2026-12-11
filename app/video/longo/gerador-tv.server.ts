// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Gerador do vídeo horizontal no estilo "programa de TV" (docs/video-formato-tv.md): voz por fala (a mesma do clássico), linha do
// tempo própria (`planoTV`), trailer em tela cheia com o som original sob a voz (curva de ganho calculada), sem música de fundo,
// com legenda queimada (e .srt), contador, cartão do número, transições (flash/tremida), barra de progresso, faixa do nome e selos. Chamado por `gerarLongo` quando `estilo === "tv"`.
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import sharp from "sharp";
import { MARCA } from "~/marca";
import { gerarAss, palavrasDoAlinhamento, type Palavra } from "../../../scripts/video/ass";
import { comandoEfeitos, type EventoEfeito } from "../../../scripts/video/efeitos";
import { comandoCorteH, comandoDivididoH, comandoFundoH, comandoImagemH, comandoJuntarH, comandoMux, comandoParte, comandoTrilhaParte, comandoVozGlobal, definirThreads, H, segmentosTrilho, type CamadaPng } from "../../../scripts/video/horizontal";
import { capitulosTV, comandoAudioTV, comandoMedirLufs, comandoTrailerGlobal, comFadeFinal, dataCurta, envelopeTrailer, ganhoDoTrailer, intervalosDeVoz, lerLufs, medidasTV, planoTV, TV, trailerMudo, type DuracoesVozTV, type TrailerInfo, type TrechoAudio } from "../../../scripts/video/horizontal-tv";
import { ESTILOS } from "../../../scripts/video/musica";
import { alinhamentoEscalado } from "../../../scripts/video/voz-windows";
import { analisarTrailer } from "../fontes/steam.server";
import { caminhoFfmpeg, rodar } from "../gerador.server";
import { jpgKenBurns, pngCartaoH, pngCartaoNumero, pngFaixaNome, pngFundoGrade, pngHud, pngPainelDividido, pngPalavraGigante, pngPreviaTexto, pngSelos, pngSting, pngsTrilho, pngTelaFinal, pngVinhetaEscura, pngVinhetaTexto } from "../render/quadros-h.server";
import { falasComId } from "./cortes";
import { miniaturasDoLongo, vozesDoLongo, type PacoteLongo, type ResultadoLongo } from "./gerador-longo.server";
import { srtDasPalavras } from "./legenda-srt";
import { textoDaPrevia, type RoteiroLongo } from "./roteiro-longo";
import { textoYoutube } from "./youtube-texto";

const NOMES_MES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
const periodoExtenso = (ini: string, fim: string) => {
  const [, mi, di] = ini.split("-").map(Number);
  const [, mf, df] = fim.split("-").map(Number);
  return mi === mf ? `${di} A ${df} DE ${NOMES_MES[mf - 1]}` : `${di} DE ${NOMES_MES[mi - 1]} A ${df} DE ${NOMES_MES[mf - 1]}`;
};

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ");

/**
 * Instante (s, relativo ao começo da fala) em que cada jogo é citado no desfile, na ordem dos blocos: procura a 1ª palavra com 4
 * letras ou mais do nome do jogo, sempre depois da palavra em que achou o jogo anterior. −1 = não achou (o plano divide igual).
 */
export function instantesDosNomes(palavras: Palavra[], nomes: string[]): number[] {
  const norm = palavras.map((w) => semAcento(w.texto).trim());
  let de = 0;
  return nomes.map((nome) => {
    const chaves = semAcento(nome).split(/\s+/).filter((x) => x.length >= 4);
    for (const chave of chaves) {
      const k = norm.findIndex((w, i) => i >= de && w.startsWith(chave.slice(0, 5)));
      if (k >= 0) {
        de = k + 1;
        return palavras[k].ini;
      }
    }
    return -1;
  });
}

export async function gerarLongoTV(p: PacoteLongo, dir: string, o: { log?: (m: string) => void; progresso?: (pct: number, rotulo: string, feitas?: number[], total?: number) => void } = {}): Promise<ResultadoLongo> {
  const r: RoteiroLongo = p.roteiro;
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
  const tv = MARCA.video.longo.tv;

  // 1) Voz: uma parte por fala (desfile e fechamento TV; sem rótulo nem prévias).
  log("voz (estilo TV)");
  o.progresso?.(2, "Gerando a narração");
  const falas = falasComId(r, tv.despedida);
  const textoDe = new Map(falas.map((f) => [f.id, f.texto]));
  const { vozes, caracteres } = await vozesDoLongo(p, falas, dir, ff1);
  const dv = (id: string) => vozes.get(id)?.dur ?? 0;
  const palavrasDaFala = (id: string, dur: number): Palavra[] => palavrasDoAlinhamento(alinhamentoEscalado(textoDe.get(id) ?? "", dur));
  const nomes = r.blocos.map((b) => b.jogo || b.titulo_curto);
  const d: DuracoesVozTV = {
    gancho: dv("gancho"),
    desfile: dv("desfile"),
    nomesDesfile: instantesDosNomes(palavrasDaFala("desfile", dv("desfile")), nomes),
    blocos: r.blocos.map((b, i) => ({ gancho: dv(`b${i}-gancho`), cenas: b.cenas.map((_, k) => dv(`b${i}-c${k}`)) })),
    fechamento: dv("fechamento"),
  };
  fase("voz");

  // 2) Trailers (análise com o som) e linha do tempo.
  const arquivos: string[] = [];
  const tarjas: (string | null | undefined)[] = [];
  const infos: TrailerInfo[] = [];
  for (const b of r.blocos) {
    const arq = mat(b.materiais?.trailer);
    if (!arq || !existsSync(arq)) {
      arquivos.push("");
      tarjas.push(null);
      infos.push({ dur: 0, pts: [], temAudio: false, lufs: null });
      continue;
    }
    const a = await analisarTrailer(arq, dir);
    arquivos.push(arq);
    tarjas.push(a.tarjas);
    infos.push({ dur: a.dur, pts: a.pts, temAudio: a.temAudio ?? false, lufs: a.lufs ?? null, pretos: a.pretos });
    log(`trailer ${basename(join(arq, ".."))}: ${a.dur.toFixed(0)} s, ${a.temAudio ? `${(a.lufs ?? 0).toFixed(1)} LUFS` : "sem áudio"}${a.tarjas ? `, tarjas ${a.tarjas}` : ""}, ${a.pretos?.length ?? 0} telas pretas`);
  }
  const plano = planoTV(r, d, infos, { fracaoVozMin: tv.fracaoVozMin, pausaMaxS: tv.pausaMaxS, dividido: tv.dividido });
  const caps = capitulosTV(r, plano);
  const med = medidasTV(plano);
  const mudos = r.blocos.map((b, i) => (infos[i].dur > 0 && (trailerMudo(infos[i]) || b.somTrailer === "mudo")) || infos[i].dur <= 0);
  log(`plano: ${plano.partes.length} partes, ${plano.total.toFixed(1)} s; trailer na tela ${med.trailerS.toFixed(0)} s (${(med.fracaoTrailer * 100).toFixed(0)}%), voz ${(med.fracaoVoz * 100).toFixed(0)}% do tempo; blocos sem som de trailer (plano B): ${mudos.filter(Boolean).length}`);
  fase("plano e trailers");

  // 3) Quadros.
  log("quadros");
  const salvar = async (nome: string, b: Buffer) => (await writeFile(join(dir, nome), b), nome);
  await salvar("fundo-grade.png", await pngFundoGrade());
  await salvar("sting.png", await pngSting());
  const tituloLista = (r.lista?.titulo ?? "").replace(/\s+/g, " ").trim();
  const nomePrograma = r.tipo === "resumo" ? tv.nomes.resumo : tv.nomes.lista;
  await salvar("vinheta-texto.png", await pngVinhetaTexto(nomePrograma, r.tipo === "lista" && tituloLista ? (tituloLista.length > 64 ? `${tituloLista.slice(0, 63).trimEnd()}…` : tituloLista) : `Edição ${r.edicao} · ${periodoExtenso(r.periodo.ini, r.periodo.fim)}`));
  await salvar("tela-final.png", await pngTelaFinal(r.pergunta, MARCA.dominio, { transparente: true }));
  await salvar("hud-logo.png", await pngHud(0, 0, false));
  // Elementos do vídeo clássico (pedido do dono, 2026-12-10): vinheta nas bordas, barra de progresso com os capítulos, cartão do número
  // e contador "#N DE T" no canto de cada bloco.
  await salvar("vinheta-escura.png", await pngVinhetaEscura());
  const trilho = await pngsTrilho(segmentosTrilho(caps, plano.total));
  await salvar("trilho-fundo.png", trilho.fundo);
  await salvar("trilho-fendas.png", trilho.fendas);
  // CTAs de retenção (como as prévias do clássico): no começo ("fique até o final") e no meio ("ainda vem"), sobre o trailer.
  const [rotuloMeio, tituloMeio] = textoDaPrevia(r);
  await salvar("cta-meio.png", await pngPreviaTexto(rotuloMeio, tituloMeio));
  const blocoDoMeio = r.blocos.length >= 3 ? Math.floor(r.blocos.length / 2) : -1;
  const totalItens = r.tipo === "resumo" ? Math.max(...r.blocos.map((x) => x.posicao)) : r.blocos.length;
  const anoAtual = Number(r.periodo.fim.slice(0, 4)) || new Date().getFullYear();
  const temSelos: boolean[] = [];
  for (const [i, b] of r.blocos.entries()) {
    await salvar(`numero-${i}.png`, await pngCartaoNumero(b.posicao, b.titulo_curto, b.status));
    await salvar(`hud-${i}.png`, await pngHud(b.posicao, totalItens));
    await salvar(`faixa-${i}.png`, await pngFaixaNome(b.jogo || b.titulo_curto, b.materiais?.credito));
    const l = b.fatos?.lancamento;
    const data = l?.data ? dataCurta(l.ano ? `${l.data}/${l.ano}` : l.data, anoAtual) : null;
    const selos = await pngSelos(data, b.fatos?.plataformas ?? []);
    temSelos.push(!!selos);
    if (selos) await salvar(`selos-${i}.png`, selos);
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

  // 4) Partes: uma passada por parte (legenda, tremida, flash, trilho e camadas).
  const partesMp4: string[] = [];
  const feitas: number[] = [];
  const eventos: EventoEfeito[] = [];
  let nMov = 0;
  for (const [k, parte] of plano.partes.entries()) {
    const t0 = Date.now();
    const pronta = !!p.retomar && existsSync(join(dir, `parte${k}.ok`)) && existsSync(join(dir, `parte${k}.mp4`));
    const ffParte = pronta ? async () => "" : ff1;
    const clips: string[] = [];
    for (const [j, v] of parte.visuais.entries()) {
      const saida = `p${k}-v${j}.mp4`;
      if (v.tipo === "trailer" && arquivos[v.bloco]) await ffParte(comandoCorteH({ arquivo: arquivos[v.bloco], ss: v.ss ?? 0, dur: v.dur, saida, leve: p.leve, tarjas: tarjas[v.bloco], soco: false }));
      else if (v.tipo === "dividido" && arquivos[v.bloco]) {
        // Trailer à esquerda (1200×1080) e o cartão de informação no painel da direita (o mesmo recurso dos vídeos clássicos).
        const c = parte.cartoes[v.cartao ?? 0];
        const cartao = c ? await pngCartaoH(c.tipo, r.blocos[v.bloco].fatos ?? {}, H.dividido.escalaCartao) : null;
        await salvar(`painel-${k}-${j}.png`, await pngPainelDividido(cartao));
        await ffParte(comandoDivididoH({ arquivo: arquivos[v.bloco], ss: v.ss ?? 0, dur: v.dur, painel: `painel-${k}-${j}.png`, saida, leve: p.leve, tarjas: tarjas[v.bloco] }));
      } else if (v.tipo === "imagem" || v.tipo === "trailer" || v.tipo === "dividido") {
        const imgs = r.blocos[v.bloco].materiais?.imagens.filter((x) => existsSync(mat(x))) ?? [];
        const img = imgs.length ? await imagemKB(mat(imgs[v.ordem % imgs.length])) : "fundo-grade.png";
        await ffParte(comandoImagemH({ arquivo: img, dur: v.dur, movimento: nMov++, saida, leve: p.leve }));
      } else await ffParte(comandoFundoH({ arquivo: parte.tipo === "sting" ? "sting.png" : "fundo-grade.png", dur: v.dur, saida, leve: p.leve }));
      clips.push(saida);
    }
    // Camadas por tipo de parte: só a marca no canto, a faixa do nome e os selos (nada piscando).
    const camadas: CamadaPng[] = [];
    const tremidas: number[] = [];
    // CTA do meio: no fim do bloco anterior ao do meio (o do começo foi tirado a pedido do dono, 2026-12-10).
    if (parte.tipo === "bloco" && parte.bloco === blocoDoMeio - 1) {
      const ini = Math.max(2, parte.dur - 2.9);
      camadas.push({ arquivo: "cta-meio.png", ini, fim: ini + 2.4, fadeIn: 0.25, fadeOut: 0.3 });
      eventos.push({ t: parte.ini + ini, tipo: "subida" });
    }
    if (parte.tipo === "gancho" || parte.tipo === "desfile" || parte.tipo === "bloco" || parte.tipo === "fechamento") camadas.push({ arquivo: "vinheta-escura.png" });
    if (parte.tipo === "gancho" || parte.tipo === "desfile" || parte.tipo === "fechamento") camadas.push({ arquivo: "hud-logo.png" });
    if (parte.tipo === "vinheta") camadas.push({ arquivo: "vinheta-texto.png", ini: 0.2, fadeIn: 0.3, y: "24*pow(1-min(max((t-0.2)/0.4,0),1),3)" });
    if (parte.tipo === "telaFinal") camadas.push({ arquivo: "tela-final.png", fadeIn: 0.4 });
    if (parte.tipo === "bloco") {
      const i = parte.bloco!;
      // Cartão do número (1,6 s, entra da esquerda) e, depois dele, o contador no alto à esquerda (a marca fica sozinha até lá).
      camadas.push({ arquivo: "hud-logo.png", ini: 0, fim: 1.6 });
      camadas.push({ arquivo: `numero-${i}.png`, ini: 0, fim: 1.6, fadeIn: 0.2, fadeOut: 0.25, x: "-160*pow(1-min(t/0.35,1),3)" });
      camadas.push({ arquivo: `hud-${i}.png`, ini: 1.6, fadeIn: 0.2 });
      eventos.push({ t: Math.max(0, parte.ini - 0.2), tipo: "whoosh" }, { t: parte.ini + 0.02, tipo: "impacto" });
      tremidas.push(0.02);
      const f = parte.janelas?.faixa;
      if (f) {
        camadas.push({ arquivo: `faixa-${i}.png`, ini: f[0], fim: f[1], fadeIn: 0.2, fadeOut: 0.3, x: `-80*pow(1-min(max((t-${f[0].toFixed(3)})/0.35,0),1),3)` });
        eventos.push({ t: parte.ini + f[0], tipo: "tique" });
      }
      const s = parte.janelas?.selos;
      if (s && temSelos[i]) {
        camadas.push({ arquivo: `selos-${i}.png`, ini: s[0], fim: s[1], fadeIn: 0.2, fadeOut: 0.3, x: `60*pow(1-min(max((t-${s[0].toFixed(3)})/0.35,0),1),3)` });
        eventos.push({ t: parte.ini + s[0], tipo: "tique" });
      }
    }
    if (parte.tipo === "sting") eventos.push({ t: parte.ini, tipo: "impacto" }, { t: parte.ini + 0.85, tipo: "whoosh" });
    if (parte.tipo === "vinheta") eventos.push({ t: Math.max(0, parte.ini - 0.2), tipo: "whoosh" }, { t: parte.ini + 0.2, tipo: "impacto" });
    // Legenda queimada (pedido do dono, 2026-12-10): palavra por palavra, menor e acima da faixa do nome e dos selos (base em y 840).
    const palavrasParte: Palavra[] = [];
    for (const v of parte.vozes) for (const w of palavrasDaFala(v.id, v.dur)) palavrasParte.push({ texto: w.texto, ini: w.ini + v.ini, fim: w.fim + v.ini });
    // A voz do gancho nasce no sting (1 s) e passa para o gancho: a legenda do gancho recebe as palavras que sobram do sting, com o tempo deslocado.
    const anterior = k > 0 ? plano.partes[k - 1] : undefined;
    if (parte.tipo === "gancho" && anterior?.tipo === "sting") {
      for (const v of anterior.vozes) for (const w of palavrasDaFala(v.id, v.dur)) {
        const ini = w.ini + v.ini - anterior.dur;
        const fim = w.fim + v.ini - anterior.dur;
        if (fim > 0.05) palavrasParte.push({ texto: w.texto, ini: Math.max(0, ini), fim });
      }
    }
    let ass: string | undefined;
    if (MARCA.video.longo.tv.legenda && palavrasParte.length) {
      ass = `parte${k}.ass`;
      await writeFile(join(dir, ass), gerarAss(palavrasParte, { tela: "horizontal", tamanho: TV.legenda.tamanho, margemV: TV.legenda.margemV, termos: parte.bloco !== undefined && r.blocos[parte.bloco].jogo ? [r.blocos[parte.bloco].jogo!] : [] }));
    }
    // Palavra gigante: o 1º ano (19xx/20xx) que a fala diz no bloco, fora da tela dividida (o trailer ocupa só a esquerda nela).
    if (parte.tipo === "bloco") {
      const emDividido = (t: number) => parte.visuais.some((v) => v.tipo === "dividido" && t >= v.ini - 0.2 && t <= v.ini + v.dur);
      const w = palavrasParte.find((x) => x.ini >= 1.8 && /^(19|20)\d\d$/.test(x.texto.replace(/[^0-9]/g, "")) && !emDividido(x.ini));
      if (w) {
        await salvar(`palavra-${k}.png`, await pngPalavraGigante(w.texto.replace(/[^0-9]/g, "")));
        camadas.push({ arquivo: `palavra-${k}.png`, ini: w.ini, fim: w.ini + 0.75, fadeIn: 0.06, fadeOut: 0.14, y: `-40*pow(1-min(max((t-${w.ini.toFixed(3)})/0.18,0),1),2)` });
        tremidas.push(w.ini);
        eventos.push({ t: parte.ini + w.ini, tipo: "pop" });
      }
    }
    // Transições: flash branco de 2 quadros em cada troca de visual (menos na vinheta e na tela final).
    const flashes = parte.tipo === "vinheta" || parte.tipo === "telaFinal" ? [] : parte.visuais.filter((v) => v.ini > 0).map((v) => v.ini);
    const comTrilho = parte.tipo === "vinheta" || parte.tipo === "bloco" || parte.tipo === "fechamento";
    const saidaParte = `parte${k}.mp4`;
    await ffParte(
      comandoParte({ clips, dur: parte.dur, camadas, ass, faixaVinheta: parte.tipo === "sting" || parte.tipo === "vinheta", trilho: comTrilho ? { fundo: "trilho-fundo.png", fendas: "trilho-fendas.png", iniGlobal: parte.ini, total: plano.total } : undefined, camera: { tremidas, socos: [] }, flashes, saida: saidaParte, leve: p.leve }),
    );
    for (const c of clips) await rm(join(dir, c), { force: true });
    if (!pronta) await writeFile(join(dir, `parte${k}.ok`), "ok");
    feitas.push(k);
    o.progresso?.(8 + (80 * (k + 1)) / plano.partes.length, `Parte ${k + 1} de ${plano.partes.length}`, feitas, plano.partes.length);
    partesMp4.push(saidaParte);
    const seg = (Date.now() - t0) / 1000;
    tempos[`parte ${k} (${parte.tipo})`] = seg;
    log(`parte ${k + 1}/${plano.partes.length} (${parte.tipo}, ${parte.dur.toFixed(1)} s): ${pronta ? "já estava pronta" : `${seg.toFixed(1)} s`}`);
  }
  marco = Date.now();

  // 5) Junta as partes.
  o.progresso?.(90, "Juntando as partes e o áudio", feitas, plano.partes.length);
  await writeFile(join(dir, "partes.txt"), partesMp4.map((x) => `file '${x}'`).join("\n"));
  await ff1(comandoJuntarH("partes.txt", "video.mp4"));
  fase("junção");

  // 6) Áudio: voz + som do trailer com a curva de ganho + efeitos. Sem música de fundo.
  log("áudio");
  const vozGlobal: { arquivo: string; ini: number }[] = [];
  for (const parte of plano.partes) for (const v of parte.vozes) vozGlobal.push({ arquivo: vozes.get(v.id)!.arquivo, ini: parte.ini + v.ini });
  await ff1(comandoVozGlobal({ partes: vozGlobal, total: plano.total, saida: "voz.wav" }));
  const trechos: TrechoAudio[] = [];
  for (const [k, parte] of plano.partes.entries()) {
    const i = parte.bloco;
    // Plano B: bloco sem som aproveitável (sem trailer, sem faixa de áudio ou marcado "mudo") ganha a trilha sintetizada do clima.
    if (parte.tipo === "bloco" && i !== undefined && mudos[i]) {
      const nome = r.blocos[i].clima ?? "energia";
      await ff1(comandoTrilhaParte(ESTILOS.find((e) => e.nome === nome) ?? ESTILOS[0], parte.dur, `mus${k}.wav`));
      trechos.push({ arquivo: `mus${k}.wav`, ss: 0, dur: parte.dur, ini: parte.ini, ganhoDb: 0, normalizarLufs: TV.planoBLufs });
      continue;
    }
    for (const v of parte.visuais) {
      if ((v.tipo !== "trailer" && v.tipo !== "dividido") || !arquivos[v.bloco] || mudos[v.bloco]) continue;
      const extra = parte.tipo === "telaFinal" ? -6 : 0;
      trechos.push({ arquivo: arquivos[v.bloco], ss: v.ss ?? 0, dur: v.dur, ini: parte.ini + v.ini, ganhoDb: ganhoDoTrailer(infos[v.bloco].lufs, r.blocos[v.bloco].somTrailer) + extra });
    }
  }
  let trailerWav: string | undefined;
  if (trechos.length) {
    const tg = comandoTrailerGlobal({ trechos, total: plano.total, saida: "trailer.wav" });
    await writeFile(join(dir, "trailer-tv.txt"), tg.script);
    await ff1(tg.args);
    trailerWav = "trailer.wav";
  }
  await ff1(comandoEfeitos(eventos.sort((a, b) => a.t - b.t), plano.total, "efeitos.wav", p.leve));
  const baixoDb = p.trailerSobVoz ?? -18;
  const pontos = comFadeFinal(envelopeTrailer(intervalosDeVoz(plano), plano.total, baixoDb), plano.total, 4);
  const au = comandoAudioTV({ voz: "voz.wav", trailer: trailerWav, efeitos: "efeitos.wav", pontos, total: plano.total, saida: "audio.wav" });
  await writeFile(join(dir, "audio-tv.txt"), au.script);
  await ff1(au.args);
  await ff1(comandoMux("video.mp4", "audio.wav", "resumo.mp4"));
  const medido = lerLufs(await rodar(ff, comandoMedirLufs(join(dir, "audio.wav")), dir).catch(() => ""));
  if (medido) log(`mistura: ${medido.lufs.toFixed(1)} LUFS${medido.pico !== null ? `, pico ${medido.pico.toFixed(1)} dBFS` : ""}`);
  fase("áudio e junção final");

  // 7) Legenda (.srt), miniaturas e texto do YouTube.
  const palavras: Palavra[] = [];
  for (const parte of plano.partes) for (const v of parte.vozes) for (const w of palavrasDaFala(v.id, v.dur)) palavras.push({ texto: w.texto, ini: w.ini + parte.ini + v.ini, fim: w.fim + parte.ini + v.ini });
  await writeFile(join(dir, "legendas.srt"), srtDasPalavras(palavras), "utf8");
  const mini = await miniaturasDoLongo(r, mat, join(dir, "fundo-grade.png"));
  await writeFile(join(dir, "miniatura-a.jpg"), mini.a);
  await writeFile(join(dir, "miniatura-b.jpg"), mini.b);
  const yt = textoYoutube(r, caps, { total: plano.total, avisoVoz: MARCA.video.avisoVoz, hashtags: MARCA.video.longo.hashtags, tags: MARCA.video.longo.tags });
  await writeFile(join(dir, "youtube.txt"), `TÍTULOS (escolha um):\n${yt.titulos.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n\nDESCRIÇÃO:\n${yt.descricao}\n\nTAGS:\n${(yt.tags ?? []).join(", ")}\n`, "utf8");

  // 8) Quadros de conferência: 1,5 s de cada bloco (faixa), 1 s depois do início da última cena (selos) e o meio das outras partes.
  if (p.conferencia !== false) {
    for (const [k, x] of plano.partes.entries()) {
      const um = (t: number, nome: string) => ff1(["-y", "-hide_banner", "-loglevel", "error", "-ss", (x.ini + t).toFixed(2), "-i", "resumo.mp4", "-frames:v", "1", nome]);
      if (x.tipo === "bloco") {
        await um(1.5, `quadro_${k}_faixa.png`);
        if (x.janelas?.selos) await um(x.janelas.selos[0] + 1, `quadro_${k}_selos.png`);
      } else await um(x.dur / 2, `quadro_${k}_${x.tipo}.png`);
    }
  }
  await sharp(mini.a).resize(320, 180).jpeg().toFile(join(dir, "miniatura-a-320.jpg"));
  fase("legendas, miniaturas e quadros");

  return { mp4: join(dir, "resumo.mp4"), miniaturas: [join(dir, "miniatura-a.jpg"), join(dir, "miniatura-b.jpg")], youtube: join(dir, "youtube.txt"), duracao: plano.total, caracteres, capitulos: caps, legendas: join(dir, "legendas.srt"), tempos };
}
