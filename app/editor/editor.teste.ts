// Testes puros do editor visual: npx tsx --tsconfig tsconfig.json app/editor/editor.teste.ts (rodar de C:\ maiúsculo).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Block } from "~/lib/types";
import { validarBlocos } from "./blocos";
import { blocosParaDoc, docParaBlocos, idDoYoutube, inlineParaNos, nosParaInline, normalizarBlocos, palavrasDosBlocos } from "./converter";

/** Regra de aceite: ida e volta sem mudar nada. */
function idaEVolta(blocos: Block[], msg?: string) {
  assert.deepEqual(normalizarBlocos(docParaBlocos(blocosParaDoc(blocos))), normalizarBlocos(blocos), msg);
}
const p = (text: string): Block => ({ type: "p", text });

// 1. parágrafo simples
idaEVolta([p("Um parágrafo simples.")]);
// 2. negrito, itálico e os dois na mesma frase
idaEVolta([p("Texto com **negrito** aqui."), p("Texto com *itálico* aqui."), p("Tem **negrito** e *itálico* juntos.")]);
// 3. links interno e externo
idaEVolta([p("Veja [a ficha](/jogos/hollow-knight) e o [site oficial](https://exemplo.com/jogo).")]);
// 4. link com ** no rótulo fica cru
idaEVolta([p("Leia [o **guia**](/guias/x) agora.")]);
assert.equal(inlineParaNos("[o **guia**](/x)")[0].text, "o **guia**");
// 5. negrito colado em palavra vale; itálico colado não é itálico
idaEVolta([p("pal**avra** e pal*avra*")]);
assert.equal(inlineParaNos("pal*avra*").length, 1);
// 6. asteriscos soltos ficam
idaEVolta([p("A conta é 5 * 3 * 2 = 30.")]);
// 7. Leia também (normaliza o espaço)
idaEVolta([p("Leia também: [Outra matéria](/noticias/x)")]);
assert.deepEqual(normalizarBlocos(docParaBlocos(blocosParaDoc([p("Leia também:[X](/x)")]))), [p("Leia também: [X](/x)")]);
assert.equal(blocosParaDoc([p("Leia também: [X](/x)")]).content[0].type, "leiaTambem");
// 8. h2 com ** fica cru
idaEVolta([{ type: "h2", text: "Título com **asterisco**" }, { type: "h3", text: "Sub" }]);
// 9. citação com link
idaEVolta([{ type: "quote", text: "Disse [fulano](https://x.com) ontem." }]);
// 10. lista com links e item vazio (item vazio some)
idaEVolta([{ type: "ul", items: ["um [link](/a)", "", "**três**"] }]);
// 11. imagens com e sem crédito/tamanho
idaEVolta([
  { type: "img", src: "/media/2026/11/a.webp", alt: "Capa", width: 1600, height: 900, credit: "Imagem: Divulgação" },
  { type: "img", src: "/media/2026/11/b.webp", alt: "" },
  { type: "img", src: "/media/2026/11/c.webp", alt: "C", credit: "Imagem:" },
]);
// 12. vídeo
idaEVolta([{ type: "video", youtubeId: "dQw4w9WgXcQ", title: "Trailer" }]);
// 13. bloco desconhecido volta igual
const tabela = { type: "tabela", linhas: [["a", "b"]] } as unknown as Block;
assert.deepEqual(docParaBlocos(blocosParaDoc([tabela])), [tabela]);
// 14. espaço dentro do negrito fica fora dos asteriscos
assert.equal(nosParaInline([{ type: "text", text: "a" }, { type: "text", text: " b ", marks: [{ type: "bold" }] }, { type: "text", text: "c" }]), "a **b** c");
// itálico colado em letra sai sem marca (o site não mostraria)
assert.equal(nosParaInline([{ type: "text", text: "pal" }, { type: "text", text: "avra", marks: [{ type: "italic" }] }]), "palavra");
// 15. link com ")" e espaço no endereço
assert.equal(nosParaInline([{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "https://a.com/b c)" } }] }]), "[x](https://a.com/b%20c%29)");
// links vizinhos com o mesmo endereço viram um só
assert.equal(
  nosParaInline([
    { type: "text", text: "ab", marks: [{ type: "link", attrs: { href: "/x" } }] },
    { type: "text", text: "cd", marks: [{ type: "link", attrs: { href: "/x" } }, { type: "bold" }] },
  ]),
  "[abcd](/x)",
);
// 16. YouTube
for (const s of [
  "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "https://youtu.be/dQw4w9WgXcQ?t=3",
  "https://www.youtube.com/shorts/dQw4w9WgXcQ",
  "https://www.youtube.com/embed/dQw4w9WgXcQ",
  "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  "dQw4w9WgXcQ",
])
  assert.equal(idDoYoutube(s), "dQw4w9WgXcQ", s);
for (const s of ["https://vimeo.com/123", "abc", "https://youtube.com/watch?v=curto"]) assert.equal(idDoYoutube(s), null, s);
// 17. validação no servidor
assert.equal(validarBlocos([{ type: "img", src: "javascript:alert(1)", alt: "" }]), null);
assert.equal(validarBlocos([{ type: "video", youtubeId: "curto", title: "x" }]), null);
assert.equal(validarBlocos(Array.from({ length: 501 }, () => p("x"))), null);
assert.equal(validarBlocos([{ type: "img", src: "/a.webp", alt: "", width: 10 }]), null);
assert.ok(validarBlocos([p("ok"), { type: "img", src: "/a.webp", alt: "", width: 10, height: 5 }]));
assert.ok(validarBlocos([tabela]));
// documento vazio
assert.deepEqual(docParaBlocos(blocosParaDoc([])), []);
// palavras (sem contar marcação de link nem asteriscos)
assert.equal(palavrasDosBlocos([p("Um **dois** [três quatro](/x)"), { type: "ul", items: ["cinco"] }]), 5);

// 18. corpos reais (app/editor/fixtures/*.json, tirados do banco no ED4)
const dir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
let reais = 0;
try {
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    idaEVolta(JSON.parse(readFileSync(join(dir, f), "utf8")) as Block[], f);
    reais++;
  }
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
}

console.log(`editor: ok (${reais} corpos reais)`);
