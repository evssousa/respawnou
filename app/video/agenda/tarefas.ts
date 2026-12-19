// NÚCLEO (copiar igual para outro site)
// Tarefas da agenda de vídeos (docs/agenda-videos-v2.md): junta o que o calendário pede ao dono (agenda.ts), as tarefas que ele
// criou e os ajustes que ele fez (mover, editar, esconder, marcar). Puro: relógio, itens, ajustes salvos e textos entram por parâmetro.
import { diaDaSemana, somarDias } from "../longo/calendario";
import type { ItemAgenda, Tipo } from "./agenda";

export interface TarefaSalva {
  id: number;
  origem: "manual" | "auto";
  /** `auto`: chave da tarefa do calendário (`<tipo>:<dia>`) ou de uma ocorrência que se repete (`rep:<id>:<dia>`). */
  chave: string | null;
  diaOriginal: string | null;
  titulo: string | null;
  nota: string | null;
  link: string | null;
  dia: string | null;
  /** Minutos desde 00:00. */
  minuto: number | null;
  ordem: number;
  /** Marcada à mão (UTC). */
  feitoEm: string | null;
  escondida: boolean;
  repete: "nao" | "semanal";
  repeteAte: string | null;
}
export type SituacaoTarefa = "pendente" | "agora" | "atrasada" | "espera" | "falhou" | "feita";
export interface Tarefa {
  /** Tarefa manual (ou a base de uma que se repete). */
  id?: number;
  chave: string;
  origem: "manual" | "auto";
  tipo?: Tipo;
  titulo: string;
  detalhe: string;
  nota?: string;
  dia: string;
  /** Minutos desde 00:00; null = sem hora. */
  minuto: number | null;
  situacao: SituacaoTarefa;
  feitaPeloBanco: boolean;
  feitaAMao: boolean;
  editada: boolean;
  movidaDe?: string;
  botao?: { rotulo: string; link: string };
  passos: string[];
  opcional?: boolean;
  avisoPrazo?: string;
  repete?: boolean;
  repeteAte?: string;
  /** Sem caixa de marcar nem menu (some sozinha quando o banco muda). */
  fixa?: boolean;
  /** Dia do calendário de onde a tarefa saiu (para mover). */
  diaOriginal: string;
}
export interface TextoDaTarefa { titulo: string; detalhe: string; botao?: string; link?: string; passos: string[]; opcional?: boolean }

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const diasEntre = (a: string, b: string) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86_400_000);
export const diaValido = (d: unknown): d is string => typeof d === "string" && DIA.test(d) && somarDias(d, 0) === d;
export const chaveRep = (id: number, dia: string) => `rep:${id}:${dia}`;
export const horaDeMinuto = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export interface EntradaTarefa { titulo?: string; nota?: string; link?: string; dia?: string; minuto?: number | string | null; repete?: string; repeteAte?: string }
export interface TarefaValida { titulo: string | null; nota: string | null; link: string | null; dia: string | null; minuto: number | null; repete: "nao" | "semanal"; repeteAte: string | null }
export type Validacao = { ok: true; valor: TarefaValida } | { ok: false; campo: keyof EntradaTarefa; erro: string };

