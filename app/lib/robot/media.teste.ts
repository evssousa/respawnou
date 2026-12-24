// Confere a escolha de imagens das fontes. Rodar: npm run test:robo
import assert from "node:assert/strict";
import { mediaFromHtml, mesmaFoto, semRepetidasNoFeed } from "./media.ts";

const img = (n: string) => `<img src="https://cdn.site.com/${n}.jpg" width="1200">`;
const urls = (m: { images: { url: string }[] }) => m.images.map((i) => i.url.split("/").pop());
const texto = "<p>texto da matéria</p>".repeat(60);

// Oferta no meio do texto (PC Gamer) sai; a foto do corpo fica.
const pagina = `<div>${texto}${img("foto")}<div class="product"><a data-action="Deal Block"><figure>${img("oferta")}</figure></a></div>${texto}</div>`;
assert.deepEqual(urls(mediaFromHtml(pagina)), ["foto.jpg"]);

// Imagem que aparece em 3 matérias do mesmo feed não é do assunto.
const item = (...n: string[]) => ({ media: mediaFromHtml(n.map(img).join("")) });
assert.deepEqual(semRepetidasNoFeed([item("a", "x"), item("b", "x"), item("c", "x")]).map((i) => urls(i.media)), [["a.jpg"], ["b.jpg"], ["c.jpg"]]);
assert.deepEqual(urls(semRepetidasNoFeed([item("a"), item("a")])[0].media), ["a.jpg"]);

// Mesma foto em outro arquivo (pequenas diferenças de compressão) x foto diferente.
const a = Uint8Array.from({ length: 144 }, (_, i) => (i * 37) % 255);
assert.equal(mesmaFoto(a, a.map((v) => Math.min(255, v + 2))), true);
assert.equal(mesmaFoto(a, Uint8Array.from({ length: 144 }, (_, i) => (i * 91) % 255)), false);
assert.equal(mesmaFoto(a, null), false);

console.log("ok: escolha de imagens");
