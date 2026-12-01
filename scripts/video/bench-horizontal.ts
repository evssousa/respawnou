// Medição local das etapas do vídeo horizontal (só para otimizar; não faz parte do gerador).
// npx tsx --tsconfig tsconfig.json scripts/video/bench-horizontal.ts <pasta-de-trabalho>
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { caminhoFfmpeg } from "~/video/gerador.server";
import { jpgKenBurns, pngHud, pngVinhetaEscura } from "~/video/render/quadros-h.server";
import { comandoCorteH, comandoImagemH, comandoParte, definirThreads } from "./horizontal";
definirThreads(Number(process.env.BENCH_THREADS ?? 1));
console.log(`threads: ${process.env.BENCH_THREADS ?? 1}`);

const dir = resolve(process.argv[2] ?? ".");
await mkdir(dir, { recursive: true });
const ff = await caminhoFfmpeg();
const steam = resolve("scripts/video/fixtures/steam/4767480");
const t = (nome: string, args: string[]) => {
  const i = Date.now();
  const r = spawnSync(ff, args, { cwd: dir, encoding: "utf8" });
  console.log(`${nome.padEnd(34)} ${((Date.now() - i) / 1000).toFixed(1)} s${r.status ? ` ERRO ${String(r.stderr).slice(-200)}` : ""}`);
};
await writeFile(join(dir, "kb.jpg"), await jpgKenBurns(await readFile(join(steam, "img0.jpg"))));
await writeFile(join(dir, "vin.png"), await pngVinhetaEscura());
await writeFile(join(dir, "hud.png"), await pngHud(3, 3));
for (const leve of [true]) {
  t("corte trailer 3,5 s (soco)", comandoCorteH({ arquivo: join(steam, "trailer.mp4"), ss: 30, dur: 3.5, saida: "c1.mp4", leve, tarjas: "1920:820:0:130" }));
  t("corte trailer 3,5 s (sem soco)", comandoCorteH({ arquivo: join(steam, "trailer.mp4"), ss: 40, dur: 3.5, saida: "c2.mp4", leve, tarjas: "1920:820:0:130", soco: false }));
  t("imagem Ken Burns 4,5 s", comandoImagemH({ arquivo: "kb.jpg", dur: 4.5, movimento: 0, saida: "c3.mp4", leve }));
  t("imagem pan 4,5 s", comandoImagemH({ arquivo: "kb.jpg", dur: 4.5, movimento: 1, saida: "c4.mp4", leve }));
  t("parte 16 s: concat só", comandoParte({ clips: ["c1.mp4", "c3.mp4", "c2.mp4", "c4.mp4"], dur: 16, camadas: [], saida: "p0.mp4", leve }));
  t("parte 16 s: + vinheta + hud", comandoParte({ clips: ["c1.mp4", "c3.mp4", "c2.mp4", "c4.mp4"], dur: 16, camadas: [{ arquivo: "vin.png" }, { arquivo: "hud.png", ini: 1.6, fadeIn: 0.2 }], saida: "p1.mp4", leve }));
  t("parte 16 s: + tremida + flashes", comandoParte({ clips: ["c1.mp4", "c3.mp4", "c2.mp4", "c4.mp4"], dur: 16, camadas: [{ arquivo: "vin.png" }, { arquivo: "hud.png", ini: 1.6, fadeIn: 0.2 }], camera: { tremidas: [0.02, 5], socos: [] }, flashes: [3.5, 8, 11.5], saida: "p2.mp4", leve }));
}
await copyFile(join(process.cwd(), "app/video/fonts/Anton-Regular.ttf"), join(dir, "Anton.ttf")).catch(() => undefined);
