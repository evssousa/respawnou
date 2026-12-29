// Textos prontos para o dono colar na resposta do e-mail (etapa 1; na etapa 2 viram e-mails automáticos).
import { MARCA_FATURA, MOTIVOS_AJUSTE, MOTIVOS_RECUSA, PRAZO_LINK_DIAS, REDE, SITE_NOME } from "./config";
import { aPartirDe, diaBR, formatarReais, quandoBR } from "./precos";
import { pagoPorFora } from "./referencia";
import type { Pedido } from "./tipos";

const ola = (nome?: string | null) => (nome ? `Olá, ${nome.split(" ")[0]}!` : "Olá!");

const motivos = (codes: string[], lista = [...MOTIVOS_AJUSTE, ...MOTIVOS_RECUSA]) =>
  codes
    .map((c) => lista.find((m) => m.code === c)?.text)
    .filter(Boolean)
    .map((t) => t!.replace(/\.$/, ""))
    .join("; ");

export function textoInicial(nome: string | null, link: string, aPartirDeCentavos = aPartirDe()) {
  return [
    `${ola(nome)} Obrigado pelo contato. O ${SITE_NOME} publica conteúdo de parceiros como publicidade: a matéria sai marcada como "Publicidade" e os links como patrocinados, a partir de ${formatarReais(aPartirDeCentavos)}.`,
    `Envie o texto, as imagens e os links por este link pessoal (vale ${PRAZO_LINK_DIAS} dias): ${link}. Lá estão os pacotes, o tempo no ar, as regras e as perguntas frequentes.`,
    "Você só paga depois que aprovarmos o texto, por Pix ou cartão. Se não aprovarmos, nada é cobrado.",
  ].join("\n\n");
}

/** Mensagem da situação atual do pedido (painel → "Texto pronto"). */
export function textoDaSituacao(p: Pedido, link: string, urlMateria?: string | null): string {
  const nota = p.decisionNote ? `${p.decisionNote.trim()} ` : "";
  const fatura = pagoPorFora(p) ? "" : `A cobrança pode aparecer na fatura como ${MARCA_FATURA} ou ${REDE}.`;
  switch (p.status) {
    case "aguardando_envio":
      return textoInicial(p.contactName, link);
    case "em_analise":
      return `${ola(p.contactName)} Recebemos o seu texto e vamos revisar em até 2 dias úteis. Você acompanha tudo pelo mesmo link: ${link}`;
    case "ajuste":
      return `${ola(p.contactName)} Revisamos seu texto e precisamos de um ajuste antes de seguir: ${motivos(p.decisionReasons, MOTIVOS_AJUSTE)}. ${nota}É só abrir o mesmo link, corrigir e enviar de novo (vale até ${quandoBR(p.linkExpiresAt)}): ${link}`;
    case "aguardando_pagamento":
      if (!p.mpInitPoint)
        return `${ola(p.contactName)} Seu texto foi aprovado. O valor é ${formatarReais(p.priceCents ?? 0)}, com pagamento combinado por e-mail até ${quandoBR(p.mpPrefExpiresAt)}. Assim que confirmarmos o recebimento, a matéria entra no ar ${p.publishAt ? `em ${quandoBR(p.publishAt)}` : "na hora"}. Você acompanha por aqui: ${link}`;
      return `${ola(p.contactName)} Seu texto foi aprovado. O pagamento (${formatarReais(p.priceCents ?? 0)}, Pix ou cartão) está no mesmo link, válido até ${quandoBR(p.mpPrefExpiresAt)}: ${link}. Assim que o pagamento for confirmado, a matéria entra no ar ${p.publishAt ? `em ${quandoBR(p.publishAt)}` : "na hora"}. ${fatura}`;
    case "pago":
      return `${ola(p.contactName)} Pagamento confirmado. A matéria será publicada em ${quandoBR(p.publishAt)}. ${fatura}`;
    case "no_ar":
      return `${ola(p.contactName)} Pagamento confirmado e matéria no ar: ${urlMateria ?? link}. ${p.liveUntil ? `Ela fica publicada até ${diaBR(p.liveUntil)}.` : "Ela fica publicada sem prazo para sair."} ${fatura}`;
    case "recusado":
      return `${ola(p.contactName)} Obrigado pelo interesse, mas não vamos publicar este conteúdo: ${motivos(p.decisionReasons, MOTIVOS_RECUSA)}. ${nota}Nada foi cobrado.`;
    case "expirado":
      return `${ola(p.contactName)} O link do seu pedido expirou. Se ainda quiser publicar, responda este e-mail que mandamos outro.`;
    case "encerrado":
      return `${ola(p.contactName)} O período da sua publicação no ${SITE_NOME} terminou. Se quiser publicar de novo, é só responder este e-mail.`;
    case "cancelado":
      return `${ola(p.contactName)} O pedido foi cancelado. Se quiser publicar depois, é só responder este e-mail.`;
  }
}

export const textoMotivos = motivos;
