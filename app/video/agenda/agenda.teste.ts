import assert from "node:assert/strict";
import { MARCA } from "~/marca";
import { agendaDaSemana, type EstadoAgenda, type EstadoLongo } from "./agenda";

const cal = MARCA.video.longo.calendario;
const q = { ...MARCA.video.quente, ligado: true }; // o teste cobre a regra mesmo com a função desligada no site
const vazio: EstadoAgenda = { longos: [], cortes: [], quentes: [], tiktokInbox: 0 };
const resumo = (x: Partial<EstadoLongo>): EstadoLongo => ({ id: 1, tipo: "resumo", status: "aguardando", prazoPassou: false, publicadoYT: false, criadoDia: "2026-11-28", edicao: 12, itens: 7, periodoIni: "2026-11-22", periodoFim: "2026-11-28", ...x });
const com = (l: EstadoLongo): EstadoAgenda => ({ ...vazio, longos: [l] });
const tipos = (s: ReturnType<typeof agendaDaSemana>) => Object.values(s).map((d) => d.map((i) => i.tipo + (i.n ?? "")).join(","));
const semana = (dom: string, agora: { dia: string; hora: number }, e: EstadoAgenda) => agendaDaSemana(dom, agora, cal, q, e);

// 1. Semana B (29/11) e semana A (06/12) sem nada no banco: nenhum corte fantasma, só rascunhos do robô e tarefas do dono.
assert.deepEqual(tipos(semana("2026-11-29", { dia: "2026-11-29", hora: 8 }, vazio)), ["subir_resumo", "", "", "", "quente", "", "aprovar_resumo,rascunho_resumo,quente"]);
assert.deepEqual(tipos(semana("2026-12-06", { dia: "2026-12-06", hora: 8 }, vazio)), ["subir_resumo", "", "", "aprovar_lista,rascunho_lista", "subir_lista", "", "aprovar_resumo,rascunho_resumo"]);

// 2. Resumo pronto sem cortes: lembrete opcional no domingo; com corte no banco: lembrete feito e o corte aparece.
const dom = (agora: { dia: string; hora: number }, e: EstadoAgenda) => semana("2026-11-29", agora, e)["2026-11-29"];
const pronto = resumo({ status: "pronto" });
assert.equal(dom({ dia: "2026-11-29", hora: 12 }, com(pronto)).find((i) => i.tipo === "cortes_resumo")!.situacao, "agora");
assert.equal(dom({ dia: "2026-11-29", hora: 9 }, com(pronto)).find((i) => i.tipo === "cortes_resumo")!.situacao, "espera");
const comCorte: EstadoAgenda = { ...com({ ...pronto, temCortes: true }), cortes: [{ longoId: 1, bloco: 0, status: "pronto", publicaDia: "2026-12-04", saiu: false }] };
assert.equal(dom({ dia: "2026-11-29", hora: 11 }, comCorte).find((i) => i.tipo === "cortes_resumo")!.situacao, "feito");
assert.ok(semana("2026-11-29", { dia: "2026-11-29", hora: 12 }, comCorte)["2026-12-04"].some((i) => i.tipo === "corte_resumo" && i.n === 1 && i.quem === "auto"));
// Corte esperando aprovação é do dono.
const aguardando: EstadoAgenda = { ...com(pronto), cortes: [{ longoId: 1, bloco: 1, status: "aguardando", publicaDia: "2026-12-02", saiu: false }] };
const ac = semana("2026-11-29", { dia: "2026-12-01", hora: 9 }, aguardando)["2026-12-02"].find((i) => i.tipo === "aprovar_corte")!;
assert.equal(ac.quem, "voce");
assert.equal(ac.chave, "aprovar_corte:1:1");

// 3. Subir no YouTube
const sub = (hora: number, x: Partial<EstadoLongo>) => dom({ dia: "2026-11-29", hora }, com(resumo({ status: "pronto", ...x }))).find((i) => i.tipo === "subir_resumo")!.situacao;
assert.equal(sub(10, {}), "espera");
assert.equal(sub(11, {}), "agora");
assert.equal(sub(11, { publicadoYT: true }), "feito");

// 4. Domingo antes das 9h ainda dá tempo de aprovar; prazo perdido vira atrasado
assert.equal(dom({ dia: "2026-11-29", hora: 8 }, com(resumo({}))).find((i) => i.tipo === "aprovar_resumo")!.situacao, "agora");
assert.equal(dom({ dia: "2026-11-30", hora: 10 }, com(resumo({ prazoPassou: true }))).find((i) => i.tipo === "aprovar_resumo")!.situacao, "atrasado");

// 5. Rascunho de sábado: espera cedo, falhou se passou de 04:00 sem rascunho
const sab = (hora: number) => semana("2026-11-29", { dia: "2026-12-05", hora }, vazio)["2026-12-05"].find((i) => i.tipo === "aprovar_resumo")!.situacao;
assert.equal(sab(2), "espera");
assert.equal(sab(5), "falhou");

// 6. Chave e dados reais do vídeo
const ap = dom({ dia: "2026-11-29", hora: 8 }, com(resumo({}))).find((i) => i.tipo === "aprovar_resumo")!;
assert.equal(ap.chave, `aprovar_resumo:${ap.dia}`);
assert.equal(ap.info.edicao, 12);
console.log("agenda: ok");
