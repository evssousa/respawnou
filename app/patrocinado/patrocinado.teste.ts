// Teste rápido das regras puras: npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts
import assert from "node:assert/strict";
import { checar, termosRecusados, validarEnvio } from "./checagem";
import { textoParaBlocos, tirarMarca } from "./formato";
import { contarPalavras, formatarReais, lerReais, precoCentavos } from "./precos";
import { idDaReferencia, lerReferencia } from "./referencia";

const palavras = (n: number) => Array.from({ length: n }, (_, i) => `palavra${i}`).join(" ");
const base = { pacote: "pequena" as const, titulo: "Um título bom o bastante", links: [], imagens: 1 };
const bloqueios = (c: Parameters<typeof checar>[0]) => checar(c).filter((x) => x.level === "bloqueio").map((x) => x.code);

assert.equal(contarPalavras("olá, mundo! é-um teste"), 4);
assert.deepEqual(bloqueios({ ...base, texto: palavras(600) }), []);
assert.deepEqual(bloqueios({ ...base, texto: palavras(601) }), ["palavras"]);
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
assert.deepEqual(lerReferencia("rsp-12-p3"), { pedido: 12, pagamento: 3 });
assert.deepEqual(lerReferencia("rsp-12"), { pedido: 12, pagamento: null });
assert.equal(lerReferencia("anp-12-p3"), null);

// Formatação e imagens no texto ([imagem:id] = imagem pelo nome; [imagem N] = posição, formato antigo).
assert.equal(contarPalavras("## Título bom\n\n**negrito** e *itálico*\n\n[imagem:a1b2c3]\n\n- um item"), 7);
const img = (id: string) => ({ type: "img" as const, src: `/${id}.webp`, alt: "" });
const ids = ["capa1", "bb22", "cc33"];
const blocos = textoParaBlocos("# Grande\n\nUm parágrafo.\n\n[imagem:cc33]\n\nOutro [link](https://x.com).\n\n- a\n- b\n\n> dito", ids, img);
assert.deepEqual(
  blocos.map((b) => b.type),
  ["h2", "p", "img", "p", "img", "ul", "quote"],
);
assert.equal((blocos[2] as { src: string }).src, "/cc33.webp"); // posicionada pelo cliente
assert.equal((blocos[3] as { text: string }).text, "Outro link."); // link colado vira texto
assert.equal((blocos[4] as { src: string }).src, "/bb22.webp"); // não posicionada entra depois do 2º parágrafo
assert.equal(textoParaBlocos("A\n\n[imagem:zz99]", ["capa1", "bb22"], img).filter((b) => b.type === "img").length, 1); // marca de imagem removida some
assert.equal((textoParaBlocos("A\n\n[imagem 3]", ids, img)[1] as { src: string }).src, "/cc33.webp"); // formato antigo
assert.equal(tirarMarca("A\n\n[imagem:bb22]\n\nB", "bb22.webp"), "A\n\nB");

console.log("patrocinado: ok");
