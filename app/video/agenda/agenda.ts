// NÚCLEO (copiar igual para outro site)
// Agenda dos vídeos (docs/agenda-videos.md): o que é do dono e o que sai sozinho em cada dia. Puro: calendário, relógio e
// estado do banco entram por parâmetro. Datas "AAAA-MM-DD" e horas de Brasília.
import { agendaDosCortes, domingoDe, ehSemanaA, quantosCortes, somarDias, type CalendarioLongo } from "../longo/calendario";

export type Quem = "voce" | "auto";
export type Situacao = "feito" | "agora" | "atrasado" | "agendado" | "falhou" | "sem";
export type Tipo = "aprovar_resumo" | "subir_resumo" | "aprovar_lista" | "subir_lista" | "corte_resumo" | "corte_lista" | "quente" | "tiktok_inbox";
export interface ItemAgenda {
  tipo: Tipo;
  dia: string;
  hora: number;
  quem: Quem;
  situacao: Situacao;
  detalhe: string;
  longoId?: number;
  /** Número do corte ou quantidade no TikTok. */
  n?: number;
}
export interface EstadoLongo { id: number; tipo: "resumo" | "lista"; status: string; prazoPassou: boolean; publicadoYT: boolean; criadoDia: string }
export interface EstadoCorte { longoId: number; bloco: number; status: string; publicaDia: string | null; saiu: boolean }
export interface EstadoAgenda {
  /** Longos não descartados criados de (domingo - 4) a (domingo + 6). */
  longos: EstadoLongo[];
  cortes: EstadoCorte[];
  /** Dias em que saiu notícia quente nesta semana. */
  quentes: string[];
  tiktokInbox: number;
}
export interface RegraQuente { ligado: boolean; dias: number[]; soSemanaB: boolean; inicioHora: number; visitas: number }
type Agora = { dia: string; hora: number };

const h = (hora: number) => `${hora}h`;
const passou = (agora: Agora, dia: string, hora: number) => agora.dia > dia || (agora.dia === dia && agora.hora >= hora);

function aprovar(tipo: "resumo" | "lista", dia: string, l: EstadoLongo | undefined, agora: Agora, cal: CalendarioLongo): ItemAgenda {
  const hora = tipo === "resumo" ? cal.resumo.criarHora : cal.lista.criarHora;
  const base = { tipo: `aprovar_${tipo}` as Tipo, dia, hora, quem: "voce" as const, longoId: l?.id };
  const r = (situacao: Situacao, detalhe: string): ItemAgenda => ({ ...base, situacao, detalhe });
  if (!l) return passou(agora, dia, hora + 1) ? r("falhou", "O rascunho não foi criado. Crie à mão.") : r("agendado", `O rascunho chega às ${h(hora)}.`);
  if (l.status === "aguardando") {
    if (l.prazoPassou) return r("atrasado", "Passou do prazo. Ainda dá para aprovar à mão.");
    return r("agora", tipo === "resumo" ? `Rascunho pronto: revise e aprove até domingo ${h(cal.resumo.prazoHora)}.` : "Rascunho pronto: revise e aprove hoje.");
  }
  if (l.status === "falhou") return r("falhou", "Deu erro. Abra para tentar de novo.");
  return r("feito", l.status === "pronto" ? "Aprovado e montado." : "Aprovado. Montando o vídeo.");
}

function subir(tipo: "resumo" | "lista", dia: string, l: EstadoLongo | undefined, agora: Agora, cal: CalendarioLongo): ItemAgenda {
  const hora = tipo === "resumo" ? cal.resumo.publicarHora : cal.lista.publicarHora;
  const base = { tipo: `subir_${tipo}` as Tipo, dia, hora, quem: "voce" as const, longoId: l?.id };
  const r = (situacao: Situacao, detalhe: string): ItemAgenda => ({ ...base, situacao, detalhe });
  const futuro = agora.dia < dia;
  if (!l) return futuro ? r("agendado", "Depois de aprovado e montado.") : r("sem", "Não houve vídeo nesta semana.");
  if (l.publicadoYT) return r("feito", "No YouTube ✓");
  if (l.status === "falhou") return r("falhou", "A montagem falhou. Abra para tentar de novo.");
  if (l.status === "aguardando") {
    if (futuro) return r("agendado", "Depois de aprovado e montado.");
    // No dia de publicar, o que falta é aprovar.
    const prazo = tipo === "resumo" ? cal.resumo.prazoHora : 24;
    const atrasou = l.prazoPassou || passou(agora, dia, prazo);
    return { ...base, tipo: `aprovar_${tipo}`, situacao: atrasou ? "atrasado" : "agora", detalhe: atrasou ? "Ainda não foi aprovado e o prazo passou." : `Falta aprovar até ${h(prazo)}.` };
  }
  if (l.status !== "pronto") return r("agendado", "Montando o vídeo…");
  if (!passou(agora, dia, hora)) return r("agendado", `Pronto. Suba ${agora.dia === dia ? "" : "no dia "}às ${h(hora)}.`);
  return r(agora.dia > dia ? "atrasado" : "agora", "Pronto para subir no YouTube.");
}

