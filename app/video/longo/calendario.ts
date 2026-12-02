// NÚCLEO (copiar igual para outro site; o horário e os dias ficam em MARCA.video.longo.calendario)
// Calendário automático do vídeo longo (docs/video-horizontal.md, VH12, Decisão 10), puro e com o relógio injetado:
// quando criar o Resumo e a Lista, o prazo de aprovação e a data de saída de cada corte vertical. Datas "AAAA-MM-DD" de Brasília.

export interface CalendarioLongo {
  /** Semana A (com Lista) = semanas pares ou ímpares, contadas pelo domingo que as começa. */
  semanasA: "pares" | "impares";
  /** Dia da semana: 0 = domingo … 6 = sábado. Horas de Brasília. */
  resumo: { criarDia: number; criarHora: number; prazoDia: number; prazoHora: number; publicarDia: number; publicarHora: number };
  lista: { criarDia: number; criarHora: number; publicarDia: number; publicarHora: number };
  /** Cortes: dias depois da publicação do longo (0 = o mesmo dia) e a hora a partir da qual podem sair. */
  cortes: { resumoA: number[]; resumoB: number[]; lista: number[]; hora: number };
}

const UM_DIA = 86_400_000;
const data = (dia: string) => new Date(`${dia}T12:00:00Z`);
const texto = (d: Date) => d.toISOString().slice(0, 10);
export const somarDias = (dia: string, n: number) => texto(new Date(data(dia).getTime() + n * UM_DIA));
/** 0 = domingo … 6 = sábado. */
export const diaDaSemana = (dia: string) => data(dia).getUTCDay();
/** Domingo que começa a semana do dia. */
export const domingoDe = (dia: string) => somarDias(dia, -diaDaSemana(dia));
/** Semana A (com Artigo-lista)? Contada pelo número de semanas desde 1970 do domingo que a começa. */
export function ehSemanaA(dia: string, cal: Pick<CalendarioLongo, "semanasA">): boolean {
  const n = Math.round((data(domingoDe(dia)).getTime() - data("1970-01-04").getTime()) / (7 * UM_DIA));
  return (n % 2 === 0) === (cal.semanasA === "pares");
}
/** O próximo dia (a partir de `dia`, inclusive) que cai no dia da semana `ds`. */
export const proximoDia = (dia: string, ds: number) => somarDias(dia, (ds - diaDaSemana(dia) + 7) % 7);

export type TarefaCalendario = "criar_resumo" | "criar_lista" | "prazo_resumo";

/**
 * O que o robô deve fazer agora (roda a cada coleta; a repetição é barrada no banco: "já existe o desta semana").
 * Cada tarefa vale do horário até o fim daquele dia (se o robô perdeu a hora exata, ainda faz no mesmo dia).
 */
export function tarefasDoCalendario(agora: { dia: string; hora: number }, cal: CalendarioLongo): TarefaCalendario[] {
  const ds = diaDaSemana(agora.dia);
  const out: TarefaCalendario[] = [];
  if (ds === cal.resumo.criarDia && agora.hora >= cal.resumo.criarHora) out.push("criar_resumo");
  // A Lista é da semana A da PUBLICAÇÃO (a quinta logo depois da criação).
  if (ds === cal.lista.criarDia && agora.hora >= cal.lista.criarHora && ehSemanaA(proximoDia(agora.dia, cal.lista.publicarDia), cal)) out.push("criar_lista");
  if (ds === cal.resumo.prazoDia && agora.hora >= cal.resumo.prazoHora) out.push("prazo_resumo");
  return out;
}

/** Dia de publicação de um longo que ficou pronto em `prontoEm`: o próximo domingo (Resumo) ou a próxima quinta (Lista). */
export const diaDePublicacao = (tipo: "resumo" | "lista", prontoEm: string, cal: CalendarioLongo) => proximoDia(prontoEm, tipo === "resumo" ? cal.resumo.publicarDia : cal.lista.publicarDia);

/** Quantos cortes o longo ganha: 3 (Resumo na semana A, Lista) ou 4 (Resumo na semana B, que tem a sexta livre). */
export function quantosCortes(tipo: "resumo" | "lista", publicacao: string, cal: CalendarioLongo): number {
  if (tipo === "lista") return cal.cortes.lista.length;
  return (ehSemanaA(publicacao, cal) ? cal.cortes.resumoA : cal.cortes.resumoB).length;
}

/**
 * Dia de saída de cada corte (na ordem dos cortes: #1, #2, #3…). Dia que já passou (o longo ficou pronto atrasado) vira
 * hoje, amanhã… sem dois no mesmo dia.
 */
export function agendaDosCortes(tipo: "resumo" | "lista", publicacao: string, n: number, hoje: string, cal: CalendarioLongo): string[] {
  const offs = tipo === "lista" ? cal.cortes.lista : ehSemanaA(publicacao, cal) ? cal.cortes.resumoA : cal.cortes.resumoB;
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    let d = somarDias(publicacao, offs[k] ?? (offs[offs.length - 1] ?? 0) + (k - offs.length + 1));
    const ultimo = out[out.length - 1];
    if (d < hoje) d = hoje;
    if (ultimo && d <= ultimo) d = somarDias(ultimo, 1);
    out.push(d);
  }
  return out;
}

/** "2026-12-07" + hora 12 de Brasília → Date (UTC). */
export const instanteBR = (dia: string, hora: number) => new Date(`${dia}T${String(hora).padStart(2, "0")}:00:00-03:00`);

/** A semana planejada (domingo a sábado) que o calendário produz: para conferir com a tabela da Decisão 10. */
export function semanaPlanejada(domingo: string, cal: CalendarioLongo): Record<number, string[]> {
  const out: Record<number, string[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  const pub = proximoDia(domingo, cal.resumo.publicarDia);
  out[diaDaSemana(pub)].push("resumo");
  agendaDosCortes("resumo", pub, quantosCortes("resumo", pub, cal), pub, cal).forEach((d, k) => out[diaDaSemana(d)].push(`corte ${k + 1} do resumo`));
  const quinta = proximoDia(domingo, cal.lista.publicarDia);
  // A Lista nasce na véspera (criarDia) da semana A.
  const criacao = somarDias(quinta, -((cal.lista.publicarDia - cal.lista.criarDia + 7) % 7));
  if (tarefasDoCalendario({ dia: criacao, hora: 23 }, cal).includes("criar_lista")) {
    out[diaDaSemana(quinta)].push("lista");
    agendaDosCortes("lista", quinta, quantosCortes("lista", quinta, cal), quinta, cal).forEach((d, k) => out[diaDaSemana(d)].push(`corte ${k + 1} da lista`));
  }
  return out;
}

/** Aviso gravado no rascunho do Resumo automático que passou do prazo de aprovação (o painel reconhece por igualdade). */
export const AVISO_PRAZO = "Passou do prazo de aprovação (domingo 9h): o Resumo desta semana não sai sozinho. Ainda dá para aprovar à mão.";
