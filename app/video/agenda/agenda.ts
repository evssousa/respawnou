// NÚCLEO (copiar igual para outro site)
// Agenda dos vídeos (docs/agenda-videos-v2.md): o que o calendário pede em cada dia e o que sai sozinho. Puro: calendário,
// relógio e estado do banco entram por parâmetro. Datas "AAAA-MM-DD" e horas de Brasília. As tarefas do dono (com texto,
// ajustes e as que ele cria) são montadas em tarefas.ts a partir destes itens.
import { domingoDe, ehSemanaA, somarDias, type CalendarioLongo } from "../longo/calendario";

export type Quem = "voce" | "auto";
/** `espera` = tarefa do dono que depende do robô (rascunho ainda não chegou, vídeo montando); `agendado` = só o que sai sozinho. */
export type Situacao = "feito" | "agora" | "atrasado" | "agendado" | "espera" | "falhou" | "sem";
export type Tipo =
  | "aprovar_resumo" | "subir_resumo" | "aprovar_lista" | "subir_lista"
  | "cortes_resumo" | "cortes_lista" | "aprovar_corte" | "rascunho_resumo" | "rascunho_lista"
  | "corte_resumo" | "corte_lista" | "quente" | "tiktok_inbox";
/** Dados reais do vídeo para os textos ("Resumo #12", "7 notícias de 13/12 a 19/12"). */
export interface InfoItem { edicao?: number; itens?: number; ini?: string; fim?: string; progresso?: string; minutos?: number; bloco?: number; longo?: "resumo" | "lista" }
export interface ItemAgenda {
  tipo: Tipo;
  /** Estável: `<tipo>:<dia do calendário>` (corte: `aprovar_corte:<longoId>:<bloco>`). Liga os ajustes do dono à tarefa. */
  chave: string;
  dia: string;
  hora: number;
  minutoSugerido: number;
  quem: Quem;
  situacao: Situacao;
  detalhe: string;
  info: InfoItem;
  longoId?: number;
  /** Número do corte ou quantidade no TikTok. */
  n?: number;
}
export interface EstadoLongo {
  id: number; tipo: "resumo" | "lista"; status: string; prazoPassou: boolean; publicadoYT: boolean; criadoDia: string;
  edicao?: number; itens?: number; periodoIni?: string; periodoFim?: string; progresso?: string; duracaoS?: number;
  /** Já existe corte vertical deste vídeo. */
  temCortes?: boolean;
}
export interface EstadoCorte { longoId: number; bloco: number; status: string; publicaDia: string | null; saiu: boolean }
export interface EstadoAgenda {
  /** Longos não descartados criados de (domingo - 11) a (domingo + 13). */
  longos: EstadoLongo[];
  cortes: EstadoCorte[];
  /** Dias em que saiu notícia quente. */
  quentes: string[];
  tiktokInbox: number;
}
export interface RegraQuente { ligado: boolean; dias: number[]; soSemanaB: boolean; inicioHora: number; visitas: number }
type Agora = { dia: string; hora: number };

const h = (hora: number) => `${hora}h`;
const passou = (agora: Agora, dia: string, hora: number) => agora.dia > dia || (agora.dia === dia && agora.hora >= hora);
const infoDe = (l?: EstadoLongo): InfoItem => (l ? { edicao: l.edicao, itens: l.itens, ini: l.periodoIni, fim: l.periodoFim, progresso: l.progresso, minutos: l.duracaoS ? Math.max(1, Math.round(l.duracaoS / 60)) : undefined, longo: l.tipo } : {});
const item = (i: Omit<ItemAgenda, "chave" | "minutoSugerido"> & { chave?: string; minutoSugerido?: number }): ItemAgenda => ({ ...i, chave: i.chave ?? `${i.tipo}:${i.dia}`, minutoSugerido: i.minutoSugerido ?? i.hora * 60 });

