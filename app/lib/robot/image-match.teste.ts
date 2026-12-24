// Confere em que seção cada imagem entra. Rodar: npm run test:robo
import assert from "node:assert/strict";
import { assembleBody } from "./assemble.ts";
import { citaJogo, imagensPorSecao, secoesDe } from "./image-match.ts";

assert.equal(citaJogo("Portal 2", "Portal"), false);
assert.equal(citaJogo("Portal: de R$ 33,99 por R$ 6,79", "Portal"), true);
assert.equal(citaJogo("6. Metro 2039", "Metro 2039"), true);
assert.equal(citaJogo("Grand Theft Auto VI lidera", "GTA 6"), true);
assert.equal(citaJogo("Sid Meier’s Civilization V", "Sid Meier's Civilization VI"), false);
assert.equal(citaJogo("The Witcher 3: Wild Hunt — Remastered", "The Witcher® 3: Wild Hunt - Remastered"), true);

// O caso da matéria 190: a capa é do 1º jogo e as outras não podem descer uma posição.
const draft = [
  { type: "p", text: "Lide." },
  { type: "h2", text: "The Witcher 3" },
  { type: "p", text: "a" },
  { type: "h2", text: "Portal 2" },
  { type: "p", text: "Da mesma série de Portal." },
  { type: "h2", text: "Portal" },
  { type: "p", text: "b" },
  { type: "h2", text: "Mais sobre as promoções" },
  { type: "p", text: "Critério da lista." },
] as Parameters<typeof secoesDe>[0];
const imgs = [
  { url: "p1", jogo: "Portal" },
  { url: "p2", jogo: "Portal 2" },
];
const r = imagensPorSecao(secoesDe(draft), imgs).map((l) => l.map((i) => i.url));
assert.deepEqual(r, [[], ["p2"], ["p1"], []]);

// Sem jogo no título, vale o link da seção (resumo da semana, lançamentos por dia).
const porDia = [{ type: "h2", text: "Terça, 5 de janeiro" }, { type: "p", text: "Sai [Hela](/jogos/hela)." }] as Parameters<typeof secoesDe>[0];
assert.equal(imagensPorSecao(secoesDe(porDia), [{ url: "h", link: "/jogos/hela" }, { url: "x", link: "/jogos/hela-2" }])[0].map((i) => i.url).join(), "h");

// Montagem: cada imagem fica logo abaixo do h2 da sua seção.
const corpo = assembleBody({ draft, focusKeyword: "promoções", images: [{ src: "p2", secao: 1 }, { src: "p1", secao: 2, alt: "Portal" }], related: [], platforms: [] });
const depois = (t: string) => corpo[corpo.findIndex((b) => b.type === "h2" && b.text === t) + 1];
assert.equal((depois("Portal 2") as { src?: string }).src, "p2");
assert.equal((depois("Portal") as { src?: string; alt?: string }).alt, "Portal");
assert.equal(depois("The Witcher 3").type, "p");

console.log("ok: imagem na seção certa");