/** Valida o que o dono digitou. `manual`: título e dia obrigatórios. `auto` (ajuste do calendário): título e dia opcionais, dia a no máximo 14 dias do original. */
export function validarTarefa(e: EntradaTarefa, ctx: { origem: "manual" | "auto"; diaOriginal?: string }): Validacao {
  const err = (campo: keyof EntradaTarefa, erro: string): Validacao => ({ ok: false, campo, erro });
  const titulo = (e.titulo ?? "").trim();
  if (ctx.origem === "manual" && titulo.length < 3) return err("titulo", "Escreva a tarefa com pelo menos 3 letras.");
  if (titulo.length > 160) return err("titulo", "O título passa de 160 letras.");
  if (ctx.origem === "auto" && titulo && titulo.length < 3) return err("titulo", "O título precisa de pelo menos 3 letras.");

  let minuto: number | null = null;
  const m = e.minuto;
  if (typeof m === "string" && m.trim()) {
    const x = /^(\d{1,2}):(\d{2})$/.exec(m.trim());
    if (!x || +x[1] > 23 || +x[2] > 59) return err("minuto", "Hora inválida. Use o formato 14:30.");
    minuto = +x[1] * 60 + +x[2];
  } else if (typeof m === "number") {
    if (!Number.isInteger(m) || m < 0 || m > 1439) return err("minuto", "Hora inválida.");
    minuto = m;
  }

  const nota = (e.nota ?? "").trim();
  if (nota.length > 2000) return err("nota", "A nota passa de 2000 letras.");

  const link = (e.link ?? "").trim();
  if (link && (link.length > 300 || /\s/.test(link) || !(link.startsWith("/admin/") || link === "/admin" || link.startsWith("https://")))) return err("link", "O botão só leva para uma tela do /admin ou um endereço https://.");

  const dia = (e.dia ?? "").trim();
  if (!dia && ctx.origem === "manual") return err("dia", "Escolha o dia.");
  if (dia) {
    if (!diaValido(dia)) return err("dia", "Dia inválido.");
    if (ctx.origem === "auto" && ctx.diaOriginal && Math.abs(diasEntre(ctx.diaOriginal, dia)) > 14) return err("dia", "Só dá para mover até 14 dias do dia original.");
  }

  const repete = e.repete === "semanal" ? "semanal" : "nao";
  if (repete === "semanal" && ctx.origem !== "manual") return err("repete", "Só tarefas suas se repetem.");
  const repeteAte = (e.repeteAte ?? "").trim();
  if (repeteAte && !diaValido(repeteAte)) return err("repeteAte", "Dia final inválido.");
  return { ok: true, valor: { titulo: titulo || null, nota: nota || null, link: link || null, dia: dia || null, minuto, repete, repeteAte: repete === "semanal" && repeteAte ? repeteAte : null } };
}

export function contagemDoDia(tarefas: Tarefa[]): { pendentes: number; feitas: number; atrasada: boolean } {
  return {
    pendentes: tarefas.filter((t) => t.situacao !== "feita").length,
    feitas: tarefas.filter((t) => t.situacao === "feita").length,
    atrasada: tarefas.some((t) => t.situacao === "atrasada" || t.situacao === "falhou"),
  };
}

const ordenar = (a: Tarefa, b: Tarefa) => (a.minuto ?? 99_999) - (b.minuto ?? 99_999) || (a.id ?? 0) - (b.id ?? 0) || a.chave.localeCompare(b.chave);

export interface SaidaSemana { porDia: Record<string, Tarefa[]>; sozinho: ItemAgenda[]; atrasadas: Tarefa[]; proxima: Tarefa | null }

/**
 * A semana que começa em `domingo`. `itens` vêm de 3 semanas (anterior, atual e seguinte) para os ajustes que movem tarefas
 * entre semanas. `salvas` cobre o mesmo período.
 */
