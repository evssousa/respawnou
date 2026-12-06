// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste da notícia quente (VH13): npx tsx --tsconfig tsconfig.json scripts/video/testes/quente.teste.ts
import assert from "node:assert";
import { MARCA } from "../../../app/marca";
import { ehSemanaA, somarDias } from "../../../app/video/longo/calendario";
import { numerosDe, podeSairQuente, validarQuente } from "../../../app/video/longo/quente";

const q = { ...MARCA.video.quente, ligado: true }; // o teste cobre a regra mesmo com a função desligada no site
const cal = MARCA.video.longo.calendario;
const domB = ehSemanaA("2026-12-06", cal) ? "2026-12-13" : "2026-12-06";
const domA = domB === "2026-12-06" ? "2026-12-13" : "2026-12-06";

// Dias: só qui e sáb da semana B, dentro do horário.
assert.ok(podeSairQuente({ dia: somarDias(domB, 4), hora: 12 }, q, cal), "quinta da semana B");
assert.ok(podeSairQuente({ dia: somarDias(domB, 6), hora: 12 }, q, cal), "sábado da semana B");
assert.ok(!podeSairQuente({ dia: somarDias(domA, 4), hora: 12 }, q, cal), "quinta da semana A é da Lista");
assert.ok(!podeSairQuente({ dia: somarDias(domB, 1), hora: 12 }, q, cal), "segunda: não");
assert.ok(!podeSairQuente({ dia: somarDias(domB, 4), hora: 3 }, q, cal), "de madrugada: não");
assert.ok(!podeSairQuente({ dia: somarDias(domB, 4), hora: 12 }, { ...q, ligado: false }, cal), "desligada");

// Números.
assert.deepEqual(numerosDe("Custa R$ 74,97, vendeu 105.000 cópias, 75% de desconto em 2027"), ["74,97", "105000", "75", "2027"]);
const fonte = "Silksong vendeu 105 mil cópias em 3 dias e custa R$ 74,97. O DLC sai em 2027 com 40 chefes.";
assert.deepEqual(validarQuente(["Silksong vendeu 105 mil cópias.", "Custa R$ 74,97 e o DLC sai em 2027.", "São 2 modos novos."], fonte, false), []);
assert.deepEqual(validarQuente(["O DLC traz 45 chefes."], fonte, false), ["o número 45 não está na matéria"]);
assert.deepEqual(validarQuente(["Sai em 2028."], fonte, false), ["o número 2028 não está na matéria"]);
assert.deepEqual(validarQuente(["Custa R$ 7,50."], fonte, false), ["o número 7,50 não está na matéria"], "decimal pequeno também confere");

// Rumor nunca vira confirmado.
const rumor = "Segundo rumores, o remake de Ocarina sai em 2027.";
assert.deepEqual(validarQuente(["Segundo rumores, o remake sai em 2027.", "Ainda não foi confirmado pela Nintendo."], rumor, true), []);
assert.ok(validarQuente(["A Nintendo confirmou o remake para 2027."], rumor, true).some((e) => /não diz que é rumor/.test(e)));
assert.ok(validarQuente(["Segundo rumores, sai em 2027. A Nintendo confirmou."], rumor, true).some((e) => /confirmou/.test(e)));
assert.deepEqual(validarQuente(["O vazamento diz 2027, mas a Nintendo não confirmou."], rumor, true), [], "'não confirmou' é permitido");
// Matéria que não é rumor pode dizer "confirmou".
assert.deepEqual(validarQuente(["A Nintendo confirmou o remake para 2027."], rumor, false), []);
console.log("ok");
