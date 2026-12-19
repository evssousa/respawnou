// DO SITE: títulos, detalhes, botões e passos da agenda de vídeos (pt-BR). Os passos citam os botões como aparecem nas telas.
import type { ItemAgenda, Tipo } from "./agenda";

export interface TextoTarefa { titulo: string; detalhe: string; botao?: string; link?: string; passos: string[]; opcional?: boolean }

const longo = (id?: number) => (id ? `/admin/videos/youtube/${id}` : "/admin/videos/youtube");
const dm = (d?: string) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "");
const nome = (t: "resumo" | "lista") => (t === "resumo" ? "Resumo" : "Lista");
const com = (t: "resumo" | "lista", e?: number) => (e ? `${nome(t)} #${e}` : t === "resumo" ? "Resumo da semana" : "Lista");

const PASSOS_SUBIR = [
  "No passo Publicar, baixe o MP4 e as 2 miniaturas.",
  "Clique em \"Abrir o YouTube Studio\", envie o vídeo e cole o título, a descrição e as tags do painel.",
  "Publique e volte para clicar em \"Marcar como publicado\".",
];

/** Texto específico de uma tarefa do dono (o item traz o estado e os números reais do vídeo). */
export function textoDe(i: ItemAgenda): TextoTarefa {
  const e = i.info.edicao;
  const sit = i.situacao;
  switch (i.tipo as Tipo) {
    case "aprovar_resumo":
    case "aprovar_lista": {
      const t = i.tipo === "aprovar_resumo" ? "resumo" : "lista";
      const nomeV = com(t, e);
      const passos = t === "resumo"
        ? [`Abra o ${nomeV} e confira as notícias escolhidas e o roteiro.`, "Corrija o que aparecer em \"Falta corrigir\".", "Clique em Aprovar até domingo 9h. Sem aprovação, ele não sai."]
        : [`Abra a ${nomeV} e confira os itens e o roteiro.`, "Corrija o que aparecer em \"Falta corrigir\".", "Aprove no mesmo dia, para ficar pronta até quinta 11h."];
      const base = { titulo: `Aprovar ${t === "resumo" ? "o" : "a"} ${nomeV}`, passos };
      const abrir = { botao: `Abrir ${t === "resumo" ? "o" : "a"} ${nomeV}`, link: longo(i.longoId) };
      if (sit === "falhou" && !i.longoId) return { ...base, detalhe: "O rascunho não foi criado.", botao: `Criar ${t === "resumo" ? "o Resumo" : "a Lista"} à mão`, link: `/admin/videos/youtube/novo?tipo=${t}` };
      if (sit === "falhou") return { ...base, detalhe: "Deu erro. Abra para tentar de novo.", ...abrir };
      if (sit === "espera") return { ...base, detalhe: t === "resumo" ? "Espera: o rascunho chega sábado às 03:00." : "Espera: o rascunho chega quarta às 03:00." };
      if (sit === "atrasado") return { ...base, detalhe: t === "resumo" ? "Passou do prazo de domingo 09:00. Ainda dá para aprovar e subir à mão." : "Passou do prazo. Ainda dá para aprovar e subir à mão.", ...abrir };
      if (sit === "feito") return { ...base, detalhe: "Aprovado." };
      const itens = i.info.itens ? `${i.info.itens} ${t === "resumo" ? "notícias" : "itens"}` : "";
      const per = i.info.ini && i.info.fim ? ` de ${dm(i.info.ini)} a ${dm(i.info.fim)}` : "";
      const quando = t === "resumo" ? "Prazo: domingo 09:00 (sem aprovação não sai)." : "Aprove hoje para ficar pronta até quinta 11h.";
      return { ...base, detalhe: `${itens ? `${itens}${per}. ` : ""}${quando}`, ...abrir };
    }
    case "subir_resumo":
    case "subir_lista": {
      const t = i.tipo === "subir_resumo" ? "resumo" : "lista";
      const nomeV = com(t, e);
      const base = { titulo: `Subir ${t === "resumo" ? "o" : "a"} ${nomeV} no YouTube`, passos: PASSOS_SUBIR };
      const abrir = { botao: "Abrir o passo Publicar", link: longo(i.longoId) };
      if (sit === "feito") return { ...base, detalhe: "No YouTube ✓." };
      if (sit === "falhou") return { ...base, detalhe: "A montagem falhou. Abra para tentar de novo.", ...abrir };
      if (sit === "espera") return { ...base, detalhe: i.info.progresso ? `Espera: montando (${i.info.progresso}).` : i.detalhe.startsWith("Pronto") ? i.detalhe : "Espera: falta aprovar e montar." };
      const min = i.info.minutos ? ` (${i.info.minutos} min)` : "";
      return { ...base, detalhe: `Pronto${min}. Baixe o MP4 e as 2 miniaturas, publique e clique em Marcar como publicado.`, ...abrir };
    }
    case "cortes_resumo":
    case "cortes_lista": {
      const t = i.tipo === "cortes_resumo" ? "resumo" : "lista";
      const nomeV = com(t, e);
      const base = { titulo: `Criar os vídeos curtos ${t === "resumo" ? "do" : "da"} ${nomeV}`, opcional: true, passos: [
        "No passo Publicar do vídeo, clique em \"Criar os vídeos curtos\".",
        "Cada corte usa a mesma voz (0 crédito) e chega à fila do TikTok na data do calendário.",
      ] };
      if (sit === "feito") return { ...base, detalhe: "Os vídeos curtos já foram criados." };
      if (sit === "espera") return { ...base, detalhe: "Opcional: depois de subir o vídeo no YouTube." };
      return { ...base, detalhe: "Opcional: gera os verticais com a mesma voz (0 crédito) para o TikTok.", botao: "Abrir o passo Publicar", link: longo(i.longoId) };
    }
    case "aprovar_corte": {
      const t = i.info.longo === "lista" ? "Lista" : "Resumo";
      return {
        titulo: `Aprovar o corte ${i.info.bloco ?? i.n ?? ""} ${t === "Lista" ? "da" : "do"} ${com(i.info.longo ?? "resumo", e)}`.replace("  ", " "),
        detalhe: "Esperando sua aprovação em Vídeos.", botao: "Abrir Vídeos", link: "/admin/videos",
        passos: ["Abra Vídeos, assista ao corte e aprove.", "No TikTok ele chega como rascunho: abra o app, publique e clique em \"Já postei\" na aba TikTok."],
      };
    }
    case "tiktok_inbox":
      return {
        titulo: `Publicar ${i.n ?? 1} ${(i.n ?? 1) === 1 ? "vídeo" : "vídeos"} no app do TikTok`,
        detalhe: "Estão na caixa de entrada do app. Publique como público e marque Já postei.", botao: "Abrir TikTok", link: "/admin/tiktok",
        passos: ["Abra o app do TikTok e vá à caixa de entrada.", "Publique como público.", "Volte aqui e clique em \"Já postei\"."],
      };
    default:
      return { titulo: "Tarefa de vídeo", detalhe: i.detalhe, passos: [] };
  }
}

/** O que sai sozinho (coluna lateral): uma linha por item. */
export function linhaSozinho(i: ItemAgenda): string {
  switch (i.tipo) {
    case "corte_resumo": return `Corte ${i.n} do Resumo${i.info.edicao ? ` #${i.info.edicao}` : ""} vai para o TikTok`;
    case "corte_lista": return `Corte ${i.n} da Lista${i.info.edicao ? ` #${i.info.edicao}` : ""} vai para o TikTok`;
    case "quente": return "Notícia quente (se houver)";
    case "rascunho_resumo": return "Rascunho do Resumo da semana";
    case "rascunho_lista": return "Rascunho da Lista";
    default: return "Automático";
  }
}

export const NOMES_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const NOMES_CURTOS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
