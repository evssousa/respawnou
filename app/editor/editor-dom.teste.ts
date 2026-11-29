// Teste do editor de verdade (TipTap num DOM simulado com jsdom): o esquema aceita o documento das matérias e devolve igual.
//   npx tsx --tsconfig tsconfig.json app/editor/editor-dom.teste.ts [corpos.json]
// Sem argumento, usa os fixtures. Com o JSON do ED4 (todas as matérias), confere todas.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>");
const g = globalThis as unknown as Record<string, unknown>;
for (const k of ["window", "document", "navigator", "Node", "HTMLElement", "Element", "DocumentFragment", "MutationObserver", "getComputedStyle", "DOMParser", "Range", "Text", "NodeFilter"]) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true });
}
g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);

const { Editor } = await import("@tiptap/core");
const { extensoes } = await import("./extensoes");
const { blocosParaDoc, docParaBlocos, normalizarBlocos } = await import("./converter");
const { limparHtml } = await import("./colar");
type Block = import("~/lib/types").Block;

const editor = new Editor({ element: document.createElement("div"), extensions: extensoes("") });

function conferir(blocos: Block[], nome: string) {
  editor.commands.setContent(blocosParaDoc(blocos) as never, { emitUpdate: false });
  const volta = docParaBlocos(editor.getJSON() as never);
  if (!isDeepStrictEqual(normalizarBlocos(volta), normalizarBlocos(blocos))) {
    const a = normalizarBlocos(blocos);
    const b = normalizarBlocos(volta);
    const i = a.findIndex((x, k) => !isDeepStrictEqual(x, b[k]));
    throw new Error(`${nome}: bloco ${i} mudou\n antes:  ${JSON.stringify(a[i])}\n depois: ${JSON.stringify(b[i])}`);
  }
}

const arq = process.argv[2];
let n = 0;
if (arq) {
  for (const p of JSON.parse(readFileSync(arq, "utf8")) as { id: number; body: Block[] | string }[]) {
    conferir((typeof p.body === "string" ? JSON.parse(p.body) : p.body) as Block[], `#${p.id}`);
    n++;
  }
} else {
  const dir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    conferir(JSON.parse(readFileSync(join(dir, f), "utf8")), f);
    n++;
  }
}

// Colar do Google Docs / Word: só o que o site sabe mostrar entra.
const sujo = `<meta charset="utf-8"><b style="font-weight:normal" id="docs-internal-guid-x"><h1 style="color:red">Título grande</h1>
<p><span style="font-weight:700">Negrito</span> e <span style="font-style:italic">itálico</span> com <a href="https://www.respawnou.com.br/noticias/x">link do site</a>.</p>
<ol><li><p>um</p></li><li><p>dois</p></li></ol><img src="https://x.com/a.png"><table><tr><td>célula</td></tr></table>
<blockquote><p>a</p><p>b</p></blockquote></b>`;
const limpo = limparHtml(sujo);
assert.equal(limpo.imagens, 1);
editor.commands.setContent(limpo.html, { emitUpdate: false });
const colado = docParaBlocos(editor.getJSON() as never);
assert.deepEqual(colado[0], { type: "h2", text: "Título grande" });
assert.deepEqual(colado[1], { type: "p", text: "**Negrito** e *itálico* com [link do site](/noticias/x)." });
assert.deepEqual(colado[2], { type: "ul", items: ["um", "dois"] });
assert.ok(colado.some((b) => b.type === "p" && b.text === "célula"));
assert.deepEqual(colado[colado.length - 1], { type: "quote", text: "a b" });

// Mover bloco com o comando do editor.
editor.commands.setContent(blocosParaDoc([{ type: "p", text: "A" }, { type: "p", text: "B" }, { type: "p", text: "C" }]) as never, { emitUpdate: false });
editor.commands.setTextSelection(4); // dentro de "B"
editor.commands.moverBloco("cima");
assert.deepEqual(docParaBlocos(editor.getJSON() as never).map((b) => (b as { text: string }).text), ["B", "A", "C"]);

editor.destroy();
console.log(`editor (DOM): ok (${n} corpos + colar + mover)`);
