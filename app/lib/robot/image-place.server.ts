// Escolhe a imagem de cada seção da matéria (com rede). Três casos:
//   lista      as imagens têm `jogo`/`link` (compilações): vai para a seção do jogo, por comparação de texto
//   um jogo    só há arte oficial do próprio jogo (Steam, IGDB, Epic): qualquer seção serve, vale a ordem
//   notícia    imagens da página da fonte: o Gemini olha cada uma e diz a seção, ou nenhuma (anúncio, retrato, outro jogo)
import { steamGame } from "./enrich.server.ts";
import { generateJson } from "./gemini.server.ts";
import { citaJogo, imagensPorSecao, secoesDe, type Secao } from "./image-match.ts";
import { copiaPequena, probeImage, SHARP_MIN, type ProbedImage } from "./media.server.ts";
import type { MediaImage } from "./media.ts";
import type { DraftBlock } from "./quality.ts";

export type ImagemColocada = ProbedImage & { secao: number; descricao?: string };

interface Pedido {
  draft: DraftBlock[];
  titulo: string;
  keyword: string;
  cover: ProbedImage;
  /** Já baixadas e medidas. */
  candidatas: ProbedImage[];
  /** Todas as da pauta, ainda por baixar. */
  fontes: MediaImage[];
  fixes: string[];
}

/** Numa notícia, no máximo 3 no corpo; numa lista, uma por jogo. */
const MAX_NOTICIA = 3;
const OFICIAIS = new Set(["Steam", "Epic Games Store", "IGDB"]);
const serve = (p: ProbedImage | null): p is ProbedImage => Boolean(p && p.width >= 600 && p.height >= 300 && (p.sharpness ?? SHARP_MIN) >= SHARP_MIN);

export async function colocarImagens(o: Pedido): Promise<ImagemColocada[]> {
  const secoes = secoesDe(o.draft);
  if (o.fontes.some((i) => i.jogo || i.link)) return deLista(o, secoes);
  if (o.candidatas.length && [o.cover, ...o.candidatas].every((c) => OFICIAIS.has(c.source ?? ""))) return o.candidatas.slice(0, Math.min(MAX_NOTICIA, secoes.length)).map((p, secao) => ({ ...p, secao }));
  const colocadas = await deNoticia(o, secoes);
  return completaComSteam(o, secoes, colocadas);
}

async function deLista(o: Pedido, secoes: Secao[]): Promise<ImagemColocada[]> {
  const out: ImagemColocada[] = [];
  const usadas = new Set([o.cover.hash]);
  const prontas = new Map([o.cover, ...o.candidatas].map((p) => [p.url, p]));
  for (const [secao, opcoes] of imagensPorSecao(secoes, o.fontes).entries()) {
    for (const img of opcoes.slice(0, 4)) {
      const p = prontas.get(img.url) ?? (await probeImage(img));
      if (!serve(p) || usadas.has(p.hash)) continue;
      usadas.add(p.hash);
      out.push({ ...p, secao, descricao: img.jogo ? `Imagem do jogo ${img.jogo}` : undefined });
      break;
    }
  }
  return out;
}

const SCHEMA = {
  type: "OBJECT",
  properties: {
    imagens: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { numero: { type: "INTEGER" }, mostra: { type: "STRING" }, secao: { type: "INTEGER" }, descricao: { type: "STRING" } },
        required: ["numero", "mostra", "secao", "descricao"],
      },
    },
  },
  required: ["imagens"],
};

const SYSTEM = `Você é o editor de imagens de um portal de games. Recebe as imagens que vieram da página da fonte e as seções da matéria, e diz em qual seção cada imagem entra.
Regras:
- "mostra": o que a imagem é (jogo, aparelho, pessoa, logo, anúncio), usando o texto que aparece nela, a legenda da fonte e o que você reconhece. Se não tiver certeza de qual jogo é, diga isso.
- "secao": o número da seção cujo texto trata do que a imagem mostra. Numa matéria sobre vários jogos, a imagem de um jogo só pode ir para a seção que fala DAQUELE jogo.
- Numa matéria sobre um jogo só, uma imagem desse jogo pode ir para qualquer seção que fale dele; espalhe as imagens por seções diferentes.
- Use secao 0 (não usar) para: jogo que a matéria não cita, anúncio, oferta, guia de compras, retrato do autor do texto, arte com a marca de outro site, imagem que você não sabe do que é.
- "descricao": uma frase curta em português do Brasil descrevendo a imagem para quem não a vê, sem inventar nomes.`;

