// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Vídeo horizontal longo (1920×1080, docs/video-horizontal.md): linha do tempo (partes, visuais, vozes, cartões, capítulos) e os
// comandos do ffmpeg de cada etapa. Funções puras: não rodam nada, não leem disco.
import { indiceDoAlvo, mostraRanking, type RoteiroLongo, type TipoCartaoLongo } from "../../app/video/longo/roteiro-longo";
import { expressaoMusica, type Estilo } from "./musica";

export const FPS_H = 30;

/** Geometria (docs/video-horizontal.md, "Geometria das camadas"). */
export const H = {
  largura: 1920,
  altura: 1080,
  contador: { x: 64, y: 40 },
  cartao: { x: 1110, y: 176, escala: 0.8 },
  dividido: { trailerLargura: 1200, painelX: 1200, escalaCartao: 0.68 },
  trilho: { y: 1072, altura: 8 },
  vinheta: { faixaY: 760 },
};

/** Tempos da receita (segundos). */
export const LONGO = {
  numeroS: 1.6,
  previaMinS: 2.5,
  vinhetaS: 4,
  telaFinalS: 12,
  /** Trechos de trailer mais curtos (teto de material de terceiros; VH1). */
  trailerS: 3.5,
  imagemS: 4.5,
  visualMaxS: 6,
  visualMinS: 1.5,
  respiroS: 1.2,
  cartaoS: 4.5,
  divididoMaxS: 5.5,
  /** Teto de trailer dentro do bloco (fração do tempo; o dividido conta 60%, a área que o trailer ocupa). Com o gancho e a
   *  prévia, o vídeo inteiro fica em ~40% (docs/video-horizontal.md, VH1: Content ID e "conteúdo reutilizado"). */
  fracaoTrailerBloco: 0.35,
  flashS: 0.5,
  pausaS: 0.15,
  folgaFimS: 0.6,
};

export type TipoParte = "gancho" | "vinheta" | "bloco" | "previa" | "fechamento" | "telaFinal" | "sting" | "desfile";
export type TipoVisual = "trailer" | "imagem" | "dividido" | "mosaico" | "fundo";

export interface VisualPlano {
  tipo: TipoVisual;
  /** Relativo à parte. */
  ini: number;
  dur: number;
  /** Bloco de onde vem o material (trailer/imagens). */
  bloco: number;
  /** Trailer: ordem do corte dentro do bloco (para escolher o trecho). Imagem: índice da imagem. */
  ordem: number;
  /** Dividido: o cartão que vai no painel. */
  cartao?: number;
  /** Estilo TV: ponto de partida (s) no trailer do bloco; imagem e áudio usam o mesmo. Ausente = escolhido pelo gerador (clássico). */
  ss?: number;
}
export interface VozPlano {
  /** Chave da parte de voz (ex.: "b0-gancho"). */
  id: string;
  texto: string;
  ini: number;
  dur: number;
}
export interface CartaoPlano {
  tipo: TipoCartaoLongo;
  ini: number;
  dur: number;
  /** "canto": sobre o vídeo, à direita; "painel": no painel do dividido. */
  modo: "canto" | "painel";
}
export interface Parte {
  tipo: TipoParte;
  /** Início global (s). */
  ini: number;
  dur: number;
  bloco?: number;
  previa?: number;
  vozes: VozPlano[];
  visuais: VisualPlano[];
  cartoes: CartaoPlano[];
  /** Trecho do áudio original do trailer depois do "Número X." (relativo à parte). */
  respiro?: { ini: number; dur: number };
  /** Estilo TV: janelas (relativas à parte) da faixa do nome e dos selos de data/plataforma. */
  janelas?: { faixa?: [number, number]; selos?: [number, number] };
}
export interface PlanoLongo {
  partes: Parte[];
  total: number;
}

/** Duração de cada parte de voz (s), pela ordem do roteiro. */
export interface DuracoesVoz {
  gancho: number;
  blocos: { rotulo: number; gancho: number; cenas: number[] }[];
  previas: number[];
  /** Pergunta + fechamento, numa parte só. */
  fechamento: number;
}

/** Partes na ordem de exibição, com a regra das prévias (as do roteiro, depois do bloco indicado). */
export function ordemPartes(r: RoteiroLongo): { tipo: TipoParte; bloco?: number; previa?: number }[] {
  const out: { tipo: TipoParte; bloco?: number; previa?: number }[] = [{ tipo: "gancho" }, { tipo: "vinheta" }];
  r.blocos.forEach((_, i) => {
    out.push({ tipo: "bloco", bloco: i });
    r.previas.forEach((p, k) => {
      if (p.depoisDoBloco === i && i < r.blocos.length - 1) out.push({ tipo: "previa", previa: k });
    });
  });
  out.push({ tipo: "fechamento" }, { tipo: "telaFinal" });
  return out;
}

