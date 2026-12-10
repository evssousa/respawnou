// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Gera os PNGs do vídeo horizontal (satori e sharp). Só no servidor / no teste local.
import { createElement } from "react";
import sharp from "sharp";
import { bufferDataUri, gradeDataUri, logoDataUri } from "~/social/render/imagem.server";
import { renderizarPng } from "~/social/render/render.server";
import type { FatosVideo, TipoCartao } from "../cartoes";
import type { FatosLongo, TipoCartaoLongo } from "../longo/roteiro-longo";
import { gerarCartao } from "./cartao.server";
import { ALTURA_CITACAO, ALTURA_STATUS, CartaoCitacao, CartaoNumero, CartaoStatus, FaixaNome, FundoGrade, Hud, MiniaturaA, MiniaturaB, PainelDividido, PalavraGigante, PreviaTexto, SelosLancamento, Sting, TelaFinal, VinhetaTexto } from "./quadros-h";

const TAM = { largura: 1920, altura: 1080 };
const grade = () => gradeDataUri(1920, 1080);

export const pngFundoGrade = async () => renderizarPng(createElement(FundoGrade, { grade: await grade() }), TAM);
export const pngVinhetaTexto = (titulo: string, linha: string) => renderizarPng(createElement(VinhetaTexto, { titulo, linha }), TAM);
export const pngCartaoNumero = (posicao: number, titulo: string, status?: "confirmado" | "rumor" | null) => renderizarPng(createElement(CartaoNumero, { posicao, titulo, status }), TAM);
export const pngHud = async (posicao: number, total: number, mostrarContador = true) => renderizarPng(createElement(Hud, { posicao, total, mostrarContador, icone: await logoDataUri(96).catch(() => undefined) }), TAM);
export const pngPalavraGigante = (texto: string) => renderizarPng(createElement(PalavraGigante, { texto }), TAM);
export const pngPreviaTexto = (rotulo: string, titulo: string) => renderizarPng(createElement(PreviaTexto, { rotulo, titulo }), TAM);
export const pngTelaFinal = async (pergunta: string, dominio: string, o: { transparente?: boolean } = {}) => renderizarPng(createElement(TelaFinal, { grade: await grade(), pergunta, dominio, transparente: o.transparente }), TAM);

// Estilo TV (docs/video-formato-tv.md).
export const pngSting = async () => renderizarPng(createElement(Sting, { grade: await grade() }), TAM);
export const pngFaixaNome = async (nome: string, credito?: string) => renderizarPng(createElement(FaixaNome, { nome, credito, icone: await logoDataUri(96).catch(() => undefined) }), TAM);
/** Selos de data e plataformas; null quando não há dado nenhum. */
export const pngSelos = async (data: string | null | undefined, plataformas: string[]) => (data || plataformas.length ? renderizarPng(createElement(SelosLancamento, { data, plataformas }), TAM) : null);

/** Vinheta escura: centro transparente, cantos e faixa de baixo escurecidos (dá leitura à legenda). */
export async function pngVinhetaEscura(): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
    <defs>
      <radialGradient id="r" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="#060807" stop-opacity="0"/><stop offset="100%" stop-color="#060807" stop-opacity="0.45"/></radialGradient>
      <linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#060807" stop-opacity="0"/><stop offset="100%" stop-color="#060807" stop-opacity="0.55"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#r)"/><rect y="820" width="1920" height="260" fill="url(#b)"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** Trilho dos capítulos: fundo translúcido (1920×8) e as fendas na cor do fundo entre os segmentos. */
export async function pngsTrilho(segs: { x: number; w: number }[]): Promise<{ fundo: Buffer; fendas: Buffer }> {
  const ret = (x: number, w: number, cor: string, op = 1) => `<rect x="${x}" y="0" width="${w}" height="8" fill="${cor}" fill-opacity="${op}"/>`;
  const fundo = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="8">${segs.map((s) => ret(s.x, s.w, "#eef3ea", 0.18)).join("")}</svg>`;
  const fendas = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="8">${segs
    .slice(1)
    .map((s) => ret(s.x - 6, 6, "#060807"))
    .join("")}</svg>`;
  return { fundo: await sharp(Buffer.from(fundo)).png().toBuffer(), fendas: await sharp(Buffer.from(fendas)).png().toBuffer() };
}