async function deNoticia(o: Pedido, secoes: Secao[]): Promise<ImagemColocada[]> {
  if (!o.candidatas.length || !secoes.length) return [];
  const copias = await Promise.all(o.candidatas.map(copiaPequena));
  const vistas = o.candidatas.flatMap((p, i) => (copias[i] ? [{ p, copia: copias[i]! }] : []));
  if (vistas.length) {
    try {
      const { data } = await generateJson<{ imagens?: { numero: number; mostra: string; secao: number; descricao: string }[] }>({
        system: SYSTEM,
        prompt: `Matéria: ${o.titulo}\nAssunto principal: ${o.keyword}\n\nLegendas da fonte (podem estar vazias):\n${vistas.map((v, i) => `IMAGEM ${i + 1}: ${v.p.alt ?? "(sem legenda)"}`).join("\n")}\n\nSeções:\n${secoes.map((s, i) => `SEÇÃO ${i + 1}: ${s.titulo}\n${s.texto.trim().slice(0, 900)}`).join("\n\n")}`,
        schema: SCHEMA,
        temperature: 0,
        // Modelo leve primeiro: tem cota própria e não gasta a das matérias.
        modelos: ["gemini-3.5-flash-lite", "gemini-3.5-flash"],
        imagens: vistas.map((v) => v.copia),
      });
      const out: ImagemColocada[] = [];
      for (const r of data.imagens ?? []) {
        const v = vistas[r.numero - 1];
        const secao = r.secao - 1;
        if (!v || !secoes[secao] || out.length >= MAX_NOTICIA || out.some((x) => x.secao === secao || x.hash === v.p.hash)) continue;
        out.push({ ...v.p, secao, descricao: r.descricao?.trim() || undefined });
      }
      const fora = vistas.length - out.length;
      if (fora) o.fixes.push(`${fora} imagem(ns) da fonte fora: sem seção correspondente ou acima do limite`);
      return out;
    } catch (err) {
      o.fixes.push(`imagens colocadas só pela legenda (Gemini: ${err instanceof Error ? err.message.slice(0, 120) : String(err)})`);
    }
  }
  // Sem o Gemini: só a imagem cuja legenda cita o assunto da matéria, numa seção que também fala dele.
  const out: ImagemColocada[] = [];
  for (const p of o.candidatas) {
    if (out.length >= MAX_NOTICIA || !p.alt || !citaJogo(p.alt, o.keyword)) continue;
    const secao = secoes.findIndex((s, i) => !out.some((x) => x.secao === i) && citaJogo(`${s.titulo} ${s.texto}`, o.keyword));
    if (secao >= 0) out.push({ ...p, secao });
  }
  return out;
}

/** Fontes com pouca imagem: capturas oficiais da Steam, só em seções que falam do jogo da matéria. */
async function completaComSteam(o: Pedido, secoes: Secao[], colocadas: ImagemColocada[]): Promise<ImagemColocada[]> {
  const livres = secoes.flatMap((s, i) => (!colocadas.some((c) => c.secao === i) && citaJogo(`${s.titulo} ${s.texto}`, o.keyword) ? [i] : []));
  let faltam = Math.min(MAX_NOTICIA - colocadas.length, livres.length);
  if (faltam <= 0) return colocadas;
  const steam = await steamGame(o.keyword);
  if (!steam) return colocadas;
  const out = [...colocadas];
  const usadas = new Set([o.cover.hash, ...colocadas.map((c) => c.hash)]);
  for (const url of steam.screenshots.slice(0, 6)) {
    if (faltam <= 0) break;
    const shot = await probeImage({ url, source: "Steam" });
    if (!serve(shot) || usadas.has(shot.hash)) continue;
    usadas.add(shot.hash);
    out.push({ ...shot, secao: livres.shift()!, descricao: `Captura do jogo ${steam.name}` });
    faltam--;
  }
  if (out.length > colocadas.length) o.fixes.push(`${out.length - colocadas.length} captura(s) da Steam (${steam.name})`);
  return out;
}