/** Preenche [a, b) com visuais alternando trailer e imagem; o último absorve a sobra (nunca menor que o mínimo). */
type EstadoBloco = { proximo: "trailer" | "imagem"; trailers: number; imagens: number; nImagens: number; segTrailer: number };

function preencher(a: number, b: number, bloco: number, estado: EstadoBloco): VisualPlano[] {
  const out: VisualPlano[] = [];
  let t = a;
  while (b - t > 0.001) {
    let tipo = estado.nImagens ? estado.proximo : "trailer";
    // Teto de trailer: passou da fração, o trecho vira imagem (o 1º trailer do bloco sempre entra).
    if (tipo === "trailer" && estado.nImagens && t > 0 && estado.segTrailer + LONGO.trailerS > LONGO.fracaoTrailerBloco * (t + LONGO.trailerS)) tipo = "imagem";
    const alvo = tipo === "trailer" ? LONGO.trailerS : LONGO.imagemS;
    let dur = Math.min(alvo, b - t);
    const sobra = b - t - dur;
    if (sobra > 0 && sobra < LONGO.visualMinS) {
      // Junta a sobra se couber no máximo; senão divide em dois iguais.
      if (dur + sobra <= LONGO.visualMaxS) dur += sobra;
      else dur = (b - t) / 2;
    }
    out.push({ tipo, ini: t, dur, bloco, ordem: tipo === "trailer" ? estado.trailers++ : estado.imagens++ % Math.max(1, estado.nImagens) });
    if (tipo === "trailer") estado.segTrailer += dur;
    estado.proximo = tipo === "trailer" ? "imagem" : "trailer";
    t += dur;
  }
  return out;
}