function cortesDo(tipo: "resumo" | "lista", publicacao: string, l: EstadoLongo | undefined, agora: Agora, cal: CalendarioLongo, e: EstadoAgenda): ItemAgenda[] {
  const dias = agendaDosCortes(tipo, publicacao, quantosCortes(tipo, publicacao, cal), publicacao, cal);
  const doLongo = e.cortes.filter((c) => l && c.longoId === l.id).sort((a, b) => a.bloco - b.bloco);
  return dias.map((slot, k) => {
    const c = doLongo[k];
    const dia = c?.publicaDia ?? slot;
    const base = { tipo: `corte_${tipo}` as Tipo, dia, hora: cal.cortes.hora, quem: "auto" as const, longoId: l?.id, n: k + 1 };
    const r = (situacao: Situacao, detalhe: string): ItemAgenda => ({ ...base, situacao, detalhe });
    if (!c) return agora.dia > dia ? r("sem", "Não saiu (o vídeo longo não ficou pronto).") : r("agendado", "Nasce quando o vídeo longo ficar pronto.");
    if (c.saiu) return r("feito", "Liberado para as redes.");
    if (c.status === "falhou") return r("falhou", "A montagem deste corte falhou.");
    if (c.status === "aguardando") return { ...r("agora", "Esperando sua aprovação."), quem: "voce" };
    return r("agendado", `Sai às ${h(cal.cortes.hora)}.`);
  });
}

/** Os itens da semana que começa em `domingo`, por dia (sempre 7 chaves), em ordem de hora. */
export function agendaDaSemana(domingo: string, agora: Agora, cal: CalendarioLongo, quente: RegraQuente, e: EstadoAgenda): Record<string, ItemAgenda[]> {
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(domingo, i));
  const semanaA = ehSemanaA(domingo, cal);
  const ultimo = (tipo: "resumo" | "lista", de: string, ate: string) => e.longos.filter((l) => l.tipo === tipo && l.criadoDia >= de && l.criadoDia <= ate).sort((a, b) => b.id - a.id)[0];
  const diaDe = (ds: number) => somarDias(domingo, ds);
  const itens: ItemAgenda[] = [];

  // Resumo que se publica neste domingo (criado na semana passada) e o rascunho do próximo.
  const pub = diaDe(cal.resumo.publicarDia);
  const atual = ultimo("resumo", somarDias(domingo, -4), somarDias(domingo, 2));
  itens.push(subir("resumo", pub, atual, agora, cal), ...cortesDo("resumo", pub, atual, agora, cal, e));
  itens.push(aprovar("resumo", diaDe(cal.resumo.criarDia), ultimo("resumo", diaDe(3), diaDe(6)), agora, cal));

  if (semanaA) {
    const lista = ultimo("lista", domingo, diaDe(6));
    const quinta = diaDe(cal.lista.publicarDia);
    itens.push(aprovar("lista", diaDe(cal.lista.criarDia), lista, agora, cal));
    const s = subir("lista", quinta, lista, agora, cal);
    // Lista por aprovar já aparece no item de aprovação: não repete.
    if (!s.tipo.startsWith("aprovar")) itens.push(s);
    itens.push(...cortesDo("lista", quinta, lista, agora, cal, e));
  }

  if (quente.ligado && !(quente.soSemanaB && semanaA))
    for (const ds of quente.dias) {
      const dia = diaDe(ds);
      const saiu = e.quentes.includes(dia);
      itens.push({
        tipo: "quente", dia, hora: quente.inicioHora, quem: "auto",
        situacao: saiu ? "feito" : agora.dia > dia ? "sem" : "agendado",
        detalhe: saiu ? "Saiu uma notícia quente." : agora.dia > dia ? `Nenhuma notícia passou de ${quente.visitas} visitas.` : "Sai sozinha se uma notícia bombar, sem revisão.",
      });
    }

  return Object.fromEntries(dias.map((d) => [d, itens.filter((i) => i.dia === d).sort((a, b) => a.hora - b.hora)]));
}

export function agendaDeHoje(agora: Agora, cal: CalendarioLongo, quente: RegraQuente, e: EstadoAgenda): { voce: ItemAgenda[]; auto: ItemAgenda[]; proximo: ItemAgenda | null } {
  const domingo = domingoDe(agora.dia);
  const semana = agendaDaSemana(domingo, agora, cal, quente, e);
  const todos = Object.values(semana).flat();
  const hoje = semana[agora.dia] ?? [];
  // O que é do dono hoje, mais o que ficou para trás nesta semana (para não esquecer).
  const voce = todos.filter((i) => i.quem === "voce" && (i.dia === agora.dia || i.situacao === "agora" || i.situacao === "atrasado"));
  if (e.tiktokInbox > 0) voce.push({ tipo: "tiktok_inbox", dia: agora.dia, hora: 0, quem: "voce", situacao: "agora", detalhe: "Publique no app e marque aqui.", n: e.tiktokInbox });
  const seguintes = agendaDaSemana(somarDias(domingo, 7), agora, cal, quente, e);
  const proximo = [...todos, ...Object.values(seguintes).flat()].find((i) => i.quem === "voce" && i.dia > agora.dia && !voce.includes(i) && i.situacao !== "feito") ?? null;
  return { voce, auto: hoje.filter((i) => i.quem === "auto"), proximo };
}