export function montarSemana(
  domingo: string,
  agora: { dia: string; hora: number },
  itens: ItemAgenda[],
  salvas: TarefaSalva[],
  textoDe: (i: ItemAgenda) => TextoDaTarefa,
  tiktokInbox = 0,
): SaidaSemana {
  const hoje = agora.dia;
  const ajuste = new Map(salvas.filter((s) => s.origem === "auto" && s.chave).map((s) => [s.chave as string, s]));
  const todas: Tarefa[] = [];

  const situar = (t: Tarefa) => {
    // Não feita e de um dia que já passou: ficou para trás (menos as que esperam o robô).
    if (t.situacao !== "feita" && t.situacao !== "espera" && t.situacao !== "falhou" && t.dia < hoje) t.situacao = "atrasada";
    return t;
  };

  for (const i of itens) {
    if (i.quem !== "voce" || i.situacao === "sem" || i.situacao === "agendado") continue;
    const aj = ajuste.get(i.chave);
    if (aj?.escondida) continue;
    const tx = textoDe(i);
    const feitaPeloBanco = i.situacao === "feito";
    const feitaAMao = !!aj?.feitoEm;
    const dia = aj?.dia ?? i.dia;
    const sit: SituacaoTarefa = feitaPeloBanco || feitaAMao ? "feita" : i.situacao === "atrasado" ? "atrasada" : i.situacao === "agora" ? "agora" : i.situacao === "falhou" ? "falhou" : "espera";
    const moveu = dia !== i.dia;
    todas.push(situar({
      chave: i.chave, origem: "auto", tipo: i.tipo, titulo: aj?.titulo ?? tx.titulo, detalhe: tx.detalhe, nota: aj?.nota ?? undefined,
      dia, minuto: aj?.minuto ?? i.minutoSugerido, situacao: sit, feitaPeloBanco, feitaAMao,
      editada: !!aj && !aj.escondida && (aj.titulo != null || aj.nota != null || aj.dia != null || aj.minuto != null),
      movidaDe: moveu ? i.dia : undefined,
      botao: tx.botao && tx.link ? { rotulo: tx.botao, link: tx.link } : undefined,
      passos: tx.passos, opcional: tx.opcional, diaOriginal: i.dia,
      avisoPrazo: moveu && dia > i.dia && i.tipo === "aprovar_resumo" ? "Atenção: o prazo do robô é domingo 09:00; depois disso ele não sai sozinho." : undefined,
    }));
  }

  // TikTok: o que está na caixa de entrada do app é de hoje, sem ajuste.
  if (tiktokInbox > 0) {
    const fake = { tipo: "tiktok_inbox", chave: `tiktok_inbox:${hoje}`, dia: hoje, hora: 0, minutoSugerido: 0, quem: "voce", situacao: "agora", detalhe: "", info: {}, n: tiktokInbox } as ItemAgenda;
    const tx = textoDe(fake);
    todas.push({ chave: fake.chave, origem: "auto", tipo: "tiktok_inbox", titulo: tx.titulo, detalhe: tx.detalhe, dia: hoje, minuto: null, situacao: "agora", feitaPeloBanco: false, feitaAMao: false, editada: false, botao: tx.botao && tx.link ? { rotulo: tx.botao, link: tx.link } : undefined, passos: tx.passos, fixa: true, diaOriginal: hoje });
  }

  // As tarefas do dono: uma vez, ou toda semana no mesmo dia da semana da primeira.
  const ini = somarDias(domingo, -7);
  const fim = somarDias(domingo, 13);
  for (const s of salvas.filter((x) => x.origem === "manual" && x.dia)) {
    const base = s.dia as string;
    const datas = s.repete === "semanal"
      ? Array.from({ length: 21 }, (_, k) => somarDias(ini, k)).filter((d) => d >= base && diaDaSemana(d) === diaDaSemana(base) && (!s.repeteAte || d <= s.repeteAte))
      : [base];
    for (const d of datas) {
      const rep = s.repete === "semanal";
      const chave = rep ? chaveRep(s.id, d) : `manual:${s.id}`;
      const aj = rep ? ajuste.get(chave) : undefined;
      if (aj?.escondida) continue;
      const dia = aj?.dia ?? d;
      const feitoEm = rep ? aj?.feitoEm : s.feitoEm;
      const nota = aj?.nota ?? s.nota ?? undefined;
      const t: Tarefa = {
        id: s.id, chave, origem: "manual", titulo: aj?.titulo ?? s.titulo ?? "(sem título)", detalhe: "", nota,
        dia, minuto: aj?.minuto ?? s.minuto, situacao: feitoEm ? "feita" : dia === hoje ? "agora" : "pendente",
        feitaPeloBanco: false, feitaAMao: !!feitoEm, editada: false, movidaDe: dia !== d ? d : undefined,
        botao: s.link ? { rotulo: s.link.startsWith("https://") ? "Abrir ↗" : "Abrir", link: s.link } : undefined, passos: [], repete: rep, repeteAte: s.repeteAte ?? undefined, diaOriginal: d,
      };
      if (dia >= ini && dia <= fim) todas.push(situar(t));
    }
  }

  const fimSemana = somarDias(domingo, 6);
  const dias: Record<string, Tarefa[]> = {};
  for (let k = 0; k < 7; k++) dias[somarDias(domingo, k)] = [];
  for (const t of todas) if (t.dia >= domingo && t.dia <= fimSemana) dias[t.dia].push(t);
  for (const d of Object.keys(dias)) dias[d].sort(ordenar);

  const atrasadas = todas.filter((t) => (t.situacao === "atrasada" || t.situacao === "falhou") && t.dia < hoje).sort((a, b) => a.dia.localeCompare(b.dia) || ordenar(a, b));
  const sozinho = itens.filter((i) => i.quem === "auto" && i.situacao !== "sem" && i.dia >= domingo && i.dia <= fimSemana).sort((a, b) => a.dia.localeCompare(b.dia) || a.minutoSugerido - b.minutoSugerido);
  const proxima = todas.filter((t) => t.dia > hoje && t.situacao !== "feita" && t.situacao !== "espera").sort((a, b) => a.dia.localeCompare(b.dia) || ordenar(a, b))[0] ?? null;
  return { porDia: dias, sozinho, atrasadas, proxima };
}