/** Linha do tempo completa a partir das durações de voz. `respiro` liga o trecho do áudio original depois do número. */
export function planoLongo(r: RoteiroLongo, d: DuracoesVoz, o: { respiro?: boolean } = {}): PlanoLongo {
  const partes: Parte[] = [];
  let ini = 0;
  // Trailer do gancho e das prévias: o do bloco prometido (o nº 1, ou o item mais forte da Lista sem ranking).
  const ultimo = indiceDoAlvo(r);
  for (const p of ordemPartes(r)) {
    let parte: Parte;
    if (p.tipo === "gancho") {
      const vozIni = 0.3;
      const dur = Math.max(6, vozIni + d.gancho + 0.5);
      const visuais: VisualPlano[] = [];
      for (let t = 0, k = 0; t < dur - 0.001; k++) {
        const len = dur - t - 3.5 < LONGO.visualMinS ? dur - t : 3.5;
        visuais.push({ tipo: "trailer", ini: t, dur: len, bloco: ultimo, ordem: k });
        t += len;
      }
      parte = { tipo: "gancho", ini, dur, vozes: [{ id: "gancho", texto: r.gancho.fala, ini: vozIni, dur: d.gancho }], visuais, cartoes: [] };
    } else if (p.tipo === "vinheta") {
      parte = { tipo: "vinheta", ini, dur: LONGO.vinhetaS, vozes: [], visuais: [{ tipo: "fundo", ini: 0, dur: LONGO.vinhetaS, bloco: 0, ordem: 0 }], cartoes: [] };
    } else if (p.tipo === "bloco") {
      const i = p.bloco!;
      const b = r.blocos[i];
      const db = d.blocos[i];
      const vozes: VozPlano[] = [{ id: `b${i}-rotulo`, texto: b.rotulo, ini: 0.15, dur: db.rotulo }];
      let t = 0.15 + db.rotulo + 0.1;
      let respiro: Parte["respiro"];
      if (o.respiro) {
        respiro = { ini: t, dur: LONGO.respiroS };
        t += LONGO.respiroS;
      }
      t = Math.max(t, LONGO.numeroS);
      vozes.push({ id: `b${i}-gancho`, texto: b.gancho, ini: t, dur: db.gancho });
      t += db.gancho + LONGO.pausaS;
      const iniCenas: number[] = [];
      b.cenas.forEach((c, k) => {
        iniCenas.push(t);
        vozes.push({ id: `b${i}-c${k}`, texto: c.fala, ini: t, dur: db.cenas[k] ?? 0 });
        t += (db.cenas[k] ?? 0) + LONGO.pausaS;
      });
      const dur = t - LONGO.pausaS + LONGO.folgaFimS;
      // Cartões: no máximo 2, a partir do início da cena que pede; "dividido" vira um visual com o cartão no painel.
      const cartoes: CartaoPlano[] = [];
      const janelas: { a: number; b: number; cartao: number }[] = [];
      b.cenas.forEach((c, k) => {
        if (!c.cartao || cartoes.length >= 2) return;
        const a = Math.max(iniCenas[k], LONGO.numeroS);
        const fimCena = k + 1 < iniCenas.length ? iniCenas[k + 1] : dur;
        if (c.visual === "dividido") {
          const fim = Math.min(fimCena, a + LONGO.divididoMaxS, dur);
          if (fim - a >= 2.5) {
            janelas.push({ a, b: fim, cartao: cartoes.length });
            cartoes.push({ tipo: c.cartao, ini: a, dur: fim - a, modo: "painel" });
            return;
          }
        }
        cartoes.push({ tipo: c.cartao, ini: a, dur: Math.min(LONGO.cartaoS, dur - a - 0.2), modo: "canto" });
      });
      const nImagens = b.materiais?.imagens.length ?? 0;
      const estado: EstadoBloco = { proximo: "trailer", trailers: 0, imagens: 0, nImagens, segTrailer: 0 };
      const visuais: VisualPlano[] = [];
      let cursor = 0;
      for (const j of janelas.sort((x, y) => x.a - y.a)) {
        visuais.push(...preencher(cursor, j.a, i, estado));
        visuais.push({ tipo: "dividido", ini: j.a, dur: j.b - j.a, bloco: i, ordem: estado.trailers++, cartao: j.cartao });
        estado.segTrailer += 0.6 * (j.b - j.a);
        estado.proximo = "imagem";
        cursor = j.b;
      }
      visuais.push(...preencher(cursor, dur, i, estado));
      parte = { tipo: "bloco", ini, dur, bloco: i, vozes, visuais, cartoes, respiro };
    } else if (p.tipo === "previa") {
      const k = p.previa!;
      const vozIni = 0.2;
      const dur = Math.max(LONGO.previaMinS, vozIni + d.previas[k] + 0.3);
      const visuais: VisualPlano[] = [];
      for (let t = 0, n = 0; t < dur - 0.001; n++) {
        const len = dur - t < LONGO.flashS * 1.5 ? dur - t : LONGO.flashS;
        visuais.push({ tipo: "trailer", ini: t, dur: len, bloco: ultimo, ordem: 100 + n });
        t += len;
      }
      parte = { tipo: "previa", ini, dur, previa: k, vozes: [{ id: `previa${k}`, texto: r.previas[k].fala, ini: vozIni, dur: d.previas[k] }], visuais, cartoes: [] };
    } else if (p.tipo === "fechamento") {
      const dur = 0.3 + d.fechamento + 1;
      parte = { tipo: "fechamento", ini, dur, vozes: [{ id: "fechamento", texto: `${r.pergunta} ${r.fechamento}`, ini: 0.3, dur: d.fechamento }], visuais: [{ tipo: "mosaico", ini: 0, dur, bloco: 0, ordem: 0 }], cartoes: [] };
    } else {
      parte = { tipo: "telaFinal", ini, dur: LONGO.telaFinalS, vozes: [], visuais: [{ tipo: "fundo", ini: 0, dur: LONGO.telaFinalS, bloco: 0, ordem: 0 }], cartoes: [] };
    }
    // Arredonda a duração ao quadro (as partes são juntadas sem recodificar).
    parte.dur = Math.round(parte.dur * FPS_H) / FPS_H;
    partes.push(parte);
    ini += parte.dur;
  }
  return { partes, total: Math.round(ini * 1000) / 1000 };
}

/** Segundos de trailer na tela (o dividido conta 60%) e a fração do vídeo. */
export function tempoDeTrailer(p: PlanoLongo): { segundos: number; fracao: number } {
  let seg = 0;
  for (const x of p.partes) for (const v of x.visuais) seg += v.tipo === "trailer" ? v.dur : v.tipo === "dividido" ? 0.6 * v.dur : 0;
  return { segundos: seg, fracao: p.total ? seg / p.total : 0 };
}