/** Mosaico 2×2 dos screenshots (divisórias de 6 px), 2880×1620 para o zoom lento. */
export async function jpgMosaico(imagens: Buffer[]): Promise<Buffer> {
  const w = 1437;
  const h = 807;
  const blocos = await Promise.all(imagens.slice(0, 4).map((b) => sharp(b).resize(w, h, { fit: "cover" }).jpeg().toBuffer()));
  const pos = [
    [0, 0],
    [w + 6, 0],
    [0, h + 6],
    [w + 6, h + 6],
  ];
  return sharp({ create: { width: 2880, height: 1620, channels: 3, background: "#060807" } })
    .composite(blocos.map((b, i) => ({ input: b, left: pos[i][0], top: pos[i][1] })))
    .jpeg({ quality: 88 })
    .toBuffer();
}

/** Screenshot preparado para o Ken Burns: 2304×1296 (1,2× o vídeo, basta para o zoom de 1,14), recorte cobrindo. */
export const jpgKenBurns = (b: Buffer) => sharp(b).resize(2304, 1296, { fit: "cover", position: sharp.strategy.attention }).jpeg({ quality: 90 }).toBuffer();

/** Cartão do horizontal (os do vertical + status e citação), já na escala pedida. */
export async function pngCartaoH(tipo: TipoCartaoLongo, f: FatosLongo, escala: number): Promise<{ png: Buffer; largura: number; altura: number } | null> {
  let base: { png: Buffer; largura: number; altura: number } | null = null;
  if (tipo === "status") {
    if (!f.status) return null;
    base = { png: await renderizarPng(createElement(CartaoStatus, f.status), { largura: 932, altura: ALTURA_STATUS + 80 }), largura: 932, altura: ALTURA_STATUS + 80 };
  } else if (tipo === "citacao") {
    if (!f.citacao) return null;
    base = { png: await renderizarPng(createElement(CartaoCitacao, f.citacao), { largura: 932, altura: ALTURA_CITACAO + 80 }), largura: 932, altura: ALTURA_CITACAO + 80 };
  } else base = await gerarCartao(tipo as TipoCartao, f as FatosVideo);
  if (!base) return null;
  const largura = Math.round(base.largura * escala);
  const altura = Math.round(base.altura * escala);
  return { png: await sharp(base.png).resize(largura, altura).png().toBuffer(), largura, altura };
}

/** Painel do dividido com o cartão (PNG 1920×1080, transparente à esquerda). */
export async function pngPainelDividido(cartao: { png: Buffer; largura: number; altura: number } | null): Promise<Buffer> {
  const uri = cartao ? `data:image/png;base64,${cartao.png.toString("base64")}` : null;
  return renderizarPng(createElement(PainelDividido, { cartao: uri, largura: cartao?.largura ?? 0, altura: cartao?.altura ?? 0 }), TAM);
}

/** Miniaturas A e B (JPEG 1280×720). */
export async function miniaturas(o: { arte: Buffer; a: string[]; destaqueA: number; b: string[]; chip: string; numero?: string; escalaA?: number; escalaB?: number }): Promise<{ a: Buffer; b: Buffer }> {
  // Recorte 16:9 pela parte mais chamativa (detalhe e cor), não pelo centro.
  const recorte = await sharp(o.arte).resize(1280, 720, { fit: "cover", position: sharp.strategy.attention }).jpeg({ quality: 92 }).toBuffer().catch(() => o.arte);
  const arte = await bufferDataUri(recorte, 1280, 720);
  const icone = await logoDataUri(128).catch(() => undefined);
  const [pa, pb] = await Promise.all([
    renderizarPng(createElement(MiniaturaA, { arte, palavras: o.a, destaque: o.destaqueA, chip: o.chip, icone, escala: o.escalaA }), { largura: 1280, altura: 720 }),
    renderizarPng(createElement(MiniaturaB, { arte, palavras: o.b, chip: o.chip, numero: o.numero, icone, escala: o.escalaB }), { largura: 1280, altura: 720 }),
  ]);
  return { a: await sharp(pa).jpeg({ quality: 90 }).toBuffer(), b: await sharp(pb).jpeg({ quality: 90 }).toBuffer() };
}
