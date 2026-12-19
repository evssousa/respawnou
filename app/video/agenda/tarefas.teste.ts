import assert from "node:assert/strict";
import { MARCA } from "~/marca";
import { agendaDeTresSemanas, type EstadoAgenda, type EstadoLongo } from "./agenda";
import { textoDe } from "./textos";
import { chaveRep, contagemDoDia, montarSemana, validarTarefa, type TarefaSalva } from "./tarefas";

const cal = MARCA.video.longo.calendario;
const q = { ...MARCA.video.quente, ligado: false };
const vazio: EstadoAgenda = { longos: [], cortes: [], quentes: [], tiktokInbox: 0 };
const longo = (x: Partial<EstadoLongo>): EstadoLongo => ({ id: 1, tipo: "resumo", status: "aguardando", prazoPassou: false, publicadoYT: false, criadoDia: "2026-12-12", edicao: 12, itens: 7, periodoIni: "2026-12-13", periodoFim: "2026-12-19", ...x });
const salva = (x: Partial<TarefaSalva>): TarefaSalva => ({ id: 1, origem: "manual", chave: null, diaOriginal: null, titulo: null, nota: null, link: null, dia: null, minuto: null, ordem: 0, feitoEm: null, escondida: false, repete: "nao", repeteAte: null, ...x });
const rodar = (domingo: string, agora: { dia: string; hora: number }, e: EstadoAgenda, salvas: TarefaSalva[], inbox = 0) =>
  montarSemana(domingo, agora, agendaDeTresSemanas(domingo, agora, cal, q, e), salvas, textoDe, inbox);
// Semana de 13 a 19/12 (sábado 19: rascunho do próximo Resumo; o Resumo #12 subiu domingo 13).
const SAB = { dia: "2026-12-19", hora: 10 };
const eAguardando: EstadoAgenda = { ...vazio, longos: [longo({ id: 2, edicao: 13, criadoDia: "2026-12-19", periodoIni: "2026-12-20", periodoFim: "2026-12-26", itens: 7 })] };

// 3. Tarefa manual às 15:00 vem depois da aprovação das 10:00; sem hora vai para o fim.
const s3 = rodar("2026-12-13", SAB, eAguardando, [salva({ id: 5, titulo: "Gravar gameplay", dia: "2026-12-19", minuto: 900 }), salva({ id: 6, titulo: "Revisar roteiros", dia: "2026-12-19" })]);
assert.deepEqual(s3.porDia["2026-12-19"].map((t) => t.titulo), ["Aprovar o Resumo #13", "Gravar gameplay", "Revisar roteiros"]);
// 9. Títulos específicos e detalhe com número de notícias e período.
const ap = s3.porDia["2026-12-19"][0];
assert.equal(ap.situacao, "agora");
assert.match(ap.detalhe, /7 notícias de 20\/12 a 26\/12/);
assert.equal(ap.botao?.link, "/admin/videos/youtube/2");

// 4. Mover "Aprovar o Resumo" de sábado para segunda: some da semana de 13/12, aparece na de 20/12, com aviso do prazo.
const mover = salva({ id: 9, origem: "auto", chave: "aprovar_resumo:2026-12-19", diaOriginal: "2026-12-19", dia: "2026-12-21" });
assert.ok(!rodar("2026-12-13", SAB, eAguardando, [mover]).porDia["2026-12-19"].some((t) => t.chave === "aprovar_resumo:2026-12-19"));
const sem = rodar("2026-12-20", SAB, eAguardando, [mover]);
const movida = sem.porDia["2026-12-21"].find((t) => t.chave === "aprovar_resumo:2026-12-19")!;
assert.equal(movida.movidaDe, "2026-12-19");
assert.ok(movida.avisoPrazo);
assert.equal(movida.editada, true);

// 5. Escondida some da lista e das atrasadas.
const dom = { dia: "2026-12-21", hora: 10 };
const atras = rodar("2026-12-20", dom, eAguardando, []);
assert.ok(atras.atrasadas.some((t) => t.chave === "aprovar_resumo:2026-12-19"));
const esc = rodar("2026-12-20", dom, eAguardando, [salva({ id: 9, origem: "auto", chave: "aprovar_resumo:2026-12-19", diaOriginal: "2026-12-19", escondida: true })]);
assert.ok(!esc.atrasadas.some((t) => t.chave === "aprovar_resumo:2026-12-19"));

