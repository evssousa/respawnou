// Teste rápido das regras puras: npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts
import assert from "node:assert/strict";
import { checar, termosRecusados, validarEnvio } from "./checagem";
import { idDaReferencia } from "./referencia";
import { textoParaBlocos } from "./formato";
import { contarPalavras, formatarReais, lerReais, precoCentavos } from "./precos";

const palavras = (n: number) => Array.from({ length: n }, (_, i) => `palavra${i}`).join(" ");
const base = { pacote: "pequena" as const, titulo: "Um título bom o bastante", links: [], imagens: 1 };
const bloqueios = (c: Parameters<typeof checar>[0]) => checar(c).filter((x) => x.level === "bloqueio").map((x) => x.code);

assert.equal(contarPalavras("olá, mundo! é-um teste"), 4);
assert.deepEqual(bloqueios({ ...base, texto: palavras(400) }), []);
assert.deepEqual(bloqueios({ ...base, texto: palavras(401) }), ["palavras"]);
assert.ok(bloqueios({ ...base, texto: palavras(200), links: [{ url: "https://a.com", label: "a" }, { url: "https://b.com", label: "b" }] }).includes("links"));
assert.ok(bloqueios({ ...base, texto: `${palavras(200)} cassino` }).includes("lista"));
assert.ok(bloqueios({ ...base, texto: palavras(200), links: [{ url: "http://a.com", label: "a" }] }).includes("https"));
assert.deepEqual(termosRecusados("Apostas e criptomoedas"), ["apostas", "cripto"]);
assert.deepEqual(termosRecusados("betting não, mas o alfabeto sim"), []); // "bet" só como palavra inteira
assert.equal(validarEnvio({ ...base, texto: palavras(200) }).length, 0);
assert.equal(validarEnvio({ ...base, texto: palavras(100) }).length, 1);

assert.equal(precoCentavos("maior", "12m"), 10980);
assert.equal(precoCentavos("pequena", "6m"), 4990);
assert.equal(formatarReais(10980), "R$ 109,80");
assert.equal(lerReais("1,00"), 100);
assert.equal(lerReais("R$ 1.049,90"), 104990);
assert.equal(lerReais(""), null);

assert.equal(idDaReferencia("rsp-12"), 12);
assert.equal(idDaReferencia("anp-5"), null);
assert.equal(idDaReferencia("rsp-12-p1"), null);

// Formatação e imagens no texto.
assert.equal(contarPalavras("## Título bom\n\n**negrito** e *itálico*\n\n[imagem 2]\n\n- um item"), 7);
const img = (n: number) => ({ type: "img" as const, src: `/i${n}.webp`, alt: "" });
const blocos = textoParaBlocos("# Grande\n\nUm parágrafo.\n\n[imagem 3]\n\nOutro [link](https://x.com).\n\n- a\n- b\n\n> dito", 3, img);
assert.deepEqual(
  blocos.map((b) => b.type),
  ["h2", "p", "img", "p", "img", "ul", "quote"],
);
assert.equal((blocos[2] as { src: string }).src, "/i3.webp"); // marcada no lugar
assert.equal((blocos[3] as { text: string }).text, "Outro link."); // link colado vira texto
assert.equal((blocos[4] as { src: string }).src, "/i2.webp"); // não marcada entra depois do 2º parágrafo
assert.equal(textoParaBlocos("A\n\n[imagem 9]", 2, img).filter((b) => b.type === "img").length, 1); // marca inválida some, a 2 entra

console.log("patrocinado: ok");