/** Capítulos do YouTube: 1º em 0:00, cada um com 10 s ou mais (os curtos se juntam ao anterior), no mínimo 3. */
export function capitulos(r: RoteiroLongo, p: PlanoLongo): { t: number; rotulo: string }[] {
  const brutos: { t: number; rotulo: string }[] = [];
  for (const parte of p.partes) {
    if (parte.tipo === "gancho") brutos.push({ t: 0, rotulo: "Abertura" });
    else if (parte.tipo === "bloco") {
      const b = r.blocos[parte.bloco!];
      brutos.push({ t: parte.ini, rotulo: `${mostraRanking(r) ? `#${b.posicao} ` : ""}${b.titulo_curto}` });
    } else if (parte.tipo === "fechamento") brutos.push({ t: parte.ini, rotulo: "Fechamento" });
  }
  const out: { t: number; rotulo: string }[] = [];
  brutos.forEach((c, i) => {
    const fim = brutos[i + 1]?.t ?? p.total;
    if (out.length && fim - c.t < 10) return; // curto demais: fica dentro do anterior
    out.push(c);
  });
  // O último também precisa de 10 s: se não tiver, sai.
  while (out.length > 1 && p.total - out[out.length - 1].t < 10) out.pop();
  return out;
}

/** "m:ss" para a descrição do YouTube. */
export const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** Segmentos do trilho dos capítulos (x e largura em px, proporcional à duração), com fendas de 6 px entre eles. */
export function segmentosTrilho(caps: { t: number }[], total: number, largura = H.largura): { x: number; w: number }[] {
  return caps.map((c, i) => {
    const fim = caps[i + 1]?.t ?? total;
    const x = Math.round((c.t / total) * largura);
    const x2 = Math.round((fim / total) * largura);
    return { x: i ? x + 3 : x, w: Math.max(1, x2 - x - (i ? 3 : 0) - (i < caps.length - 1 ? 3 : 0)) };
  });
}

// ─── Comandos do ffmpeg ────────────────────────────────────────────────────────────────────────────────────────────

export const s3 = (n: number) => n.toFixed(3);
export const quadros = (dur: number) => Math.max(1, Math.round(dur * FPS_H));
/** Parâmetros de codificação iguais em todos os pedaços (para juntar sem recodificar). */
/** Threads do x264: 1 na VPS (1 vCPU; ver `definirThreads`), 0 = automático (todos os núcleos) no teste local. */
let threadsH = 1;
export const definirThreads = (n: number) => {
  threadsH = Math.max(0, Math.round(n));
};
const threads = () => (threadsH ? ["-threads", String(threadsH)] : []);
/**
 * Codificação final das partes: igual em todas (juntadas sem recodificar). Rápido = "superfast" CRF 19 (~2× o "veryfast";
 * o arquivo sai maior, mas o YouTube recomprime tudo); qualidade = "medium".
 */
const codificacao = (leve: boolean, crf = 20) => [
  "-c:v", "libx264", "-preset", leve ? "superfast" : "medium", ...threads(), "-crf", String(leve ? 19 : crf), "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", String(FPS_H), "-g", "60", "-keyint_min", "60", "-sc_threshold", "0",
];
/**
 * Trechos intermediários (cortes, screenshots, dividido): só são lidos de novo na passada da parte e apagados. "ultrafast"
 * com qualidade alta comprime ~3× mais rápido (arquivo maior, mas temporário). Medido em 2026-12-01: era metade do tempo.
 */
const intermediario = () => ["-c:v", "libx264", "-preset", "ultrafast", ...threads(), "-crf", "14", "-pix_fmt", "yuv420p", "-r", String(FPS_H)];

/** Analisa 12 s do meio do trailer para achar tarjas pretas embutidas (letterbox). A resposta sai no stderr. */
export const comandoTarjas = (arquivo: string, ss: number): string[] => ["-hide_banner", "-nostats", "-ss", s3(ss), "-t", "12", "-i", arquivo, "-an", "-vf", "fps=4,cropdetect=limit=24:round=2:reset=0", "-f", "null", "-"];

/**
 * Lê o recorte sugerido ("w:h:x:y") e a resolução do trailer no stderr. Só devolve recorte se as tarjas forem de verdade
 * (tiram 4% ou mais da altura ou da largura); senão null.
 */
export function lerTarjas(stderr: string): string | null {
  const res = /Stream #.*Video:.* (\d{3,5})x(\d{3,5})/.exec(stderr);
  const crops = [...stderr.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)];
  if (!res || !crops.length) return null;
  const [W, Hh] = [Number(res[1]), Number(res[2])];
  const c = crops[crops.length - 1];
  const [w, h, x, y] = [Number(c[1]), Number(c[2]), Number(c[3]), Number(c[4])];
  if (w < W * 0.5 || h < Hh * 0.5) return null; // tela quase toda escura: não confia
  return h <= Hh * 0.96 || w <= W * 0.96 ? `${w}:${h}:${x}:${y}` : null;
}

/** Corte de trailer em 1920×1080 (cobrindo), sem áudio. `previa` = dessaturado (o tom verde entra na passada da parte). */
export function comandoCorteH(o: { arquivo: string; ss: number; dur: number; saida: string; leve: boolean; largura?: number; tarjas?: string | null; soco?: boolean }): string[] {
  const w = o.largura ?? H.largura;
  return [
    "-y", "-hide_banner", "-loglevel", "error", "-ss", s3(o.ss), "-i", o.arquivo, "-an",
    ...(o.soco === false || quadros(o.dur) <= 12
      ? ["-vf", `fps=${FPS_H},${o.tarjas ? `crop=${o.tarjas},` : ""}scale=${w}:${H.altura}:force_original_aspect_ratio=increase,crop=${w}:${H.altura},setsar=1,format=yuv420p`]
      : [
          // O soco (zoompan) só nos 9 primeiros quadros; o resto passa direto.
          "-filter_complex",
          `[0:v]fps=${FPS_H},${o.tarjas ? `crop=${o.tarjas},` : ""}scale=${w}:${H.altura}:force_original_aspect_ratio=increase,crop=${w}:${H.altura},setsar=1,split[s1][s2];` +
            `[s1]trim=end_frame=9,${socoDeZoom(w, H.altura)},setsar=1[a];[s2]trim=start_frame=9,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0,format=yuv420p[v]`,
          "-map", "[v]",
        ]),
    "-frames:v", String(quadros(o.dur)), ...intermediario(), o.saida,
  ];
}

/** Zoom que "soca" para dentro no começo do trecho e assenta em 0,3 s (sem mudar o tamanho de saída). */
export const socoDeZoom = (w: number, h: number) => `zoompan=z='1+0.10*pow(max(0,1-in/9),2)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${w}x${h}:fps=${FPS_H}`;

/** Screenshot com movimento (Ken Burns): 0 = zoom 1,00→1,08 centrado; 1 = deslize da esquerda para a direita; 2 = o contrário. */
export function comandoImagemH(o: { arquivo: string; dur: number; movimento: number; saida: string; leve: boolean }): string[] {
  const q = quadros(o.dur);
  const mov = o.movimento % 3;
  const z = mov === 0 ? `1+0.14*on/${q}` : "1.12";
  const x = mov === 0 ? "iw/2-(iw/zoom/2)" : mov === 1 ? `(iw-iw/zoom)*on/${q}` : `(iw-iw/zoom)*(1-on/${q})`;
  return [
    "-y", "-hide_banner", "-loglevel", "error", "-loop", "1", "-framerate", String(FPS_H), "-i", o.arquivo,
    "-vf", `zoompan=z='${z}':x='${x}':y='ih/2-(ih/zoom/2)':d=${q}:s=${H.largura}x${H.altura}:fps=${FPS_H},setsar=1,format=yuv420p`,
    "-frames:v", String(q), ...intermediario(), o.saida,
  ];
}

/** Dividido: trailer em 1200×1080 à esquerda + PNG do painel (com o cartão) à direita, que entra com fade. */
export function comandoDivididoH(o: { arquivo: string; ss: number; dur: number; painel: string; saida: string; leve: boolean; tarjas?: string | null }): string[] {
  const w = H.dividido.trailerLargura;
  return [
    "-y", "-hide_banner", "-loglevel", "error", "-ss", s3(o.ss), "-i", o.arquivo, "-i", o.painel,
    "-filter_complex",
    `[0:v]fps=${FPS_H},${o.tarjas ? `crop=${o.tarjas},` : ""}scale=${w}:${H.altura}:force_original_aspect_ratio=increase,crop=${w}:${H.altura},setsar=1,pad=${H.largura}:${H.altura}:0:0:color=0x060807[t];` +
      `[1:v]loop=loop=${quadros(o.dur) + 15}:size=1:start=0,setpts=N/${FPS_H}/TB,format=rgba,fade=t=in:st=0:d=0.3:alpha=1[p];[t][p]overlay=x='240*pow(1-min(t/0.35,1),3)':y=0:shortest=1,format=yuv420p[v]`,
    "-map", "[v]", "-an", "-frames:v", String(quadros(o.dur)), ...intermediario(), o.saida,
  ];
}

/** Fundo parado (PNG/JPG) virando vídeo, com zoom quase imperceptível opcional. */
export function comandoFundoH(o: { arquivo: string; dur: number; saida: string; leve: boolean; zoom?: boolean }): string[] {
  const q = quadros(o.dur);
  const vf = o.zoom ? `zoompan=z='1+0.04*on/${q}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${q}:s=${H.largura}x${H.altura}:fps=${FPS_H}` : `fps=${FPS_H},scale=${H.largura}:${H.altura}`;
  return ["-y", "-hide_banner", "-loglevel", "error", "-loop", "1", "-framerate", String(FPS_H), "-i", o.arquivo, "-vf", `${vf},setsar=1,format=yuv420p`, "-frames:v", String(q), ...intermediario(), o.saida];
}

export interface CamadaPng {
  arquivo: string;
  x?: number | string;
  y?: number | string;
  /** Janela em que aparece (relativa à parte). Sem ela, a parte inteira. */
  ini?: number;
  fim?: number;
  /** Fades (s) nas pontas da janela. */
  fadeIn?: number;
  fadeOut?: number;
}

/**
 * Passada da parte: junta os visuais já cortados (concat), aplica o tratamento da prévia, as camadas PNG (na ordem), o trilho dos
 * capítulos (com o tempo global) e a legenda. Saída sem áudio, com a mesma codificação de todas as partes.
 */
export function comandoParte(o: {
  clips: string[];
  dur: number;
  camadas: CamadaPng[];
  previa?: boolean;
  /** Faixa verde da vinheta, crescendo da esquerda em 0,5 s. */
  faixaVinheta?: boolean;
  trilho?: { fundo: string; fendas: string; iniGlobal: number; total: number };
  ass?: string;
  /** Instantes (relativos à parte) de tremida (0,3 s) e de soco de zoom (0,35 s). */
  camera?: { tremidas: number[]; socos: number[] };
  /** Instantes das trocas de visual: flash branco de 2 quadros. */
  flashes?: number[];
  saida: string;
  leve: boolean;
}): string[] {
  const args = ["-y", "-hide_banner", "-loglevel", "error"];
  for (const c of o.clips) args.push("-i", c);
  const nClips = o.clips.length;
  const pngs: string[] = [];
  // Cada PNG é lido UMA vez (o "-loop 1" do image2 decodificava o arquivo a cada quadro): sem animação, o overlay repete o
  // último quadro sozinho; com fade, o filtro loop guarda o quadro na memória.
  const laco = `loop=loop=${quadros(o.dur) + 15}:size=1:start=0,setpts=N/${FPS_H}/TB`;
  const addPng = (arquivo: string) => {
    args.push("-i", arquivo);
    pngs.push(arquivo);
    return nClips + pngs.length - 1;
  };
  const f: string[] = [];
  f.push(`${o.clips.map((_, i) => `[${i}:v]`).join("")}concat=n=${nClips}:v=1:a=0,setsar=1[base]`);
  let atual = "base";
  const tr = (o.camera?.tremidas ?? []).filter((t) => t >= 0 && t < o.dur);
  if (tr.length) {
    // Tremida: imagem 3% maior (margem) e recorte que balança dentro das janelas de 0,3 s. O crop avalia x/y por quadro e é
    // barato (o zoompan por quadro custava ~12× a duração). Os socos de zoom ficam no começo dos trechos de trailer.
    const jan = tr.map((t) => `between(t,${s3(t)},${s3(t + 0.3)})`).join("+");
    const [w2, h2] = [Math.round(H.largura * 1.03 / 2) * 2, Math.round(H.altura * 1.03 / 2) * 2];
    f.push(`[${atual}]scale=${w2}:${h2},crop=${H.largura}:${H.altura}:x='(in_w-out_w)/2+(${jan})*14*sin(t*95)':y='(in_h-out_h)/2+(${jan})*9*cos(t*83)'[cam]`);
    atual = "cam";
  }
  const fl = (o.flashes ?? []).filter((t) => t > 0.05 && t < o.dur - 0.05);
  if (fl.length) {
    f.push(`color=c=white@0.55:s=${H.largura}x${H.altura}:r=${FPS_H}:d=${s3(o.dur + 0.5)},format=rgba[flash]`, `[${atual}][flash]overlay=0:0:enable='${fl.map((t) => `between(t,${s3(t)},${s3(t + 0.066)})`).join("+")}'[fl]`);
    atual = "fl";
  }
  if (o.previa) {
    f.push(`[${atual}]eq=saturation=0.25[dess]`, `color=c=0xc8ff2e@0.18:s=${H.largura}x${H.altura}:r=${FPS_H}:d=${s3(o.dur + 0.5)},format=rgba[tom]`, `[dess][tom]overlay=0:0[prev]`);
    atual = "prev";
  }
  if (o.faixaVinheta) {
    f.push(`color=c=0xc8ff2e:s=${H.largura}x12:r=${FPS_H}:d=${s3(o.dur + 0.5)}[faixa]`, `[${atual}][faixa]overlay=x='-w+w*min(t/0.5,1)':y=${H.vinheta.faixaY}[vf]`);
    atual = "vf";
  }
  o.camadas.forEach((c, k) => {
    const idx = addPng(c.arquivo);
    const ini = c.ini ?? 0;
    const fim = c.fim ?? o.dur + 1;
    const fades = [c.fadeIn ? `fade=t=in:st=${s3(ini)}:d=${s3(c.fadeIn)}:alpha=1` : "", c.fadeOut ? `fade=t=out:st=${s3(Math.max(ini, fim - c.fadeOut))}:d=${s3(c.fadeOut)}:alpha=1` : ""].filter(Boolean);
    f.push(`[${idx}:v]${fades.length ? `${laco},` : ""}format=rgba${fades.length ? `,${fades.join(",")}` : ""}[p${k}]`);
    const enable = c.ini !== undefined || c.fim !== undefined ? `:enable='between(t,${s3(ini)},${s3(fim)})'` : "";
    f.push(`[${atual}][p${k}]overlay=x='${c.x ?? 0}':y='${c.y ?? 0}':eval=frame${enable}[c${k}]`);
    atual = `c${k}`;
  });
  if (o.trilho) {
    const iF = addPng(o.trilho.fundo);
    const iS = addPng(o.trilho.fendas);
    f.push(
      `[${atual}][${iF}:v]overlay=0:${H.trilho.y}[tr0]`,
      `color=c=0xc8ff2e:s=${H.largura}x${H.trilho.altura}:r=${FPS_H}:d=${s3(o.dur + 0.5)}[trb]`,
      `[tr0][trb]overlay=x='-w+w*(t+${s3(o.trilho.iniGlobal)})/${s3(o.trilho.total)}':y=${H.trilho.y}:eval=frame[tr1]`,
      `[tr1][${iS}:v]overlay=0:${H.trilho.y}[tr2]`,
    );
    atual = "tr2";
  }
  f.push(`[${atual}]${o.ass ? `subtitles=${o.ass}:fontsdir=fonts,` : ""}format=yuv420p[vout]`);
  args.push("-filter_complex", f.join(";"), "-map", "[vout]", "-an", "-frames:v", String(quadros(o.dur)), ...codificacao(o.leve), o.saida);
  return args;
}

/** Junta as partes (mesma codificação) sem recodificar. */
export const comandoJuntarH = (lista: string, saida: string): string[] => ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lista, "-c", "copy", saida];

