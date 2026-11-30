// Teste das partes puras da conta do TikTok (TT7): npx tsx --tsconfig tsconfig.json scripts/tiktok/teste-conta.ts → "ok".
// A renovação do token com o banco é testada no TT9 (fila + MySQL local + mock-api).
import assert from "node:assert";
import { normalizarOpcoes, OPCOES_PADRAO, validarConfigTikTok, type ConfigTikTok } from "../../app/social/server/tiktok-conta.server";

assert.deepEqual(normalizarOpcoes(null), OPCOES_PADRAO);
assert.deepEqual(normalizarOpcoes("lixo{"), OPCOES_PADRAO);
const o = normalizarOpcoes(JSON.stringify({ modo: "direto", privacidade: "SELF_ONLY", dueto: true, capaMs: "800", auditado: "sim" }));
assert.deepEqual([o.modo, o.privacidade, o.dueto, o.capaMs, o.auditado, o.comentarios], ["direto", "SELF_ONLY", true, 800, false, true]);
assert.equal(normalizarOpcoes({ modo: "outro", privacidade: "" }).modo, "rascunho");
assert.equal(normalizarOpcoes({ privacidade: "" }).privacidade, null);

const base: ConfigTikTok = { enabled: true, test_mode: false, daily_limit: 2, min_gap_minutes: 240, start_hour: 11, end_hour: 22, options: OPCOES_PADRAO };
assert.equal(validarConfigTikTok(base), null);
assert.match(validarConfigTikTok({ ...base, daily_limit: 4 })!, /rascunho/);
assert.equal(validarConfigTikTok({ ...base, daily_limit: 4, options: { ...OPCOES_PADRAO, modo: "direto" } }), null);
assert.ok(validarConfigTikTok({ ...base, daily_limit: 0 }));
assert.ok(validarConfigTikTok({ ...base, daily_limit: 6, options: { ...OPCOES_PADRAO, modo: "direto" } }));
assert.ok(validarConfigTikTok({ ...base, min_gap_minutes: 30 }));
assert.ok(validarConfigTikTok({ ...base, min_gap_minutes: 800 }));
assert.ok(validarConfigTikTok({ ...base, start_hour: 22, end_hour: 11 }));
assert.ok(validarConfigTikTok({ ...base, end_hour: 24 }));
console.log("ok");
