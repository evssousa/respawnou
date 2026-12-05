import assert from "node:assert/strict";
import { MARCA } from "~/marca";
import { agendaDaSemana, agendaDeHoje, type EstadoAgenda, type EstadoLongo } from "./agenda";

const cal = MARCA.video.longo.calendario;
const q = { ...MARCA.video.quente, ligado: true }; // o teste cobre a regra mesmo com a função desligada no site
const vazio: EstadoAgenda = { longos: [], cortes: [], quentes: [], tiktokInbox: 0 };
const resumo = (x: Partial<EstadoLongo>): EstadoLongo => ({ id: 1, tipo: "resumo", status: "aguardando", prazoPassou: false, publicadoYT: false, criadoDia: "2026-11-28", ...x });
const com = (l: EstadoLongo): EstadoAgenda => ({ ...vazio, longos: [l] });
const tipos = (s: ReturnType<typeof agendaDaSemana>) => Object.values(s).map((d) => d.map((i) => i.tipo + (i.n ? i.n : "")).join(","));

// Semana B (29/11)
assert.deepEqual(tipos(agendaDaSemana("2026-11-29", { dia: "2026-11-29", hora: 8 }, cal, q, vazio)), ["subir_resumo", "corte_resumo1", "corte_resumo2", "corte_resumo3", "quente", "corte_resumo4", "aprovar_resumo,quente"]);
// Semana A (06/12)
assert.deepEqual(tipos(agendaDaSemana("2026-12-06", { dia: "2026-12-06", hora: 8 }, cal, q, vazio)), ["subir_resumo", "corte_resumo1", "corte_resumo2", "aprovar_lista,corte_resumo3", "subir_lista,corte_lista1", "corte_lista2", "aprovar_resumo,corte_lista3"]);
// Prazo perdido aparece mesmo na segunda
const perdido = agendaDeHoje({ dia: "2026-11-30", hora: 10 }, cal, q, com(resumo({ prazoPassou: true })));
assert.equal(perdido.voce[0].situacao, "atrasado");
assert.equal(perdido.voce[0].tipo, "aprovar_resumo");
// Subir no YouTube
const dom = (hora: number, x: Partial<EstadoLongo>) => agendaDaSemana("2026-11-29", { dia: "2026-11-29", hora }, cal, q, com(resumo({ status: "pronto", ...x })))["2026-11-29"][0].situacao;
assert.equal(dom(10, {}), "agendado");
assert.equal(dom(11, {}), "agora");
assert.equal(dom(11, { publicadoYT: true }), "feito");
// Domingo antes das 9h ainda dá tempo de aprovar
assert.equal(agendaDeHoje({ dia: "2026-11-29", hora: 8 }, cal, q, com(resumo({}))).voce[0].situacao, "agora");
// Rascunho de sábado
const sab = (hora: number) => agendaDaSemana("2026-11-29", { dia: "2026-12-05", hora }, cal, q, vazio)["2026-12-05"].find((i) => i.tipo === "aprovar_resumo")!.situacao;
assert.equal(sab(2), "agendado");
assert.equal(sab(5), "falhou");
// Próxima tarefa na quinta sem pendência
const quinta = agendaDeHoje({ dia: "2026-12-03", hora: 14 }, cal, q, vazio);
assert.equal(quinta.voce.length, 0);
assert.equal(quinta.proximo?.tipo, "aprovar_resumo");
assert.equal(quinta.proximo?.dia, "2026-12-05");
// Corte remarcado fica no dia do banco
const remarcado = agendaDaSemana("2026-11-29", { dia: "2026-11-29", hora: 12 }, cal, q, { ...com(resumo({ status: "pronto" })), cortes: [{ longoId: 1, bloco: 0, status: "pronto", publicaDia: "2026-12-04", saiu: false }] });
assert.ok(remarcado["2026-12-04"].some((i) => i.tipo === "corte_resumo" && i.n === 1));
console.log("agenda: ok");
