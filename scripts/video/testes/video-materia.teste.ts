// NÚCLEO (copiar igual para outro site)
// Teste puro do vídeo da matéria: npx tsx --tsconfig tsconfig.json scripts/video/testes/video-materia.teste.ts
import assert from "node:assert";
import { argsYtDlp, VIDEO_MATERIA, youtubeIdDoCorpo } from "../../../app/video/fontes/video-materia";
import { creditosTrailers } from "../../../app/video/longo/youtube-texto";
import type { BlocoLongo } from "../../../app/video/longo/roteiro-longo";

assert.equal(youtubeIdDoCorpo([{ type: "p", text: "x" }]), null);
assert.equal(youtubeIdDoCorpo([{ type: "p", text: "x" }, { type: "video", youtubeId: "dQw4w9WgXcQ", title: "Trailer" }]), "dQw4w9WgXcQ");
assert.equal(youtubeIdDoCorpo([{ type: "video", youtubeId: "curto", title: "x" }]), null, "id inválido não vale");
assert.equal(youtubeIdDoCorpo([{ type: "video", youtubeId: "AAAAAAAAAAA", title: "a" }, { type: "video", youtubeId: "BBBBBBBBBBB", title: "b" }]), "AAAAAAAAAAA", "o primeiro");

const a = argsYtDlp({ id: "dQw4w9WgXcQ", destino: "/d/trailer.mp4", ffmpeg: "/bin/ffmpeg" });
assert.ok(a.includes("--no-playlist") && a.includes("--download-sections") && a.includes(`*0-${VIDEO_MATERIA.segundos}`));
assert.ok(a.includes("--max-filesize") && a.includes(`${VIDEO_MATERIA.maxMB}M`));
assert.equal(a.at(-1), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
assert.equal(a.at(-2), "--", "o link vai depois do -- (nunca vira opção)");
assert.ok(!a.includes("--cookies"));
const c = argsYtDlp({ id: "dQw4w9WgXcQ", destino: "/d", ffmpeg: "/f", cookies: "/c.txt" });
assert.ok(c.includes("--cookies") && c.includes("/c.txt"));

// Créditos separados por origem (sem origem = Steam, como nos roteiros antigos).
const bloco = (jogo: string, origem: "steam" | "materia" | undefined, pub: string): BlocoLongo =>
  ({ posicao: 1, titulo_curto: jogo, rotulo: "", gancho: "", cenas: [], jogo, materiais: { trailer: "/t.mp4", imagens: [], publishers: [pub], ...(origem ? { origem } : {}) } }) as BlocoLongo;
const blocos = [bloco("Silksong", "steam", "Team Cherry"), bloco("Hades II", "materia", "Supergiant Games"), bloco("Antigo", undefined, "Pub X")];
assert.deepEqual(creditosTrailers(blocos, "steam"), ["Silksong (Team Cherry)", "Antigo (Pub X)"]);
assert.deepEqual(creditosTrailers(blocos, "materia"), ["Hades II (Supergiant Games)"]);
assert.equal(creditosTrailers(blocos).length, 3);
console.log("ok");