// 6. feito à mão x feito pelo banco.
const mao = rodar("2026-12-13", SAB, eAguardando, [salva({ id: 9, origem: "auto", chave: "aprovar_resumo:2026-12-19", diaOriginal: "2026-12-19", feitoEm: "2026-12-19 12:00:00" })]).porDia["2026-12-19"][0];
assert.equal(mao.situacao, "feita");
assert.equal(mao.feitaAMao, true);
assert.equal(mao.feitaPeloBanco, false);
const banco = rodar("2026-12-13", SAB, { ...vazio, longos: [longo({ id: 2, edicao: 13, status: "aprovado", criadoDia: "2026-12-19" })] }, []).porDia["2026-12-19"][0];
assert.equal(banco.situacao, "feita");
assert.equal(banco.feitaPeloBanco, true);
assert.equal(banco.feitaAMao, false);

// 7. Manual de quarta não feita, vista no sábado: atrasada.
const s7 = rodar("2026-12-13", SAB, vazio, [salva({ id: 3, titulo: "Escolher jogo", dia: "2026-12-16" })]);
const a7 = s7.atrasadas.filter((t) => t.origem === "manual");
assert.equal(a7.length, 1);
assert.equal(a7[0].dia, "2026-12-16");
assert.equal(s7.porDia["2026-12-16"][0].situacao, "atrasada");
assert.deepEqual(contagemDoDia(s7.porDia["2026-12-16"].filter((t) => t.origem === "manual")), { pendentes: 1, feitas: 0, atrasada: true });

// 8. Validação.
const v = (e: Parameters<typeof validarTarefa>[0], ctx: Parameters<typeof validarTarefa>[1] = { origem: "manual" }) => validarTarefa(e, ctx);
const campo = (r: ReturnType<typeof v>) => (r.ok ? "ok" : r.campo);
assert.equal(campo(v({ titulo: "ab", dia: "2026-12-19" })), "titulo");
assert.equal(campo(v({ titulo: "Gravar", dia: "2026-12-19", minuto: 1500 })), "minuto");
assert.equal(campo(v({ titulo: "Gravar", dia: "2026-12-19", minuto: "25:00" })), "minuto");
assert.equal(campo(v({ titulo: "Gravar", dia: "2026-12-19", link: "javascript:alert(1)" })), "link");
assert.equal(campo(v({ titulo: "Gravar" })), "dia");
assert.equal(campo(v({ dia: "2026-12-19" }, { origem: "auto", diaOriginal: "2026-12-01" })), "dia");
assert.equal(campo(v({ dia: "2026-12-30" }, { origem: "auto", diaOriginal: "2026-12-19" })), "ok");
assert.equal(campo(v({ titulo: "Gravar", dia: "2026-12-19", minuto: "14:30", link: "/admin/videos", repete: "semanal" })), "ok");
const ok = v({ titulo: "  Gravar  ", dia: "2026-12-19", minuto: "14:30" });
assert.ok(ok.ok && ok.valor.minuto === 870 && ok.valor.titulo === "Gravar");

// 10. Tarefa que se repete toda semana (terça 15h): aparece em todas as terças; concluir uma não conclui as outras.
const rep = salva({ id: 7, titulo: "Gravar gameplay", dia: "2026-12-08", minuto: 900, repete: "semanal" });
const r1 = rodar("2026-12-13", SAB, vazio, [rep, salva({ id: 8, origem: "auto", chave: chaveRep(7, "2026-12-15"), diaOriginal: "2026-12-15", feitoEm: "2026-12-15 20:00:00" })]);
assert.equal(r1.porDia["2026-12-15"][0].situacao, "feita");
const r2 = rodar("2026-12-20", SAB, vazio, [rep]);
assert.equal(r2.porDia["2026-12-22"][0].titulo, "Gravar gameplay");
assert.equal(r2.porDia["2026-12-22"][0].situacao, "pendente");
assert.equal(r2.porDia["2026-12-22"][0].chave, "rep:7:2026-12-22");
const fim = rodar("2026-12-20", SAB, vazio, [{ ...rep, repeteAte: "2026-12-16" }]);
assert.equal(fim.porDia["2026-12-22"].length, 0);

// 11. Caixa de entrada do TikTok: só hoje, sem caixa de marcar.
const tk = rodar("2026-12-13", SAB, vazio, [], 2);
const t11 = tk.porDia["2026-12-19"].find((t) => t.tipo === "tiktok_inbox")!;
assert.equal(t11.titulo, "Publicar 2 vídeos no app do TikTok");
assert.equal(t11.fixa, true);
console.log("tarefas: ok");