/** Coloca cada parte de voz (wav/mp3) no seu instante global e junta num arquivo só (mono 44,1 kHz). */
export function comandoVozGlobal(o: { partes: { arquivo: string; ini: number }[]; total: number; saida: string }): string[] {
  const args = ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-t", s3(o.total), "-i", "anullsrc=r=44100:cl=mono"];
  const f: string[] = [];
  o.partes.forEach((p, i) => {
    args.push("-i", p.arquivo);
    const ms = Math.max(0, Math.round(p.ini * 1000));
    f.push(`[${i + 1}:a]aresample=44100,aformat=channel_layouts=mono,adelay=${ms}|${ms},apad=whole_dur=${s3(o.total)}[v${i}]`);
  });
  // O amix divide pelo número de entradas ATIVAS: por isso todas duram o vídeo inteiro (apad) e a compensação fica constante.
  const n = o.partes.length + 1;
  f.push(`[0:a]${o.partes.map((_, i) => `[v${i}]`).join("")}amix=inputs=${n}:duration=first:dropout_transition=0,volume=${n}[out]`);
  args.push("-filter_complex", f.join(";"), "-map", "[out]", "-ar", "44100", "-ac", "1", o.saida);
  return args;
}

/** Trechos do áudio original dos trailers ("respiro"), cada um no seu instante global, com fade nas pontas. */
export function comandoRespiros(o: { trechos: { arquivo: string; ss: number; dur: number; ini: number }[]; total: number; saida: string }): string[] {
  const args = ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-t", s3(o.total), "-i", "anullsrc=r=44100:cl=mono"];
  const f: string[] = [];
  o.trechos.forEach((t, i) => {
    args.push("-ss", s3(t.ss), "-t", s3(t.dur), "-i", t.arquivo);
    const ms = Math.max(0, Math.round(t.ini * 1000));
    f.push(`[${i + 1}:a]aresample=44100,aformat=channel_layouts=mono,afade=t=in:d=0.15,afade=t=out:st=${s3(Math.max(0, t.dur - 0.15))}:d=0.15,adelay=${ms}|${ms},apad=whole_dur=${s3(o.total)}[r${i}]`);
  });
  const n = o.trechos.length + 1;
  f.push(`[0:a]${o.trechos.map((_, i) => `[r${i}]`).join("")}amix=inputs=${n}:duration=first:dropout_transition=0,volume=${n}[out]`);
  args.push("-filter_complex", f.join(";"), "-map", "[out]", "-ar", "44100", "-ac", "1", o.saida);
  return args;
}

