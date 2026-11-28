// E-mails automáticos do patrocinado (docs/patrocinado.md, PT16/PT17): um por mudança de situação, para o cliente
// (HTML no visual do site + texto simples), e um aviso para a caixa do site quando chega um envio novo. Nunca lança;
// sem SMTP configurado só registra no histórico e o botão "Copiar" do painel continua valendo.
import { mailConfigured, sendMail } from "~/lib/mail.server";
import { absoluteUrl } from "~/lib/site";
import { DURACOES, EDITORIAS, MARCA_FATURA, MOTIVOS_AJUSTE, MOTIVOS_RECUSA, PACOTES, PRAZO_LINK_DIAS, REDE, RESPOSTA_DIAS_UTEIS, SITE_NOME } from "./config";
import { iso, query } from "./db";
import { html, texto, type Email } from "./email-modelo";
import { evento, linkDoPedido, pedidoPorId } from "./pedidos.server";
import { aPartirDe, diaBR, formatarReais, precoCentavos, quandoBR } from "./precos";
import { carregarPrecos } from "./precos.server";
import type { Pedido } from "./tipos";

async function urlDaMateria(p: Pedido) {
  if (!p.postId) return null;
  const [post] = await query<{ section: string; slug: string }>("SELECT section, slug FROM posts WHERE id = ?", [p.postId]);
  return post ? absoluteUrl(`/${post.section}/${post.slug}`) : null;
}

const primeiroNome = (p: Pedido) => (p.contactName || "").trim().split(/\s+/)[0] || "";
const motivosDe = (p: Pedido) =>
  p.decisionReasons.map((c) => [...MOTIVOS_AJUSTE, ...MOTIVOS_RECUSA].find((m) => m.code === c)?.text).filter(Boolean) as string[];

function detalhesDo(p: Pedido, extra: [string, string][] = []): [string, string][] {
  const linhas: [string, string][] = [["Pedido", `#${p.id}`]];
  if (p.title) linhas.push(["Matéria", p.title]);
  if (p.package) linhas.push(["Pacote", PACOTES[p.package].nome]);
  const ed = EDITORIAS.find((e) => e.slug === p.section)?.nome;
  if (ed) linhas.push(["Editoria", ed]);
  if (p.duration) linhas.push(["Tempo no ar", DURACOES[p.duration].nome]);
  return [...linhas, ...extra];
}

const fatura = `No cartão, a cobrança pode aparecer como **${MARCA_FATURA}** ou **${REDE}**. No Pix, o recebedor aparece como o titular da conta do Mercado Pago.`;

