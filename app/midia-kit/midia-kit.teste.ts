// Teste das regras do mídia kit: npx tsx --tsconfig tsconfig.json app/midia-kit/midia-kit.teste.ts
import assert from "node:assert/strict";
import { KIT } from "./config";
import { addDays, estadoManual, formatDateBR, mailtoKit, mesAnoBR, pct, periodoVisitas, validarTextos } from "./regras";

assert.equal(addDays("2026-11-28", -1), "2026-11-27");
assert.equal(formatDateBR("2026-11-28"), "28/11/2026");
assert.equal(mesAnoBR("2026-11-28"), "NOV/2026");

// Período: dias fechados até ontem, no máximo 30, no mínimo 7.
assert.deepEqual(periodoVisitas("2026-11-19", "2026-11-28"), { de: "2026-11-19", ate: "2026-11-27", dias: 9 });
assert.equal(periodoVisitas("2026-11-25", "2026-11-28"), null);
assert.deepEqual(periodoVisitas("2026-01-01", "2026-11-28"), { de: "2026-10-29", ate: "2026-11-27", dias: 30 });
assert.equal(periodoVisitas(null, "2026-11-28"), null);

assert.equal(estadoManual({ valor: 120, data: "2026-11-20" }, "2026-11-28"), "ok");
assert.equal(estadoManual({ valor: 120, data: "2026-07-01" }, "2026-11-28"), "vencido");
assert.equal(estadoManual({ valor: 0, data: "2026-11-20" }, "2026-11-28"), "sem-dados");

assert.equal(pct(71, 100), 71);
assert.equal(pct(5, 50), null); // total pequeno: não mostra
assert.equal(pct(2, 3 * 100), 0);

assert.ok(mailtoKit("a@b.com", "Publicidade", ["Olá", "", "Marca:"]).startsWith("mailto:a@b.com?subject=%5BPublicidade%5D%20&body=Ol%C3%A1%0D%0A%0D%0AMarca%3A"));

assert.deepEqual(validarTextos(KIT), []); // nenhum texto promete audiência
assert.equal(validarTextos({ x: "Somos o maior portal" }).length, 1);
assert.equal(validarTextos(["mais de 5.000 leitores por mês"]).length, 1);

console.log("midia-kit: ok");