/** Trilha de uma parte (sem fades: as partes se emendam). */
export function comandoTrilhaParte(estilo: Estilo, dur: number, saida: string): string[] {
  return ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-t", s3(dur), "-i", `aevalsrc=exprs='${expressaoMusica(estilo)}':s=44100:c=mono`, "-af", "highpass=f=35,lowpass=f=9000,volume=0.8", "-ar", "44100", "-ac", "1", saida];
}

/**
 * Música de uma faixa real (arquivo do dono) para o vídeo inteiro: repete se for mais curta que o vídeo, entra com fade de 2 s
 * e sai com fade de 3 s no fim. O nível final é acertado na mistura (comandoAudioLongo).
 */
export function comandoMusicaFaixa(faixa: string, total: number, saida: string): string[] {
  return [
    "-y", "-hide_banner", "-loglevel", "error", "-stream_loop", "-1", "-i", faixa, "-t", s3(total),
    "-af", `aresample=44100,afade=t=in:st=0:d=2,afade=t=out:st=${s3(Math.max(0, total - 3))}:d=3`,
    "-ar", "44100", "-ac", "1", saida,
  ];
}

/** Emenda áudios na ordem (concat de wav). */
export function comandoConcatAudio(arquivos: string[], saida: string, fadeOutFinal?: { st: number; d: number }): string[] {
  const args = ["-y", "-hide_banner", "-loglevel", "error"];
  for (const a of arquivos) args.push("-i", a);
  const fade = fadeOutFinal ? `,afade=t=out:st=${s3(fadeOutFinal.st)}:d=${s3(fadeOutFinal.d)}` : "";
  args.push("-filter_complex", `${arquivos.map((_, i) => `[${i}:a]`).join("")}concat=n=${arquivos.length}:v=0:a=1${fade}[out]`, "-map", "[out]", "-ar", "44100", "-ac", "1", saida);
  return args;
}