/** Conteúdo do e-mail para a situação atual (null = situação sem e-mail). */
export async function emailDaSituacao(p: Pedido): Promise<Email | null> {
  const link = linkDoPedido(p.token);
  const nome = primeiroNome(p);
  const saudacao = nome ? `Olá, ${nome}!` : "Olá!";
  const titulo = p.title ? `“${p.title}”` : "sua matéria";
  const nota = p.decisionNote?.trim();
  const tabela = await carregarPrecos();

  switch (p.status) {
    case "aguardando_envio":
      return {
        assunto: `Seu link para publicar no ${SITE_NOME}`,
        resumo: "Envie o texto, as imagens e os links. Você só paga depois da aprovação.",
        titulo: `Publique sua matéria no ${SITE_NOME}`,
        saudacao,
        paragrafos: [
          `Obrigado pelo interesse em divulgar no ${SITE_NOME}. Separamos um link pessoal para você montar a sua matéria: lá você envia o texto, as imagens e os links, escolhe o pacote, a editoria e o tempo no ar, e vê como ela vai ficar.`,
          `Depois do envio, nossa redação revisa em até ${RESPOSTA_DIAS_UTEIS} dias úteis. **Você só paga depois da aprovação**, por Pix ou cartão. Se não aprovarmos, nada é cobrado.`,
          "A matéria é publicada com o selo “Publicidade” e os links marcados como patrocinados, como pedem o CONAR e o Google.",
        ],
        botao: { rotulo: "Montar minha matéria", url: link },
        detalhes: [
          ["Pedido", `#${p.id}`],
          ["A partir de", formatarReais(aPartirDe(tabela))],
          ["Link válido até", quandoBR(p.linkExpiresAt, true)],
        ],
        rodape: [`Este link é pessoal e vale por ${PRAZO_LINK_DIAS} dias. Não compartilhe.`],
      };
    case "em_analise":
      return {
        assunto: `Recebemos sua matéria (pedido #${p.id})`,
        resumo: `Nossa redação revisa em até ${RESPOSTA_DIAS_UTEIS} dias úteis.`,
        titulo: "Recebemos sua matéria",
        saudacao,
        paragrafos: [
          `Recebemos ${titulo} e ela já está na fila da nossa redação. A revisão leva até **${RESPOSTA_DIAS_UTEIS} dias úteis** e a resposta chega por e-mail.`,
          "Se estiver tudo certo, você recebe o link de pagamento. Se precisarmos de algum ajuste, explicamos o que mudar e você corrige pelo mesmo link.",
        ],
        botao: { rotulo: "Acompanhar o pedido", url: link },
        detalhes: detalhesDo(p, p.package && p.duration ? [["Valor", formatarReais(precoCentavos(p.package, p.duration, tabela))]] : []),
      };
    case "ajuste":
      return {
        assunto: `Sua matéria precisa de um ajuste (pedido #${p.id})`,
        resumo: "Falta pouco: veja o que ajustar e envie de novo pelo mesmo link.",
        titulo: "Falta pouco: precisamos de um ajuste",
        saudacao,
        paragrafos: [`Revisamos ${titulo} e, antes de aprovar, precisamos que você ajuste o seguinte:`],
        lista: [...motivosDe(p), ...(nota ? [nota] : [])],
        botao: { rotulo: "Fazer o ajuste", url: link },
        detalhes: detalhesDo(p, [["Ajuste até", quandoBR(p.linkExpiresAt, true)]]),
        rodape: ["É só abrir o link, corrigir e enviar de novo. Nada foi cobrado."],
      };
    case "aguardando_pagamento":
      return {
        assunto: `Sua matéria foi aprovada (pedido #${p.id})`,
        resumo: "Falta só o pagamento, por Pix ou cartão.",
        titulo: "Sua matéria foi aprovada",
        saudacao,
        paragrafos: [
          `Boa notícia: ${titulo} foi aprovada pela nossa redação. Falta só o pagamento, por **Pix ou cartão**, pelo Mercado Pago.`,
          p.publishAt
            ? `Com o pagamento confirmado, a matéria entra no ar em **${quandoBR(p.publishAt)}**.`
            : "Assim que o pagamento for confirmado, a matéria entra no ar automaticamente.",
        ],
        destaque: formatarReais(p.priceCents ?? 0),
        botao: { rotulo: "Pagar com Pix ou cartão", url: link },
        detalhes: detalhesDo(p, [["Pagamento até", quandoBR(p.mpPrefExpiresAt, true)]]),
        rodape: [fatura],
      };
    case "pago":
    case "no_ar": {
      const url = await urlDaMateria(p);
      const noAr = p.status === "no_ar";
      return {
        assunto: noAr ? `Sua matéria está no ar (pedido #${p.id})` : `Pagamento confirmado (pedido #${p.id})`,
        resumo: noAr ? "Pagamento confirmado e matéria publicada." : `Publicação agendada para ${quandoBR(p.publishAt)}.`,
        titulo: noAr ? "Sua matéria está no ar" : "Pagamento confirmado",
        saudacao,
        paragrafos: noAr
          ? [
              `Pagamento confirmado e ${titulo} já está publicada no ${SITE_NOME}.`,
              p.liveUntil ? `Ela fica no ar até **${diaBR(p.liveUntil)}**.` : "Ela fica no ar **sem prazo para sair**.",
            ]
          : [`Recebemos o seu pagamento. ${titulo[0].toUpperCase()}${titulo.slice(1)} será publicada em **${quandoBR(p.publishAt)}**, e avisamos quando entrar no ar.`],
        botao: noAr && url ? { rotulo: "Ver a matéria", url } : { rotulo: "Acompanhar o pedido", url: link },
        detalhes: detalhesDo(p, [
          ["Valor pago", formatarReais(p.paidCents ?? 0)],
          ["Pago em", quandoBR(p.paidAt, true)],
          ...(p.liveUntil ? ([["No ar até", diaBR(p.liveUntil)]] as [string, string][]) : []),
        ]),
        rodape: ["Este e-mail serve como recibo simples, sem valor fiscal.", fatura],
      };
    }
    case "recusado":
      return {
        assunto: `Sobre o seu pedido de publicidade #${p.id}`,
        resumo: "Não vamos publicar este conteúdo. Nada foi cobrado.",
        titulo: "Não vamos publicar este conteúdo",
        saudacao,
        paragrafos: [`Obrigado pelo interesse no ${SITE_NOME}. Revisamos ${titulo} e, desta vez, não vamos publicar, pelo seguinte motivo:`],
        lista: [...motivosDe(p), ...(nota ? [nota] : [])],
        detalhes: detalhesDo(p),
        rodape: ["**Nada foi cobrado.** Se quiser enviar outro conteúdo, é só responder este e-mail."],
      };
    case "encerrado":
      return {
        assunto: `Sua publicação no ${SITE_NOME} terminou (pedido #${p.id})`,
        resumo: "O período contratado chegou ao fim.",
        titulo: "O período da sua publicação terminou",
        saudacao,
        paragrafos: [
          `${titulo[0].toUpperCase()}${titulo.slice(1)} cumpriu o período contratado e saiu do ar. Obrigado por anunciar no ${SITE_NOME}.`,
          "Quer publicar de novo ou divulgar outra coisa? É só responder este e-mail.",
        ],
        detalhes: detalhesDo(p),
      };
    case "expirado":
      return {
        assunto: `O link do seu pedido expirou (pedido #${p.id})`,
        resumo: "Se ainda quiser publicar, responda este e-mail.",
        titulo: "O link do seu pedido expirou",
        saudacao,
        paragrafos: [
          p.priceCents && !p.paidAt
            ? "O prazo para o pagamento terminou e a cobrança foi encerrada. Nada foi cobrado."
            : "O prazo para enviar a matéria terminou.",
          "Se ainda quiser publicar, é só responder este e-mail que mandamos um novo link.",
        ],
        detalhes: detalhesDo(p),
      };
    default:
      return null;
  }
}

