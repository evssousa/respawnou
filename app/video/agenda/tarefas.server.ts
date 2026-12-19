// Agenda de vídeos: lê e grava as tarefas do dono e os ajustes (tabela video_agenda_tarefas, migration 027).
import { exec, query } from "../db";
import { chaveRep, type TarefaSalva, type TarefaValida } from "./tarefas";

const d = (v: unknown) => (v ? String(v).slice(0, 10) : null);
const linha = (r: Record<string, unknown>): TarefaSalva => ({
  id: Number(r.id),
  origem: r.origem === "auto" ? "auto" : "manual",
  chave: (r.chave as string | null) ?? null,
  diaOriginal: d(r.dia_original),
  titulo: (r.titulo as string | null) ?? null,
  nota: (r.nota as string | null) ?? null,
  link: (r.link as string | null) ?? null,
  dia: d(r.dia),
  minuto: r.minuto == null ? null : Number(r.minuto),
  ordem: Number(r.ordem ?? 0),
  feitoEm: (r.feito_em as string | null) ?? null,
  escondida: Number(r.escondida) === 1,
  repete: r.repete === "semanal" ? "semanal" : "nao",
  repeteAte: d(r.repete_ate),
});

/** Tarefas e ajustes que tocam o período. Tabela ausente ou erro = agenda sem ajustes (nunca derruba o Painel). */
export async function listarSalvas(de: string, ate: string): Promise<TarefaSalva[]> {
  const rows = await query<Record<string, unknown>>(
    `SELECT id, origem, chave, dia_original, titulo, nota, link, dia, minuto, ordem, feito_em, escondida, repete, repete_ate
       FROM video_agenda_tarefas
      WHERE (origem = 'manual' AND ((repete = 'nao' AND dia BETWEEN ? AND ?) OR (repete = 'semanal' AND dia <= ? AND (repete_ate IS NULL OR repete_ate >= ?))))
         OR (origem = 'auto' AND ((dia_original BETWEEN ? AND ?) OR (dia BETWEEN ? AND ?)))`,
    [de, ate, ate, de, de, ate, de, ate],
  ).catch(() => []);
  return rows.map(linha);
}

export async function criarTarefa(v: TarefaValida) {
  await exec("INSERT INTO video_agenda_tarefas (origem, titulo, nota, link, dia, minuto, repete, repete_ate) VALUES ('manual', ?, ?, ?, ?, ?, ?, ?)", [v.titulo, v.nota, v.link, v.dia, v.minuto, v.repete, v.repeteAte]);
}

/** Edita a tarefa do dono (ou a base de uma que se repete: vale para todas as semanas). */
export async function editarTarefa(id: number, v: TarefaValida) {
  await exec("UPDATE video_agenda_tarefas SET titulo = ?, nota = ?, link = ?, dia = COALESCE(?, dia), minuto = ?, repete = ?, repete_ate = ? WHERE id = ? AND origem = 'manual'", [v.titulo, v.nota, v.link, v.dia, v.minuto, v.repete, v.repeteAte, id]);
}

export async function apagarTarefa(id: number) {
  await exec("DELETE FROM video_agenda_tarefas WHERE id = ? AND origem = 'manual'", [id]);
  await exec("DELETE FROM video_agenda_tarefas WHERE origem = 'auto' AND chave LIKE ?", [`rep:${id}:%`]);
}

/** Cria/atualiza a linha de ajuste de uma tarefa do calendário (ou de uma ocorrência que se repete). Só mexe nos campos passados. */
export async function ajustar(chave: string, diaOriginal: string, campos: { titulo?: string | null; nota?: string | null; dia?: string | null; minuto?: number | null; feito?: boolean; escondida?: boolean }) {
  await exec("INSERT INTO video_agenda_tarefas (origem, chave, dia_original) VALUES ('auto', ?, ?) ON DUPLICATE KEY UPDATE chave = chave", [chave, diaOriginal]);
  const set: string[] = [];
  const p: unknown[] = [];
  if ("titulo" in campos) { set.push("titulo = ?"); p.push(campos.titulo ?? null); }
  if ("nota" in campos) { set.push("nota = ?"); p.push(campos.nota ?? null); }
  if ("dia" in campos) { set.push("dia = ?"); p.push(campos.dia ?? null); }
  if ("minuto" in campos) { set.push("minuto = ?"); p.push(campos.minuto ?? null); }
  if ("feito" in campos) set.push(campos.feito ? "feito_em = UTC_TIMESTAMP()" : "feito_em = NULL");
  if ("escondida" in campos) { set.push("escondida = ?"); p.push(campos.escondida ? 1 : 0); }
  if (set.length) await exec(`UPDATE video_agenda_tarefas SET ${set.join(", ")} WHERE origem = 'auto' AND chave = ?`, [...p, chave]);
}

/** "Voltar ao original": apaga o ajuste da tarefa do calendário. */
export async function restaurar(chave: string) {
  await exec("DELETE FROM video_agenda_tarefas WHERE origem = 'auto' AND chave = ?", [chave]);
}

/** Muda o dia (e, se vier, a hora) de uma tarefa manual que não se repete. */
export async function moverManual(id: number, dia: string, minuto: number | null) {
  await exec("UPDATE video_agenda_tarefas SET dia = ?, minuto = COALESCE(?, minuto) WHERE id = ? AND origem = 'manual'", [dia, minuto, id]);
}

/** Marca/desmarca uma tarefa manual que não se repete. */
export async function concluirManual(id: number, feito: boolean) {
  await exec(`UPDATE video_agenda_tarefas SET feito_em = ${feito ? "UTC_TIMESTAMP()" : "NULL"} WHERE id = ? AND origem = 'manual'`, [id]);
}

export { chaveRep };
