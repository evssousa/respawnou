// NÚCLEO (copiar igual para outro site; dias e horas em MARCA.video.longo.calendario)
// Calendário automático do vídeo longo (docs/video-horizontal.md, VH12): o robô (a cada coleta) cria o rascunho do Resumo no
// sábado e o da Lista na quarta da semana A, e marca o Resumo que passou do prazo de aprovação. Nada é montado nem publicado
// sem o dono aprovar. Falha aqui nunca derruba a coleta.
import { horaBR } from "~/social/core/agenda";
import { MARCA } from "~/marca";
import { exec, hasDatabase, query } from "../db";
import { tarefasDoCalendario } from "./calendario";
import { criarLista, criarLongo } from "./fila-longo.server";
import { periodoDaSemana } from "./selecao";
import { listaMaisLida } from "./site.server";

export const AVISO_PRAZO = "Passou do prazo de aprovação (domingo 9h): o Resumo desta semana não sai sozinho. Ainda dá para aprovar à mão.";

export async function rodarCalendarioLongo(agora = new Date()): Promise<string[]> {
  const cal = MARCA.video.longo.calendario;
  if (!cal.ligado || !hasDatabase()) return [];
  const feito: string[] = [];
  const br = horaBR(agora);
  for (const t of tarefasDoCalendario(br, cal)) {
    try {
      if (t === "criar_resumo") {
        const periodo = periodoDaSemana(br.dia);
        const [ja] = await query<{ id: number }>("SELECT id FROM video_longos WHERE tipo = 'resumo' AND periodo_ini = ? AND status <> 'descartado' LIMIT 1", [periodo.ini]);
        if (ja) continue;
        const r = await criarLongo({ origem: "auto", n: 7, periodo });
        feito.push("erro" in r ? `resumo: ${r.erro}` : `resumo #${r.id} criado`);
      } else if (t === "criar_lista") {
        const [ja] = await query<{ id: number }>("SELECT id FROM video_longos WHERE tipo = 'lista' AND created_at > UTC_TIMESTAMP() - INTERVAL 6 DAY AND status <> 'descartado' LIMIT 1");
        if (ja) continue;
        // Artigos que já viraram Lista nos últimos 90 dias não repetem.
        const usados = await query<{ p: number | null }>("SELECT CAST(JSON_EXTRACT(itens, '$[0].postId') AS UNSIGNED) AS p FROM video_longos WHERE tipo = 'lista' AND created_at > UTC_TIMESTAMP() - INTERVAL 90 DAY");
        const s = await listaMaisLida(14, usados.map((u) => Number(u.p)).filter(Boolean));
        if (!s) {
          feito.push("lista: nenhum artigo-lista com 3+ itens nas 2 semanas");
          continue;
        }
        const r = await criarLista(s.postId, "auto");
        feito.push("erro" in r ? `lista: ${r.erro}` : `lista #${r.id} criada (${s.titulo})`);
      } else if (t === "prazo_resumo") {
        const r = await exec(
          "UPDATE video_longos SET error = ? WHERE tipo = 'resumo' AND origin = 'auto' AND status = 'aguardando' AND error IS NULL AND created_at > UTC_TIMESTAMP() - INTERVAL 2 DAY",
          [AVISO_PRAZO],
        );
        if (r.affected) feito.push("resumo sem aprovação: passou do prazo");
      }
    } catch (e) {
      feito.push(`${t} falhou: ${String((e as Error)?.message ?? e).slice(0, 120)}`);
    }
  }
  for (const f of feito) console.log(`[longo] calendário: ${f}`);
  return feito;
}