/** E-mail da situação atual para o cliente. */
export async function avisarCliente(id: number): Promise<void> {
  try {
    const p = await pedidoPorId(id);
    if (!p) return;
    const e = await emailDaSituacao(p);
    if (!e) return;
    if (!mailConfigured()) {
      await evento(id, "email", { status: p.status, enviado: false, motivo: "SMTP não configurado" });
      return;
    }
    const ok = await sendMail({ to: p.contactEmail, subject: e.assunto, text: texto(e), html: html(e) });
    await evento(id, "email", { status: p.status, enviado: ok });
  } catch (err) {
    console.error("[patrocinado] e-mail:", err);
  }
}

async function enviarAoCliente(p: Pedido, e: Email, tipo: string) {
  if (!mailConfigured()) {
    await evento(p.id, "email", { tipo, enviado: false, motivo: "SMTP não configurado" });
    return;
  }
  const ok = await sendMail({ to: p.contactEmail, subject: e.assunto, text: texto(e), html: html(e) });
  await evento(p.id, "email", { tipo, enviado: ok });
}

/** "Sua matéria sai do ar em 15 dias": oferece a prorrogação pelo link. */
export async function avisarVencimento(id: number): Promise<void> {
  try {
    const p = await pedidoPorId(id);
    if (!p?.liveUntil) return;
    const t = await carregarPrecos();
    const url = await urlDaMateria(p);
    await enviarAoCliente(
      p,
      {
        assunto: `Sua matéria sai do ar em ${diaBR(p.liveUntil)} (pedido #${p.id})`,
        resumo: "Quer manter no ar? Dá para prorrogar pelo mesmo link.",
        titulo: "Sua matéria está perto de sair do ar",
        saudacao: primeiroNome(p) ? `Olá, ${primeiroNome(p)}!` : "Olá!",
        paragrafos: [
          `${p.title ? `“${p.title}”` : "Sua matéria"} fica no ar até **${diaBR(p.liveUntil)}**. Depois disso ela sai do ${SITE_NOME} e do Google.`,
          "Se quiser mantê-la no ar, é só prorrogar pelo mesmo link, com Pix ou cartão. O endereço da matéria continua o mesmo.",
        ],
        lista: [
          `+6 meses: ${formatarReais(t.prorrogacao["6m"])}`,
          `+12 meses: ${formatarReais(t.prorrogacao["12m"])}`,
          `Tornar permanente: ${formatarReais(t.prorrogacao.perm)}`,
        ],
        botao: { rotulo: "Prorrogar a matéria", url: linkDoPedido(p.token) },
        detalhes: detalhesDo(p, [["No ar até", diaBR(p.liveUntil)], ...(url ? ([["Endereço", url]] as [string, string][]) : [])]),
        rodape: ["Se não quiser prorrogar, não precisa fazer nada."],
      },
      "vence_em_breve",
    );
  } catch (err) {
    console.error("[patrocinado] e-mail de vencimento:", err);
  }
}

