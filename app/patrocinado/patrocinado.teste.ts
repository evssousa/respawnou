// Teste rápido das regras puras: npx tsx --tsconfig tsconfig.json app/patrocinado/patrocinado.teste.ts
import assert from "node:assert/strict";
import { checar, termosRecusados, validarEnvio } from "./checagem";
import { idDaReferencia } from "./referencia";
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

console.log("patrocinado: ok");
