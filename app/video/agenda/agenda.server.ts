// Agenda de vídeos: lê o banco (3 consultas fixas, cada uma protegida) e monta a entrada do núcleo.
import { MARCA } from "~/marca";
import { horaBR } from "~/social/core/agenda";
import { query } from "../db";
import { AVISO_PRAZO, domingoDe, ehSemanaA, instanteBR, somarDias } from "../longo/calendario";
import { agendaDaSemana, agendaDeHoje, type EstadoAgenda } from "./agenda";

const sql = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");
// O banco guarda UTC; o driver pode devolver texto "AAAA-MM-DD HH:MM:SS" ou Date.
const utc = (v: unknown) => (v instanceof Date ? v : new Date(`${String(v).replace(" ", "T").replace(/Z$/, "")}Z`));

export async function carregarAgenda(agora = new Date()) {
  const cal = MARCA.video.longo.calendario;
  if (!cal.ligado) return null;
  const br = horaBR(agora);
  const domingo = domingoDe(br.dia);
  const de = sql(instanteBR(somarDias(domingo, -4), 0));
  const [longos, jobs, inbox] = await Promise.all([
    query<Record<string, unknown>>("SELECT id, tipo, status, error, youtube_status, created_at FROM video_longos WHERE status <> 'descartado' AND created_at >= ?", [de]).catch(() => []),
    query<Record<string, unknown>>(
      "SELECT longo_id, bloco, status, publish_at, serie, created_at FROM video_jobs WHERE status <> 'descartado' AND ((longo_id IS NOT NULL AND created_at >= ?) OR (serie = 'quente' AND created_at >= ?))",
      [de, sql(instanteBR(domingo, 0))],
    ).catch(() => []),
    query<{ n: number }>("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status = 'inbox'").catch(() => []),
  ]);
  const estado: EstadoAgenda = {
    longos: longos.map((l) => ({
      id: Number(l.id),
      tipo: l.tipo === "lista" ? "lista" : "resumo",
      status: String(l.status),
      prazoPassou: l.error === AVISO_PRAZO,
      publicadoYT: l.youtube_status === "publicado",
      criadoDia: horaBR(utc(l.created_at)).dia,
    })),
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
  return {
    hojeDia: br.dia,
    semanaA: ehSemanaA(domingo, cal),
    semana: agendaDaSemana(domingo, br, cal, quente, estado),
    hoje: agendaDeHoje(br, cal, quente, estado),
  };
}
export type Agenda = NonNullable<Awaited<ReturnType<typeof carregarAgenda>>>;
