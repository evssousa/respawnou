// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste da fonte Steam (VH3): npx tsx --tsconfig tsconfig.json scripts/video/testes/steam-fonte.teste.ts [--sem-rede]
// Com rede: baixa 3 jogos reais para uma pasta temporária (MEDIA_DIR), confere o cache e a análise guardada do trailer.
import assert from "node:assert";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cacheValido, creditoTrailer, escolherFilme, ordenarFilmes, origemDoFilme } from "~/video/fontes/steam";

// ── Regras puras ──
assert.equal(escolherFilme([]), null);
assert.equal(escolherFilme([{ name: "sem formato" }]), null);
const filmes = [{ name: "a", hls_h264: "https://x/a.m3u8" }, { name: "b", highlight: true, mp4: { max: "https://x/b.mp4" } }, { name: "c", highlight: true }];
assert.equal(escolherFilme(filmes)?.name, "b", "prefere o destaque que dá para baixar");
assert.deepEqual(ordenarFilmes(filmes).map((f) => f.name), ["b", "a"], "destaques primeiro, sem os que não baixam");
assert.deepEqual(origemDoFilme(filmes[0]), { tipo: "hls", url: "https://x/a.m3u8" });
assert.deepEqual(origemDoFilme({ mp4: { "480": "https://x/480.mp4" }, hls_h264: "h" }), { tipo: "direto", url: "https://x/480.mp4" });
const agora = Date.UTC(2026, 11, 1);
assert.ok(cacheValido(agora - 6 * 86400_000, agora));
assert.ok(!cacheValido(agora - 8 * 86400_000, agora));
assert.ok(!cacheValido(undefined, agora));
assert.equal(creditoTrailer(["CI Games"]), "Trailer: CI Games (Steam)");
assert.equal(creditoTrailer([" ", ""]), "Trailer: Steam");
console.log("regras puras: ok");

if (!process.argv.includes("--sem-rede")) {
  process.env.MEDIA_DIR = mkdtempSync(join(tmpdir(), "fonte-steam-"));
  const { analisarTrailer, materiaisSteam, trailerSteam } = await import("~/video/fontes/steam.server");
  for (const appid of [4767480, 1174180, 1030300]) {
    const t0 = Date.now();
    const m = await materiaisSteam(appid);
    assert.ok(m, `${appid}: devolveu materiais`);
    assert.ok(!m.doCache, `${appid}: 1ª vez baixa`);
    assert.ok(m.imagens.length >= 2, `${appid}: screenshots`);
    assert.ok(m.imagens.every((x) => existsSync(x)));
    assert.ok(m.credito.startsWith("Trailer: "));
    const s1 = (Date.now() - t0) / 1000;
    const m2 = await materiaisSteam(appid);
    assert.ok(m2?.doCache, `${appid}: 2ª vez usa o cache`);
    let analise = "";
    if (m.trailer) {
      const t1 = Date.now();
      const a = await analisarTrailer(m.trailer, process.env.MEDIA_DIR);
      const s2 = (Date.now() - t1) / 1000;
      const t2 = Date.now();
      const b = await analisarTrailer(m.trailer, process.env.MEDIA_DIR);
      assert.deepEqual(b, a, "análise guardada igual");
      assert.ok(Date.now() - t2 < 500, "2ª análise vem do arquivo");
      assert.ok(a.dur > 5 && a.dur <= 151, `duração ${a.dur} (até 150 s)`);
      analise = ` · análise ${s2.toFixed(0)} s (${a.pts.length} pontos${a.tarjas ? `, tarjas ${a.tarjas}` : ""}), 2ª instantânea`;
    }
    console.log(`${appid} ${m.nome}: trailer ${m.trailer ? "ok" : "sem"} · ${m.imagens.length} imagens · arte ${m.arte ? "ok" : "sem"} · ${s1.toFixed(0)} s${analise} · ${m.credito}`);
  }
  // VH4: trailer do vídeo vertical (nº 0 vem do cache; nº 1 baixa outro; passar do fim volta ao começo).
  const pasta = process.env.MEDIA_DIR;
  const t0 = await trailerSteam(1174180, 0, join(pasta, "v-0.mp4"));
  assert.ok(t0 && existsSync(join(pasta, "v-0.mp4")) && t0.filme === 0 && t0.total >= 1, "trailer 0");
  const t1 = await trailerSteam(1174180, 1, join(pasta, "v-1.mp4"));
  assert.ok(t1 && existsSync(join(pasta, "v-1.mp4")), "trailer 1");
  assert.equal(t1.filme, 1 % t0.total);
  console.log(`trailerSteam: ${t0.total} trailers do RDR2; nº 0 do cache, nº ${t1.filme} baixado · ${t1.credito}`);
  assert.equal(await trailerSteam(1, 0, join(pasta, "x.mp4")), null, "appid inexistente sem trailer");
  assert.equal(await materiaisSteam(1), null, "appid inexistente devolve null");
  assert.equal(await materiaisSteam(-5), null);
  console.log("rede: ok (pasta", process.env.MEDIA_DIR, ")");
}
