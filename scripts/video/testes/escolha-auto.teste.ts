// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste da escolha automática do dia (VH2): npx tsx --tsconfig tsconfig.json scripts/video/testes/escolha-auto.teste.ts
import assert from "node:assert";
import { rankVideoAuto, serieAtiva } from "~/video/config";

// Guias e Promoções nunca entram, qualquer que seja o modelo.
assert.equal(rankVideoAuto("guias", "C-artigo"), -1);
assert.equal(rankVideoAuto("guias", "N"), -1);
assert.equal(rankVideoAuto("promocoes", "P1"), -1);
assert.equal(rankVideoAuto("promocoes", "N"), -1);
// Lançamentos da semana (S) e grátis (P1/P2) também ficam fora, em qualquer seção.
assert.equal(rankVideoAuto("noticias", "S"), -1);
assert.equal(rankVideoAuto("noticias", "P1"), -1);
assert.equal(rankVideoAuto("noticias", "P2"), -1);
// Review > Artigo > Notícia.
assert.ok(rankVideoAuto("reviews", "C-review") < rankVideoAuto("artigos", "C-artigo"));
assert.ok(rankVideoAuto("artigos", "C-artigo") < rankVideoAuto("noticias", "N"));
assert.ok(rankVideoAuto("noticias", "N") >= 0);
// Séries de calendário desligadas; formatos continuam.
assert.equal(serieAtiva("gratis-semana"), false);
assert.equal(serieAtiva("lancamentos-semana"), false);
assert.equal(serieAtiva("review-60"), true);
assert.equal(serieAtiva("top5"), true);
console.log("ok");
