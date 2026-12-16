// Ida e volta do editor do cliente: npx tsx --tsconfig tsconfig.json app/patrocinado/editor/editor.teste.ts
import assert from "node:assert/strict";
import { limparTexto } from "../formato";
import { contarPalavras } from "../precos";
import { docParaTexto, idDoYoutube, prepararInicial, textoParaDoc, videoDoDoc } from "./converter";

const casos = [
  "Primeiro parágrafo.\n\nSegundo parágrafo.",
  "## Título\n\n### Subtítulo\n\nTexto.",
  "- um\n- dois com **negrito**",
  "> citação com **destaque** no meio",
  "Um **negrito** e um *itálico*, mas super*legal* fica literal.",
  "Veja [a loja](https://a.com/x?y=1) hoje.\n\n- [item](https://b.com)\n\n> [dito](https://c.com)",
  "Antes.\n\n[imagem:abc]\n\nDepois.",
  "[imagem:abc|esquerda]\n\n[imagem:def|centro]\n\n[imagem:ghi|direita]",
  "Antes.\n\n[video]\n\nDepois.",
  "Um.\n\n[imagem:abc]\n\n[imagem:def]",
  "- [a](https://a.com) e **b**\n- c",
];
for (const t of casos) {
  const volta = docParaTexto(textoParaDoc(t, "dQw4w9WgXcQ"));
  assert.equal(volta, limparTexto(t), t);
  assert.equal(contarPalavras(volta), contarPalavras(t), t);
}
assert.equal(docParaTexto(textoParaDoc("[x](http://a.com)")), "x");
assert.equal(docParaTexto(textoParaDoc("# Grande")), "## Grande");
assert.equal(docParaTexto(textoParaDoc("[imagem:abc]\n\n[imagem:abc]")), "[imagem:abc]");
assert.equal(docParaTexto(textoParaDoc("Um.\n\n[video]")), "Um."); // sem vídeo, a marca some
assert.equal(videoDoDoc(textoParaDoc("[video]", "dQw4w9WgXcQ")), "dQw4w9WgXcQ");
assert.equal(idDoYoutube("youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
assert.equal(idDoYoutube("https://vimeo.com/1"), null);
assert.deepEqual(prepararInicial("A loja abriu.\n\nFim.", [{ url: "https://a.com", label: "loja" }, { url: "", label: "" }], "https://youtu.be/dQw4w9WgXcQ"), {
  texto: "A [loja](https://a.com) abriu.\n\n[video]\n\nFim.",
  sobra: [],
});

console.log("editor do cliente: ok");