/**
 * Mistura final do vídeo longo. Níveis (LUFS integrados): voz −16; música de fundo −24 ("média"; −30 baixa, −20,5 alta) que
 * abaixa só uns 5 dB quando alguém fala e volta devagar; efeitos −6 dB; limitador no fim. O abaixamento é suave de propósito:
 * com o padrão do ffmpeg (ganho de compensação 2× e limiar baixo) a música sumia sob a voz e estourava nas pausas.
 */
export function comandoAudioLongo(o: { voz: string; respiro?: string; musica: string; efeitos?: string; volumeMusica: number; razao: number; total: number; saida: string }): string[] {
  const args = ["-y", "-hide_banner", "-loglevel", "error", "-i", o.voz, "-i", o.musica];
  if (o.respiro) args.push("-i", o.respiro);
  if (o.efeitos) args.push("-i", o.efeitos);
  const iR = o.respiro ? 2 : -1;
  const iE = o.efeitos ? (o.respiro ? 3 : 2) : -1;
  // Nível da música pelo botão (0,3 = baixa, 0,6 = média, 0,9 = alta): −24 LUFS na média (baixa −30, alta −20,5).
  const lufsMusica = Math.round((-24 + 20 * Math.log10(Math.max(0.05, o.volumeMusica) / 0.6)) * 10) / 10;
  const f: string[] = [`[0:a]loudnorm=I=-16:TP=-2:LRA=11,apad=whole_dur=${s3(o.total)}[vz]`];
  if (iR >= 0) f.push(`[${iR}:a]volume=0.4,apad=whole_dur=${s3(o.total)}[rs]`, "[vz][rs]amix=inputs=2:duration=first:dropout_transition=0,volume=2[fala]");
  else f.push("[vz]anull[fala]");
  f.push(
    "[fala]asplit=2[f1][f2]",
    `[1:a]loudnorm=I=${lufsMusica}:TP=-4:LRA=7,apad=whole_dur=${s3(o.total)}[mus]`,
    // Sem ganho extra (makeup=1) e abaixamento leve: a música continua audível sob a voz.
    "[mus][f2]sidechaincompress=threshold=0.1:ratio=2:attack=30:release=800:makeup=1[duck]",
  );
  if (iE >= 0) f.push(`[${iE}:a]volume=0.5,apad=whole_dur=${s3(o.total)}[efx]`, "[f1][duck][efx]amix=inputs=3:duration=first:dropout_transition=0,volume=3,alimiter=limit=0.89:level=false[out]");
  else f.push("[f1][duck]amix=inputs=2:duration=first:dropout_transition=0,volume=2,alimiter=limit=0.89:level=false[out]");
  args.push("-filter_complex", f.join(";"), "-map", "[out]", "-t", s3(o.total), "-ar", "44100", "-ac", "2", o.saida);
  return args;
}

/** Vídeo pronto + áudio final → MP4 (imagem copiada). */
export const comandoMux = (video: string, audio: string, saida: string): string[] => ["-y", "-hide_banner", "-loglevel", "error", "-i", video, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", saida];
