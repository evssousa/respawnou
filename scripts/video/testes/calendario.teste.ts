// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Teste do calendário automático do longo (VH12), relógio falso: npx tsx --tsconfig tsconfig.json scripts/video/testes/calendario.teste.ts
import assert from "node:assert";
import { MARCA } from "../../../app/marca";
import { agendaDosCortes, diaDaSemana, diaDePublicacao, domingoDe, ehSemanaA, instanteBR, proximoDia, quantosCortes, semanaPlanejada, somarDias, tarefasDoCalendario } from "../../../app/video/longo/calendario";

const cal = MARCA.video.longo.calendario;

// Datas básicas (2026-12-06 é domingo).
assert.equal(diaDaSemana("2026-12-06"), 0);
assert.equal(diaDaSemana("2026-12-05"), 6);
assert.equal(domingoDe("2026-12-10"), "2026-12-06");
assert.equal(domingoDe("2026-12-06"), "2026-12-06");
assert.equal(proximoDia("2026-12-05", 0), "2026-12-06");
assert.equal(proximoDia("2026-12-06", 0), "2026-12-06", "o próprio dia conta");
assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
assert.equal(instanteBR("2026-12-07", 12).toISOString(), "2026-12-07T15:00:00.000Z");
// Semanas A e B alternam e a semana inteira (dom–sáb) é a mesma.
const s1 = "2026-12-06";
const s2 = "2026-12-13";
assert.notEqual(ehSemanaA(s1, cal), ehSemanaA(s2, cal));
for (let k = 0; k < 7; k++) assert.equal(ehSemanaA(somarDias(s1, k), cal), ehSemanaA(s1, cal));
const domA = ehSemanaA(s1, cal) ? s1 : s2;
const domB = domA === s1 ? s2 : s1;

// A semana planejada bate com a tabela da Decisão 10.
const semana = (dom: string) => Object.values(semanaPlanejada(dom, cal)).map((x) => x.join(" + "));
assert.deepEqual(semana(domA), [
  "resumo", // dom
  "corte 1 do resumo", // seg
  "corte 2 do resumo", // ter
  "corte 3 do resumo", // qua
  "lista + corte 1 da lista", // qui
  "corte 2 da lista", // sex
  "corte 3 da lista", // sáb
]);
assert.deepEqual(semana(domB), ["resumo", "corte 1 do resumo", "corte 2 do resumo", "corte 3 do resumo", "", "corte 4 do resumo", ""]);
assert.equal(quantosCortes("resumo", domA, cal), 3);
assert.equal(quantosCortes("resumo", domB, cal), 4);
assert.equal(quantosCortes("lista", somarDias(domA, 4), cal), 3);

// Tarefas pelo relógio: sábado 3h cria o Resumo (antes não); domingo 9h fecha o prazo; quarta 3h da semana A cria a Lista.
const sab = somarDias(domA, -1);
assert.deepEqual(tarefasDoCalendario({ dia: sab, hora: 2 }, cal), []);
assert.deepEqual(tarefasDoCalendario({ dia: sab, hora: 3 }, cal), ["criar_resumo"]);
assert.deepEqual(tarefasDoCalendario({ dia: sab, hora: 22 }, cal), ["criar_resumo"], "perdeu a hora: ainda cria no mesmo dia");
assert.deepEqual(tarefasDoCalendario({ dia: domA, hora: 8 }, cal), []);
assert.deepEqual(tarefasDoCalendario({ dia: domA, hora: 9 }, cal), ["prazo_resumo"]);
assert.deepEqual(tarefasDoCalendario({ dia: somarDias(domA, 3), hora: 3 }, cal), ["criar_lista"], "quarta da semana A");
assert.deepEqual(tarefasDoCalendario({ dia: somarDias(domB, 3), hora: 3 }, cal), [], "quarta da semana B: sem Lista");
assert.deepEqual(tarefasDoCalendario({ dia: somarDias(domA, 1), hora: 10 }, cal), [], "segunda: nada");

// Publicação e agenda dos cortes.
assert.equal(diaDePublicacao("resumo", sab, cal), domA, "Resumo pronto no sábado sai no domingo");
assert.equal(diaDePublicacao("lista", somarDias(domA, 3), cal), somarDias(domA, 4), "Lista pronta na quarta sai na quinta");
assert.deepEqual(agendaDosCortes("resumo", domA, 3, sab, cal), [1, 2, 3].map((k) => somarDias(domA, k)));
assert.deepEqual(agendaDosCortes("resumo", domB, 4, domB, cal), [1, 2, 3, 5].map((k) => somarDias(domB, k)));
// Atrasado (pronto na terça): o que já passou vira hoje e segue um por dia, sem repetir dia.
assert.deepEqual(agendaDosCortes("resumo", domA, 3, somarDias(domA, 2), cal), [2, 3, 4].map((k) => somarDias(domA, k)));
// Sem o dia na tabela (mais cortes que dias): continua um por dia depois do último.
assert.deepEqual(agendaDosCortes("lista", somarDias(domA, 4), 4, domA, cal), [4, 5, 6, 7].map((k) => somarDias(domA, k)));
console.log("ok · semana A começa em", domA);