/** Prorrogação paga: confirma o novo prazo (vale como recibo). */
export async function avisarProrrogacao(id: number): Promise<void> {
  try {
    const p = await pedidoPorId(id);
    if (!p) return;
    const [pg] = await query<{ paid_cents: number; paid_at: string; opcao: string }>(
      "SELECT paid_cents, paid_at, opcao FROM sponsored_payments WHERE order_id = ? AND kind = 'prorrogacao' AND status = 'pago' ORDER BY paid_at DESC LIMIT 1",
      [id],
    );
    const url = await urlDaMateria(p);
    await enviarAoCliente(
      p,
      {
        assunto: `Prorrogação confirmada (pedido #${p.id})`,
        resumo: p.liveUntil ? `Sua matéria fica no ar até ${diaBR(p.liveUntil)}.` : "Sua matéria agora é permanente.",
        titulo: "Prorrogação confirmada",
        saudacao: primeiroNome(p) ? `Olá, ${primeiroNome(p)}!` : "Olá!",
        paragrafos: [
          `Recebemos o pagamento da prorrogação. ${p.title ? `“${p.title}”` : "Sua matéria"} ${p.liveUntil ? `fica no ar até **${diaBR(p.liveUntil)}**` : "agora fica no ar **sem prazo para sair**"}, no mesmo endereço.`,
        ],
        botao: url ? { rotulo: "Ver a matéria", url } : { rotulo: "Acompanhar o pedido", url: linkDoPedido(p.token) },
        detalhes: [
          ["Pedido", `#${p.id}`],
          ...(p.title ? ([["Matéria", p.title]] as [string, string][]) : []),
          ["Prorrogação", pg?.opcao === "perm" ? "Tornar permanente" : `+${DURACOES[(pg?.opcao ?? "6m") as "6m"].nome}`],
          ["Valor pago", formatarReais(Number(pg?.paid_cents ?? 0))],
          ["Pago em", quandoBR(iso(pg?.paid_at), true)],
          ["No ar até", p.liveUntil ? diaBR(p.liveUntil) : "Permanente"],
        ],
        rodape: ["Este e-mail serve como recibo simples, sem valor fiscal.", fatura],
      },
      "prorrogado",
    );
  } catch (err) {
    console.error("[patrocinado] e-mail de prorrogação:", err);
  }
}

/** Aviso para a caixa do site: envio novo esperando análise. */
export async function avisarDono(id: number): Promise<void> {
  try {
    const p = await pedidoPorId(id);
    if (!p || !mailConfigured()) return;
    const alertas = p.checkResult.filter((c) => c.level !== "ok").map((c) => `${c.level === "bloqueio" ? "✕" : "▲"} ${c.msg}`);
    const e: Email = {
      assunto: `[Patrocinado] Pedido #${p.id} para analisar: ${p.title ?? ""}`,
      resumo: alertas.length ? `${alertas.length} ponto(s) na checagem` : "Checagem: dentro do pacote",
      titulo: `Pedido #${p.id} esperando sua análise`,
      saudacao: `${p.advertiser ?? p.contactEmail} enviou ${p.submissions > 1 ? `o ajuste (envio ${p.submissions})` : "uma matéria"}.`,
      paragrafos: [alertas.length ? "A checagem encontrou:" : "A checagem não encontrou problemas: está dentro do pacote."],
      lista: alertas,
      botao: { rotulo: "Analisar no painel", url: absoluteUrl(`/admin/patrocinado/${p.id}`) },
      detalhes: detalhesDo(p, [["E-mail do cliente", p.contactEmail]]),
    };
    await sendMail({ subject: e.assunto, replyTo: p.contactEmail, text: texto(e), html: html(e) });
  } catch (err) {
    console.error("[patrocinado] e-mail do dono:", err);
  }
}