function aprovar(tipo: "resumo" | "lista", dia: string, l: EstadoLongo | undefined, agora: Agora, cal: CalendarioLongo): ItemAgenda {
  const hora = tipo === "resumo" ? cal.resumo.criarHora : cal.lista.criarHora;
  const base = { tipo: `aprovar_${tipo}` as Tipo, dia, hora, quem: "voce" as const, longoId: l?.id, info: infoDe(l) };
  const r = (situacao: Situacao, detalhe: string): ItemAgenda => item({ ...base, situacao, detalhe });
  if (!l) return passou(agora, dia, hora + 1) ? r("falhou", "O rascunho não foi criado. Crie à mão.") : r("espera", `O rascunho chega às ${h(hora)}.`);
  if (l.status === "aguardando") {
    if (l.prazoPassou) return r("atrasado", "Passou do prazo. Ainda dá para aprovar à mão.");
    return r("agora", tipo === "resumo" ? `Rascunho pronto: revise e aprove até domingo ${h(cal.resumo.prazoHora)}.` : "Rascunho pronto: revise e aprove hoje.");
  }
  if (l.status === "falhou") return r("falhou", "Deu erro. Abra para tentar de novo.");
  return r("feito", l.status === "pronto" ? "Aprovado e montado." : "Aprovado. Montando o vídeo.");
}

function subir(tipo: "resumo" | "lista", dia: string, l: EstadoLongo | undefined, agora: Agora, cal: CalendarioLongo): ItemAgenda {
  const hora = tipo === "resumo" ? cal.resumo.publicarHora : cal.lista.publicarHora;
  const base = { tipo: `subir_${tipo}` as Tipo, dia, hora, quem: "voce" as const, longoId: l?.id, info: infoDe(l) };
  const r = (situacao: Situacao, detalhe: string): ItemAgenda => item({ ...base, situacao, detalhe });
  const futuro = agora.dia < dia;
  if (!l) return futuro ? r("espera", "Depois de aprovado e montado.") : r("sem", "Não houve vídeo nesta semana.");
  if (l.publicadoYT) return r("feito", "No YouTube ✓");
  if (l.status === "falhou") return r("falhou", "A montagem falhou. Abra para tentar de novo.");
  if (l.status === "aguardando") {
    if (futuro) return r("espera", "Depois de aprovado e montado.");
    // No dia de publicar, o que falta é aprovar.
    const prazo = tipo === "resumo" ? cal.resumo.prazoHora : 24;
    const atrasou = l.prazoPassou || passou(agora, dia, prazo);
    return item({ ...base, tipo: `aprovar_${tipo}`, situacao: atrasou ? "atrasado" : "agora", detalhe: atrasou ? "Ainda não foi aprovado e o prazo passou." : `Falta aprovar até ${h(prazo)}.` });
  }
  if (l.status !== "pronto") return r("espera", "Montando o vídeo…");
  if (!passou(agora, dia, hora)) return r("espera", `Pronto. Suba ${agora.dia === dia ? "" : "no dia "}às ${h(hora)}.`);
  return r(agora.dia > dia ? "atrasado" : "agora", "Pronto para subir no YouTube.");
}

/** O robô cria o rascunho sozinho (aparece em "Sai sozinho"; se falhar, o item de aprovação mostra o erro). */
function rascunho(tipo: "resumo" | "lista", dia: string, hora: number, agora: Agora): ItemAgenda {
  const feito = passou(agora, dia, hora + 1);
  return item({ tipo: `rascunho_${tipo}` as Tipo, dia, hora, quem: "auto", situacao: feito ? "feito" : "agendado", detalhe: feito ? "Rascunho criado." : `Chega às ${h(hora)}.`, info: {} });
}

/** Lembrete opcional: gerar os vídeos curtos de um longo que já ficou pronto (o botão fica no passo Publicar). */
function lembreteCortes(tipo: "resumo" | "lista", dia: string, l: EstadoLongo | undefined, agora: Agora, cal: CalendarioLongo): ItemAgenda[] {
  if (!l || l.status !== "pronto") return [];
  const hora = (tipo === "resumo" ? cal.resumo.publicarHora : cal.lista.publicarHora) + 1;
  const situacao: Situacao = l.temCortes ? "feito" : passou(agora, dia, hora) ? "agora" : "espera";
  return [item({ tipo: `cortes_${tipo}` as Tipo, dia, hora, quem: "voce", situacao, detalhe: l.temCortes ? "Os vídeos curtos já foram criados." : "Opcional: criar os vídeos curtos.", longoId: l.id, info: infoDe(l) })];
}

