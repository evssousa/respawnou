// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Gera os quadros do estilo TV (sting, faixa do nome, selos, tela final transparente) com casos extremos e compõe cada um sobre um
// quadro de trailer (scripts/video/fixtures/steam/*/img0.jpg) para conferir posição e leitura (docs/video-formato-tv.md, TV4).
// Rodar da raiz: npx tsx --tsconfig tsconfig.json scripts/video/testes/quadros-tv-render.ts [pasta-de-saida]
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { pngFaixaNome, pngSelos, pngSting, pngTelaFinal } from "~/video/render/quadros-h.server";

const saida = resolve(process.argv[2] ?? "scripts/video/saida/quadros-tv");
await mkdir(saida, { recursive: true });
const fundoArq = ["scripts/video/fixtures/steam/1174180/img0.jpg", "scripts/video/fixtures/img0.jpg"].find((x) => existsSync(x));
const fundo = fundoArq ? await sharp(fundoArq).resize(1920, 1080, { fit: "cover" }).png().toBuffer() : await sharp({ create: { width: 1920, height: 1080, channels: 3, background: "#2a6f97" } }).png().toBuffer();

const casos: [string, Buffer | null][] = [
  ["sting", await pngSting()],
  ["faixa-curta", await pngFaixaNome("Hades II", "Trailer: Supergiant Games")],
  ["faixa-longa", await pngFaixaNome("World of Warcraft: Forever Edition Definitiva", "Vídeo: Canal Oficial de Divulgação")],
  ["selos-1", await pngSelos("12 DEZ", ["PC"])],
  ["selos-5", await pngSelos("5 NOV 2027", ["PC", "PS5", "XBOX", "SWITCH", "MOBILE", "EXTRA"])],
  ["selos-sem-data", await pngSelos(null, ["PC", "PS5"])],
  ["tela-final", await pngTelaFinal("Qual dessas notícias você mais comemorou?", "respawnou.com.br", { transparente: true })],
];
console.log("selos sem dado:", (await pngSelos(null, [])) === null ? "null (ok)" : "ERRO");
for (const [nome, png] of casos) {
  if (!png) continue;
  await writeFile(join(saida, `${nome}.png`), png);
  const comp = await sharp(fundo).composite([{ input: png }]).png().toBuffer();
  await writeFile(join(saida, `${nome}-composto.png`), comp);
  // A 640 px de largura (celular).
  await writeFile(join(saida, `${nome}-640.png`), await sharp(comp).resize(640).png().toBuffer());
  // Nada de importante abaixo de y 1000 (controles do player): confere o alfa da faixa de baixo.
  const { data } = await sharp(png).extract({ left: 0, top: 1001, width: 1920, height: 79 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let opacos = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 8) opacos++;
  console.log(`${nome.padEnd(16)} ${opacos === 0 ? "ok" : `${opacos} px opacos abaixo de y 1000`}`);
}
console.log(`Quadros em ${saida}`);
