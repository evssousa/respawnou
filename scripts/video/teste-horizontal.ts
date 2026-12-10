// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Protótipo do vídeo horizontal (docs/video-horizontal.md, VH0.9): gera o "Resumo da semana" de exemplo no computador, sem banco,
// sem painel e sem crédito. Rodar da raiz do projeto (PowerShell, com C: maiúsculo):
//   $env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/baixar-steam.ts 4767480 1174180 1030300
//   $env:VIDEO_TESTE=1; npx tsx --tsconfig tsconfig.json scripts/video/teste-horizontal.ts
// Roteiro pelo Gemini (VH5): --gemini [--materias <json>] [--so-roteiro] (precisa de GEMINI_API_KEY no terminal ou no .env).
// Retomar (VH7): --retomar não apaga a pasta e pula as partes já montadas.
// Estilo programa de TV (docs/video-formato-tv.md, TV6): --estilo tv [--trailer-db -22|-18|-14] (usa resumo-tv-exemplo.json)
// Opções: --exemplo <json> · --voz windows|falsa (padrão windows) · --sem-respiro · --saida <pasta> · --qualidade (preset medium, ~4× mais lento; padrão veryfast)
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { gerarLongo } from "~/video/longo/gerador-longo.server";
import { validarRoteiroLongo, type RoteiroLongo } from "~/video/longo/roteiro-longo";

process.env.VIDEO_TESTE = "1";
const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const estiloTV = arg("estilo") === "tv";
const exemplo = resolve(arg("exemplo") ?? (estiloTV ? "scripts/video/fixtures/resumo-tv-exemplo.json" : "scripts/video/fixtures/resumo-exemplo.json"));
const saida = resolve(arg("saida") ?? (process.argv.includes("--gemini") ? "scripts/video/saida/resumo-gemini" : "scripts/video/saida/resumo-teste"));
let roteiro: RoteiroLongo;
if (process.argv.includes("--gemini")) {
  // VH5: roteiro de verdade pelo Gemini, a partir das matérias públicas de materias-exemplo.json (ou --materias <json>).
  // A chave vem de GEMINI_API_KEY (no terminal ou num arquivo .env na raiz, que fica fora do git).
  if (existsSync(".env")) process.loadEnvFile(".env");
  if (!process.env.GEMINI_API_KEY) {
    console.error('Falta a chave do Gemini. No PowerShell: $env:GEMINI_API_KEY="..." (a mesma do Coolify) e rode de novo.');
    process.exit(1);
  }
  const { gerarRoteiroLongo, materiaLongaDaUrl } = await import("~/video/longo/roteiro-longo.server");
  const lista = JSON.parse(await readFile(resolve(arg("materias") ?? "scripts/video/fixtures/materias-exemplo.json"), "utf8")) as { url: string; appid?: number; jogo?: string }[];
  const materias = await Promise.all(lista.map((m) => materiaLongaDaUrl(m.url, m)));
  const ini = Date.now();
  const g = await gerarRoteiroLongo({ tipo: "resumo", edicao: 0, periodo: { ini: "2026-11-23", fim: "2026-11-29" }, materias }, { log: (m) => console.log(`  · ${m}`) });
  console.log(`Roteiro do Gemini (${g.modelo}${g.correcao ? ", com 1 correção" : ""}) em ${((Date.now() - ini) / 1000).toFixed(0)} s.`);
  roteiro = g.roteiro;
  // Materiais baixados pelo baixar-steam.ts (scripts/video/fixtures/steam/<appid>/), caminhos relativos à pasta das fixtures.
  for (const b of roteiro.blocos) {
    const pasta = `steam/${b.appid}`;
    if (!b.appid || !existsSync(resolve(dirname(exemplo), pasta, "trailer.mp4"))) continue;
    const info = JSON.parse(await readFile(resolve(dirname(exemplo), pasta, "info.json"), "utf8").catch(() => "{}")) as { publishers?: string[] };
    const imagens = [0, 1, 2, 3].map((i) => `${pasta}/img${i}.jpg`).filter((x) => existsSync(resolve(dirname(exemplo), x)));
    b.materiais = { trailer: `${pasta}/trailer.mp4`, imagens, arte: `${pasta}/arte.jpg`, credito: `Trailer: ${(info.publishers ?? []).slice(0, 2).join(", ") || "Steam"}` };
  }
  await mkdir(saida, { recursive: true });
  await writeFile(resolve(saida, "..", "roteiro-gemini.json"), JSON.stringify(roteiro, null, 2));
  console.log(`Roteiro salvo em ${resolve(saida, "..", "roteiro-gemini.json")}`);
  for (const b of roteiro.blocos) console.log(`\n#${b.posicao} ${b.titulo_curto} [${b.clima}${b.status ? `, ${b.status}` : ""}]\n  ${b.gancho}\n${b.cenas.map((c) => `  - ${c.fala}${c.cartao ? ` [${c.cartao}]` : ""}`).join("\n")}`);
  console.log(`\nGancho: ${roteiro.gancho.fala}\nTítulos: ${roteiro.youtube.titulos.join(" / ")}`);
  if (process.argv.includes("--so-roteiro")) process.exit(0);
} else roteiro = JSON.parse(await readFile(exemplo, "utf8")) as RoteiroLongo;
if (estiloTV) roteiro = { ...roteiro, estilo: "tv" };
const erros = estiloTV ? [] : validarRoteiroLongo(roteiro);
if (erros.length) console.warn(`Avisos do roteiro: ${erros.join("; ")}`);

if (!process.argv.includes("--retomar")) await rm(saida, { recursive: true, force: true });
await mkdir(saida, { recursive: true });
const ini = Date.now();
const r = await gerarLongo(
  { roteiro, baseMateriais: dirname(exemplo), voz: arg("voz") === "falsa" ? "falsa" : "windows", respiro: !process.argv.includes("--sem-respiro"), trailerSobVoz: Number(arg("trailer-db") ?? -18), leve: !process.argv.includes("--qualidade"), threads: Number(arg("threads") ?? 0), retomar: process.argv.includes("--retomar") },
  saida,
  { log: (m) => console.log(`  · ${m}`) },
);
const total = (Date.now() - ini) / 1000;
console.log(`\nResumo de ${r.duracao.toFixed(1)} s gerado em ${total.toFixed(0)} s.`);
for (const [k, v] of Object.entries(r.tempos)) console.log(`  ${k.padEnd(34)} ${v.toFixed(1)} s`);
console.log(`\nCapítulos: ${r.capitulos.map((c) => `${Math.floor(c.t / 60)}:${String(Math.floor(c.t % 60)).padStart(2, "0")} ${c.rotulo}`).join(" | ")}`);
console.log(`Na ElevenLabs custaria cerca de ${r.caracteres.toLocaleString("pt-BR")} créditos.`);
console.log(`\nAssistir: ${r.mp4}\nMiniaturas: ${r.miniaturas.join(" e ")}\nTexto do YouTube: ${r.youtube}`);