/** Cortes que existem no banco (os que não existem não aparecem). Aguardando aprovação é do dono; o resto sai sozinho. */
function cortesDo(tipo: "resumo" | "lista", publicacao: string, l: EstadoLongo | undefined, agora: Agora, cal: CalendarioLongo, e: EstadoAgenda): ItemAgenda[] {
  if (!l) return [];
  return e.cortes
    .filter((c) => c.longoId === l.id)
    .sort((a, b) => a.bloco - b.bloco)
    .map((c, k) => {
      const dia = c.publicaDia ?? publicacao;
      const n = k + 1;
      const base = { dia, hora: cal.cortes.hora, longoId: l.id, n, info: { ...infoDe(l), bloco: n } };
      if (c.status === "aguardando") return item({ ...base, tipo: "aprovar_corte", chave: `aprovar_corte:${l.id}:${c.bloco}`, quem: "voce", situacao: agora.dia > dia ? "atrasado" : "agora", detalhe: "Esperando sua aprovação." });
      const r = (situacao: Situacao, detalhe: string) => item({ ...base, tipo: `corte_${tipo}` as Tipo, chave: `corte_${tipo}:${l.id}:${c.bloco}`, quem: "auto", situacao, detalhe });
      if (c.saiu) return r("feito", "Liberado para as redes.");
      if (c.status === "falhou") return r("falhou", "A montagem deste corte falhou.");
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
  itens.push(subir("resumo", pub, atual, agora, cal), ...lembreteCortes("resumo", pub, atual, agora, cal), ...cortesDo("resumo", pub, atual, agora, cal, e));
  itens.push(aprovar("resumo", diaDe(cal.resumo.criarDia), ultimo("resumo", diaDe(3), diaDe(6)), agora, cal));
  itens.push(rascunho("resumo", diaDe(cal.resumo.criarDia), cal.resumo.criarHora, agora));

  if (semanaA) {
    const lista = ultimo("lista", domingo, diaDe(6));
    const quinta = diaDe(cal.lista.publicarDia);
    itens.push(aprovar("lista", diaDe(cal.lista.criarDia), lista, agora, cal), rascunho("lista", diaDe(cal.lista.criarDia), cal.lista.criarHora, agora));
    const s = subir("lista", quinta, lista, agora, cal);
    // Lista por aprovar já aparece no item de aprovação: não repete.
    if (!s.tipo.startsWith("aprovar")) itens.push(s);
    itens.push(...lembreteCortes("lista", quinta, lista, agora, cal), ...cortesDo("lista", quinta, lista, agora, cal, e));
  }

  if (quente.ligado && !(quente.soSemanaB && semanaA))
    for (const ds of quente.dias) {
      const dia = diaDe(ds);
      const saiu = e.quentes.includes(dia);
      itens.push(item({
        tipo: "quente", dia, hora: quente.inicioHora, quem: "auto", info: {},
        situacao: saiu ? "feito" : agora.dia > dia ? "sem" : "agendado",
        detalhe: saiu ? "Saiu uma notícia quente." : agora.dia > dia ? `Nenhuma notícia passou de ${quente.visitas} visitas.` : "Sai sozinha se uma notícia bombar, sem revisão.",
      }));
    }

  return Object.fromEntries(dias.map((d) => [d, itens.filter((i) => i.dia === d).sort((a, b) => a.minutoSugerido - b.minutoSugerido)]));
}

/** Itens de 3 semanas (anterior, a do dia e a seguinte), para montar ajustes que movem tarefas entre semanas. */
export function agendaDeTresSemanas(domingo: string, agora: Agora, cal: CalendarioLongo, quente: RegraQuente, e: EstadoAgenda): ItemAgenda[] {
  return [-7, 0, 7].flatMap((d) => Object.values(agendaDaSemana(somarDias(domingo, d), agora, cal, quente, e)).flat());
}

export { domingoDe };
