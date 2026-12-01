// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Protótipo do vídeo horizontal (docs/video-horizontal.md, VH0.9): gera o "Resumo da semana" de exemplo no computador, sem banco,
// sem painel e sem crédito. Rodar da raiz do projeto (PowerShell, com C: maiúsculo):
//   $env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/baixar-steam.ts 4767480 1174180 1030300
//   $env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/teste-horizontal.ts
// Opções: --exemplo <json> · --voz windows|falsa (padrão windows) · --sem-respiro · --saida <pasta> · --qualidade (preset medium, ~4× mais lento; padrão veryfast)
import { mkdir, readFile, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { gerarLongo } from "~/video/longo/gerador-longo.server";
import { validarRoteiroLongo, type RoteiroLongo } from "~/video/longo/roteiro-longo";

process.env.VIDEO_TESTE = "1";
const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const exemplo = resolve(arg("exemplo") ?? "scripts/video/fixtures/resumo-exemplo.json");
const saida = resolve(arg("saida") ?? "scripts/video/saida/resumo-teste");
const roteiro = JSON.parse(await readFile(exemplo, "utf8")) as RoteiroLongo;
const erros = validarRoteiroLongo(roteiro);
if (erros.length) console.warn(`Avisos do roteiro: ${erros.join("; ")}`);

await rm(saida, { recursive: true, force: true });
await mkdir(saida, { recursive: true });
const ini = Date.now();
const r = await gerarLongo(
  { roteiro, baseMateriais: dirname(exemplo), voz: arg("voz") === "falsa" ? "falsa" : "windows", respiro: !process.argv.includes("--sem-respiro"), leve: !process.argv.includes("--qualidade"), threads: Number(arg("threads") ?? 0) },
  saida,
  { log: (m) => console.log(`  · ${m}`) },
);
const total = (Date.now() - ini) / 1000;
console.log(`\nResumo de ${r.duracao.toFixed(1)} s gerado em ${total.toFixed(0)} s.`);
for (const [k, v] of Object.entries(r.tempos)) console.log(`  ${k.padEnd(34)} ${v.toFixed(1)} s`);
console.log(`\nCapítulos: ${r.capitulos.map((c) => `${Math.floor(c.t / 60)}:${String(Math.floor(c.t % 60)).padStart(2, "0")} ${c.rotulo}`).join(" | ")}`);
console.log(`Na ElevenLabs custaria cerca de ${r.caracteres.toLocaleString("pt-BR")} créditos.`);
console.log(`\nAssistir: ${r.mp4}\nMiniaturas: ${r.miniaturas.join(" e ")}\nTexto do YouTube: ${r.youtube}`);
