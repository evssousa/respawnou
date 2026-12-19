// Agenda de vídeos: lê o banco (4 consultas fixas, cada uma protegida) e monta a semana com o núcleo (agenda.ts + tarefas.ts).
import { MARCA } from "~/marca";
import { horaBR } from "~/social/core/agenda";
import { query } from "../db";
import { AVISO_PRAZO, domingoDe, ehSemanaA, instanteBR, somarDias } from "../longo/calendario";
import { agendaDeTresSemanas, type EstadoAgenda } from "./agenda";
import { listarSalvas } from "./tarefas.server";
import { diaValido, montarSemana } from "./tarefas";
import { textoDe } from "./textos";

const sql = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");
// O banco guarda UTC; o driver devolve texto "AAAA-MM-DD HH:MM:SS" (dateStrings) ou Date.
const utc = (v: unknown) => (v instanceof Date ? v : new Date(`${String(v).replace(" ", "T").replace(/Z$/, "")}Z`));
const dataTxt = (v: unknown) => (v ? String(v).slice(0, 10) : undefined);

/** `dia` = o dia aberto na tela (padrão: hoje); a semana é a de domingo a sábado que o contém. */
export async function carregarAgenda(dia?: string, agora = new Date()) {
  const cal = MARCA.video.longo.calendario;
  const br = horaBR(agora);
  const aberto = dia && diaValido(dia) ? dia : br.dia;
  const domingo = domingoDe(aberto);
  // O estado vem da semana de HOJE (a que o robô está vivendo); as 3 semanas ao redor do dia aberto usam o mesmo estado.
  const ref = domingoDe(br.dia);
  const base = domingo < ref ? domingo : ref;
  const de = sql(instanteBR(somarDias(base, -11), 0));
  const [longos, jobs, inbox, salvas] = await Promise.all([
    query<Record<string, unknown>>("SELECT id, tipo, status, error, youtube_status, created_at, edicao, periodo_ini, periodo_fim, JSON_LENGTH(itens) AS n_itens, progress, duration_s FROM video_longos WHERE status <> 'descartado' AND created_at >= ?", [de]).catch(() => []),
    query<Record<string, unknown>>(
      "SELECT longo_id, bloco, status, publish_at, serie, created_at FROM video_jobs WHERE status <> 'descartado' AND ((longo_id IS NOT NULL AND created_at >= ?) OR (serie = 'quente' AND created_at >= ?))",
      [de, sql(instanteBR(base, 0))],
    ).catch(() => []),
    query<{ n: number }>("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status = 'inbox'").catch(() => []),
    listarSalvas(somarDias(domingo, -7), somarDias(domingo, 13)),
  ]);
  const comCorte = new Set(jobs.filter((j) => j.longo_id != null).map((j) => Number(j.longo_id)));
  const estado: EstadoAgenda = {
    longos: longos.map((l) => {
      const prog = l.progress ? String(l.progress).split(":").slice(2).join(":") : "";
      return {
        id: Number(l.id),
        tipo: l.tipo === "lista" ? "lista" : "resumo",
        status: String(l.status),
        prazoPassou: l.error === AVISO_PRAZO,
        publicadoYT: l.youtube_status === "publicado",
        criadoDia: horaBR(utc(l.created_at)).dia,
        edicao: l.edicao == null ? undefined : Number(l.edicao),
        itens: l.n_itens == null ? undefined : Number(l.n_itens),
        periodoIni: dataTxt(l.periodo_ini),
        periodoFim: dataTxt(l.periodo_fim),
        progresso: prog || undefined,
        duracaoS: l.duration_s == null ? undefined : Number(l.duration_s),
        temCortes: comCorte.has(Number(l.id)),
      };
    }),
    cortes: jobs
      .filter((j) => j.longo_id != null)
      .map((j) => ({
        longoId: Number(j.longo_id),
        bloco: Number(j.bloco ?? 0),
        status: String(j.status),
        publicaDia: j.publish_at ? horaBR(utc(j.publish_at)).dia : null,
        saiu: j.status === "pronto" && !!j.publish_at && utc(j.publish_at) <= agora,
      })),
    quentes: jobs.filter((j) => j.serie === "quente" && j.status === "pronto").map((j) => horaBR(utc(j.created_at)).dia),
    tiktokInbox: Number(inbox[0]?.n ?? 0),
  };
  const quente = MARCA.video.quente;
  const itens = cal.ligado ? agendaDeTresSemanas(domingo, br, cal, quente, estado) : [];
  const semana = montarSemana(domingo, br, itens, salvas, textoDe, estado.tiktokInbox);
  return {
    hojeDia: br.dia,
    diaAberto: aberto,
    domingo,
    diasDaSemana: Array.from({ length: 7 }, (_, i) => somarDias(domingo, i)),
    semanaA: cal.ligado ? ehSemanaA(domingo, cal) : false,
    calendarioLigado: cal.ligado,
    ...semana,
  };
}
export type Agenda = Awaited<ReturnType<typeof carregarAgenda>>;
