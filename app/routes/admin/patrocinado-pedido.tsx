// Painel: detalhe de um pedido de matéria patrocinada (docs/patrocinado.md, PT12). Conteúdo à esquerda, situação e
// decisões à direita (no celular, a decisão vem primeiro).
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/patrocinado-pedido";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle, Pill, when } from "~/components/admin-ui";
import { cx } from "~/components/ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { query } from "~/lib/db.server";
import { urlAdmin } from "~/patrocinado/enderecos";
import { linksDoTexto } from "~/patrocinado/formato";
import { DURACOES, EDITORIAS, EXTRAS, MOTIVOS_AJUSTE, MOTIVOS_RECUSA, PACOTES, SECAO_VITRINE } from "~/patrocinado/config";
import { rotuloOpcao } from "~/patrocinado/extras";
import { adiarExtra, boostsDoPedido, cancelarExtra, estadoDoBoost } from "~/patrocinado/extras.server";
import { PRECOS, rotuloLoja, SITUACOES } from "~/patrocinado/vitrine";
import { mailConfigured } from "~/lib/mail.server";
import { avisarCliente, avisarPrazo } from "~/patrocinado/avisos.server";
import { mpConfigurado } from "~/patrocinado/mercadopago.server";
import { cancelar, decidir, eventosDo, linkDoPedido, naEtapaDoPagamento, estender, pedidoPorId, type Acao } from "~/patrocinado/pedidos.server";
import { contarPalavras, diaBR, formatarReais, lerReais, precoCentavos, quandoBR, somarExtras } from "~/patrocinado/precos";
import { anteciparFim, conciliar, confirmarPorFora, despublicar, retirar, varrer } from "~/patrocinado/publicar.server";
import { carregarPrecos } from "~/patrocinado/precos.server";
import { textoDaSituacao } from "~/patrocinado/textos";
import { comAssinatura } from "~/patrocinado/modelos";
import { SITE } from "~/lib/site";
import { Copiar, CopiarFormatado } from "~/patrocinado/ui";

export const meta = ({ loaderData }: Route.MetaArgs) => adminMeta(`Pedido #${loaderData?.p.id ?? ""}`);

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAdmin(request);
  const p = await pedidoPorId(Number(params.id));
  if (!p) throw data("Pedido não encontrado", { status: 404 });
  const [eventos, [post]] = await Promise.all([
    eventosDo(p.id),
    p.postId ? query<{ section: string; slug: string; status: string }>("SELECT section, slug, status FROM posts WHERE id = ?", [p.postId]) : Promise.resolve([]),
  ]);
  const link = linkDoPedido(p.token);
  const urlMateria = post ? `/${post.section}/${post.slug}` : null;
  const msg = new URL(request.url).searchParams.get("ok");
  const boosts = (await boostsDoPedido(p.id).catch(() => [])).map((b) => ({ ...b, estado: estadoDoBoost(b) }));
  return { p, etapaPagamento: naEtapaDoPagamento(p), boosts, eventos, link, urlMateria, postStatus: post?.status ?? null, despublicada: post?.status === "archived" && (p.status === "pago" || p.status === "no_ar"), texto: comAssinatura(textoDaSituacao(p, link, urlMateria), SITE.url, SITE.email), mp: mpConfigurado(), mail: mailConfigured(), msg, precos: await carregarPrecos() };
}

const OK: Record<string, string> = {
  aprovar: "Aprovado. O link de pagamento já aparece para o cliente. O e-mail automático sai quando o SMTP estiver configurado (veja o histórico); senão, copie o texto pronto.",
  ajuste: "Ajuste pedido. O e-mail automático sai quando o SMTP estiver configurado (veja o histórico); senão, copie o texto pronto.",
  recusar: "Pedido recusado. O e-mail automático sai quando o SMTP estiver configurado (veja o histórico); senão, copie o texto pronto.",
  cancelar: "Pedido cancelado.",
  estender: "Prazo atualizado. O link do cliente continua o mesmo.",
  por_fora: "Pagamento confirmado. A matéria foi publicada (ou agendada) e o cliente recebe o e-mail.",
  retirar: "Matéria tirada do ar e pedido encerrado.",
  despublicar: "Matéria despublicada. O pedido continua valendo; é só republicar quando quiser.",
  republicar: "Matéria de volta ao ar.",
  antecipar: "Fim antecipado: a matéria já saiu do site e do sitemap. A varredura (a cada 30 min, ou o botão abaixo) encerra o pedido e manda o e-mail ao cliente.",
  varrer: "Varredura feita: prazos, pagamentos, agendadas e vencidas conferidos.",
  extra_adiar: "Extra adiado para a próxima vaga livre (24 h a partir de agora).",
  extra_cancelar: "Extra cancelado. O estorno, se houver, é feito pelo app do Mercado Pago.",
};

export async function action({ request, params }: Route.ActionArgs) {
  await requireAdmin(request);
  const id = Number(params.id);
  const f = await request.formData();
  const intent = String(f.get("intent"));
  const volta = (ok: string) => redirect(`/admin/patrocinado/${id}?ok=${ok}`);
  let erro: string | null = null;

  if (intent === "aprovar" || intent === "ajuste" || intent === "recusar") {
    const valor = String(f.get("valor") ?? "").trim();
    const valorCentavos = valor ? lerReais(valor) : null;
    if (valor && valorCentavos == null) erro = "Valor combinado inválido (use, por exemplo, 1,00).";
    else
      erro = await decidir(id, intent as Acao, {
        motivos: f.getAll("motivo").map(String),
        nota: String(f.get("nota") ?? ""),
        valorCentavos,
        // Só no "aprovar": os extras que continuam marcados.
        extrasMantidos: intent === "aprovar" ? f.getAll("extra_ok").map(String) : undefined,
      });
  } else if (intent === "extra_adiar" || intent === "extra_cancelar") {
    const p = await pedidoPorId(id);
    const boost = Number(f.get("boost"));
    erro = !p ? "Pedido não encontrado." : intent === "extra_adiar" ? await adiarExtra(boost, p) : await cancelarExtra(boost, p);
  } else if (intent === "cancelar") erro = await cancelar(id);
  else if (intent === "estender") {
    erro = await estender(id, Number(f.get("dias")), f.get("por_fora") === "1");
    if (!erro && f.get("avisar") === "1") await avisarPrazo(id);
  } else if (intent === "por_fora") erro = await confirmarPorFora(id, lerReais(String(f.get("recebido") ?? "")));
  else if (intent === "retirar") await retirar(id, "manual");
  else if (intent === "antecipar") erro = await anteciparFim(id);
  else if (intent === "despublicar" || intent === "republicar") erro = await despublicar(id, intent === "despublicar");
  else if (intent === "varrer") {
    await varrer();
    return volta("varrer");
  }
  else if (intent === "conferir") {
    const res = await conciliar(id).catch((e) => `erro: ${(e as Error).message}`);
    return data({ erro: null, info: `Conferência: ${res}.` });
  } else erro = "Ação desconhecida.";

  if (erro) return data({ erro, info: null }, { status: 400 });
  // E-mail automático ao cliente (aprovado, ajuste, recusado). Sem SMTP, fica o "Texto pronto".
  if (["aprovar", "ajuste", "recusar"].includes(intent)) await avisarCliente(id);
  return volta(intent);
}

type D = Route.ComponentProps["loaderData"];

export default function AdminPedido({ loaderData: d, actionData }: Route.ComponentProps) {
  const { p } = d;
  return (
    <>
      <PageTitle
        aside={
          <Link to="/admin/patrocinado" className="font-mono text-xs font-bold text-body hover:text-acc">
            ← TODOS OS PEDIDOS
          </Link>
        }
      >
        Pedido #{p.id}
      </PageTitle>
      {d.msg && OK[d.msg] && <Notice>{OK[d.msg]}</Notice>}
      {actionData?.erro && <Notice tone="warn">{actionData.erro}</Notice>}
      {actionData?.info && <Notice>{actionData.info}</Notice>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="order-last flex min-w-0 flex-col gap-4 lg:order-none">
          <Conteudo d={d} />
        </div>
        <div className="order-first flex min-w-0 flex-col gap-4 self-start max-lg:w-full lg:sticky lg:top-6 lg:order-none">
          <Situacao d={d} />
        </div>
      </div>
    </>
  );
}

function destacarLinks(texto: string, labels: string[]) {
  const ls = labels.filter(Boolean);
  if (!ls.length) return texto;
  const re = new RegExp(`(${ls.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
  return texto.split(re).map((parte, i) =>
    ls.includes(parte) ? (
      <span key={i} className="text-acc underline">
        {parte}
      </span>
    ) : (
      parte
    ),
  );
}

function Conteudo({ d }: { d: D }) {
  const { p } = d;
  if (!p.submissions)
    return (
      <Card title="Conteúdo enviado">
        <p className="text-sm text-muted">O cliente ainda não enviou nada. Link: </p>
        <div className="mt-2">
          <Copiar valor={d.link} rotulo="Copiar link" />
        </div>
      </Card>
    );
  const paragrafos = (p.bodyText ?? "").split(/\n\s*\n/).filter((x) => x.trim());
  return (
    <>
      <Card title="Conteúdo enviado">
        <h2 className="font-display text-3xl uppercase leading-none text-paper">{p.title}</h2>
        <p className="mt-2 font-mono text-[11px] text-muted">
          ENVIO {p.submissions} · {when(p.submittedAt)} · {contarPalavras(p.bodyText ?? "")} PALAVRAS · {p.images.length} IMAGEM(NS) · {p.links.length + linksDoTexto(p.bodyText ?? "").length} LINK(S)
          {p.advertiser ? ` · ANUNCIANTE: ${p.advertiser.toUpperCase()}` : ""}
        </p>
        {p.origin === "site" && (
          <p className="mt-2 font-mono text-[11px] text-muted">
            PELO SITE · {p.lead ? p.lead.tipo.toUpperCase() : "—"}
            {p.lead?.link ? ` · ${p.lead.link}` : ""} · E-MAIL {p.emailConfirmedAt ? `CONFIRMADO EM ${when(p.emailConfirmedAt)}` : "AINDA NÃO CONFIRMADO"}
          </p>
        )}
        {p.game && (
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border border-line-soft p-3 font-mono text-xs">
            <dt className="text-muted">JOGO</dt>
            <dd className="text-paper">{p.game.nome}</dd>
            <dt className="text-muted">DEV</dt>
            <dd className="text-paper">{p.game.dev}</dd>
            <dt className="text-muted">GÊNERO</dt>
            <dd className="text-paper">{p.game.genero}</dd>
            <dt className="text-muted">SITUAÇÃO</dt>
            <dd className="text-paper">
              {SITUACOES[p.game.situacao]}
              {p.game.lancamento ? ` · ${p.game.lancamento}` : ""}
            </dd>
            <dt className="text-muted">PREÇO</dt>
            <dd className="text-paper">
              {PRECOS[p.game.preco]}
              {p.game.valor ? ` · ${p.game.valor}` : ""}
            </dd>
            <dt className="text-muted">PLATAFORMAS</dt>
            <dd className="text-paper">{p.game.plataformas.join(", ").toUpperCase()}</dd>
            <dt className="text-muted">LOJA</dt>
            <dd>
              <a href={p.game.loja} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-acc hover:text-paper">
                {rotuloLoja(p.game.loja)} ↗ {p.game.loja}
              </a>
            </dd>
          </dl>
        )}
        {p.videoUrl && (
          <p className="mt-3 font-mono text-xs font-bold">
            <a href={p.videoUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-acc hover:text-paper">
              VÍDEO ↗
            </a>
          </p>
        )}
        <div className="mt-4 flex flex-col gap-3 text-[15px] leading-relaxed text-body">
          {paragrafos.map((t, i) => (
            <p key={i}>{destacarLinks(t, p.links.map((l) => l.label))}</p>
          ))}
        </div>
        {p.postId && (
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs font-bold">
            <Link to={`/admin/materias/${p.postId}`} className="text-acc hover:text-paper">
              ABRIR RASCUNHO NO EDITOR →
            </Link>
            {d.urlMateria && (
              <a href={`${d.urlMateria}?previa=1`} target="_blank" rel="noopener" className="text-acc hover:text-paper">
                PRÉ-VISUALIZAR COMO VAI FICAR ↗
              </a>
            )}
          </div>
        )}
      </Card>

      <Card title="Imagens">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {p.images.map((img, i) => (
            <li key={img.file} className="flex flex-col gap-1">
              <a href={urlAdmin(p.id, img.file)} target="_blank" rel="noopener" className="relative block">
                <img src={urlAdmin(p.id, img.file)} alt="" className="aspect-video w-full border border-line object-cover" />
                {i === 0 && <span className="absolute top-1 left-1 bg-acc px-2 font-mono text-[10px] text-ink">CAPA</span>}
              </a>
              <span className="text-xs text-muted">{img.credit || "sem crédito"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Direito de uso declarado: {p.rightsOk ? "sim" : "não"}.</p>
      </Card>

      {p.links.length + linksDoTexto(p.bodyText ?? "").length > 0 && (
        <Card title="Links">
          <ul className="flex flex-col divide-y divide-line text-sm">
            {[...p.links, ...linksDoTexto(p.bodyText ?? "").map((l) => ({ ...l, noTexto: true }))].map((l, i) => (
              <li key={i} className="flex flex-col gap-0.5 py-2">
                <span className="text-paper">
                  {l.label || "(sem texto)"}
                  {"noTexto" in l && <span className="ml-2 text-xs text-muted">no texto</span>}
                </span>
                <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-muted hover:text-acc">
                  {l.url}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Histórico">
        <ol className="flex flex-col gap-1.5 text-sm">
          {d.eventos.map((e) => (
            <li key={e.id} className={cx("flex gap-3", e.kind === "erro" && "text-warn")}>
              <span className="shrink-0 font-mono text-xs text-muted">{when(e.createdAt)}</span>
              <span>
                {e.kind}
                {e.detail ? <span className="ml-2 font-mono text-[11px] text-muted">{JSON.stringify(e.detail)}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

function Motivos({ lista }: { lista: { code: string; text: string }[] }) {
  return (
    <div className="grid gap-1">
      {lista.map((m) => (
        <label key={m.code} className="flex min-h-10 items-start gap-2 text-sm text-body">
          <input type="checkbox" name="motivo" value={m.code} className="mt-1 accent-[var(--color-acc)]" />
          {m.text}
        </label>
      ))}
    </div>
  );
}

/** Estender o prazo do link ou do pagamento; em pedido expirado, reabre com prazo novo. */
function Prazo({ d, ocupado }: { d: D; ocupado: boolean }) {
  const { p } = d;
  const expirado = p.status === "expirado";
  const atual = d.etapaPagamento ? p.mpPrefExpiresAt : p.linkExpiresAt;
  return (
    <Card title={expirado ? "Reabrir com novo prazo" : "Estender o prazo"}>
      <Form method="post" className="flex flex-col gap-3">
        <input type="hidden" name="intent" value="estender" />
        <p className="text-sm text-body">
          Prazo {d.etapaPagamento ? "do pagamento" : "para o cliente enviar"}: {quandoBR(atual)}.{" "}
          {expirado ? "O novo prazo conta a partir de agora." : "Os dias são somados a esse prazo; se ele já passou, contam a partir de agora."}
        </p>
        <Field label="Dias a mais">
          <select name="dias" defaultValue="7" className={inputCls}>
            {[3, 7, 15, 30].map((n) => (
              <option key={n} value={n}>
                {n} dias
              </option>
            ))}
          </select>
        </Field>
        {d.etapaPagamento && (
          <label className="flex min-h-9 items-start gap-2 text-sm text-paper">
            <input type="checkbox" name="por_fora" value="1" defaultChecked={!p.mpPreferenceId} className="mt-1 accent-[var(--color-acc)]" />
            <span>
              Pagamento por fora (sem Mercado Pago)
              <span className="block text-xs text-muted">
                Marcado: cancela a cobrança do Mercado Pago e você confirma o recebimento aqui. Desmarcado: gera uma cobrança nova com o mesmo valor.
              </span>
            </span>
          </label>
        )}
        <label className="flex min-h-9 items-center gap-2 text-sm text-paper">
          <input type="checkbox" name="avisar" value="1" defaultChecked={d.mail} disabled={!d.mail} className="accent-[var(--color-acc)]" />
          Avisar o cliente por e-mail
        </label>
        <Button tone="primary" disabled={ocupado}>
          {expirado ? "Reabrir pedido" : "Estender prazo"}
        </Button>
      </Form>
    </Card>
  );
}

function Situacao({ d }: { d: D }) {
  const { p } = d;
  const nav = useNavigation();
  const ocupado = nav.state !== "idle";
  const [aberto, setAberto] = useState<"aprovar" | "ajuste" | "recusar" | null>(null);
  const [valor, setValor] = useState("");
  const tabela = p.package && p.duration ? precoCentavos(p.package, p.duration, d.precos, p.extras) : null;
  // Extras pedidos que o dono mantém ao aprovar (desmarcar tira do pedido).
  const [mantidos, setMantidos] = useState<string[]>(() => p.extras.map((e) => e.codigo));
  const extrasKeep = p.extras.filter((e) => mantidos.includes(e.codigo));
  const pacoteC = p.package && p.duration ? d.precos.pacotes[p.package] : 0;
  const tempoC = p.duration ? d.precos.duracoes[p.duration] : 0;
  const extrasC = somarExtras(extrasKeep, d.precos);
  const tabelaAprovar = p.package && p.duration ? precoCentavos(p.package, p.duration, d.precos, extrasKeep) : null;
  const bloqueio = p.checkResult.some((c) => c.level === "bloqueio");
  const frase: Record<string, string> = {
    aguardando_envio: `Esperando o cliente enviar (link vale até ${quandoBR(p.linkExpiresAt)}).`,
    em_analise: "Esperando a sua decisão.",
    ajuste: `Esperando o ajuste do cliente (até ${quandoBR(p.linkExpiresAt)}).`,
    aguardando_pagamento: `Aguardando pagamento até ${quandoBR(p.mpPrefExpiresAt)}.`,
    pago: `Pago. Publica em ${quandoBR(p.publishAt)}.`,
    no_ar: p.liveUntil ? `No ar até ${diaBR(p.liveUntil)}.` : "No ar, permanente.",
    encerrado: `Encerrado em ${diaBR(p.closedAt)}.`,
    recusado: "Recusado.",
    expirado: "Expirado (o cliente não enviou ou não pagou no prazo).",
    cancelado: "Cancelado.",
  };

  return (
    <>
      <Card title="Situação">
        <div className="flex flex-wrap items-center gap-3">
          <Pill status={p.status} />
          <span className="text-sm text-paper">{frase[p.status]}</span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
          <dt className="text-muted">CONTATO</dt>
          <dd className="break-all text-paper">
            {p.contactName ? `${p.contactName} · ` : ""}
            {p.contactEmail}
          </dd>
          <dt className="text-muted">PACOTE</dt>
          <dd className="text-paper">{p.package ? PACOTES[p.package].nome : "—"}</dd>
          <dt className="text-muted">EDITORIA</dt>
          <dd className="text-paper">{p.section === SECAO_VITRINE ? "Vitrine" : (EDITORIAS.find((e) => e.slug === p.section)?.nome ?? "—")}</dd>
          <dt className="text-muted">TEMPO NO AR</dt>
          <dd className="text-paper">{p.duration ? DURACOES[p.duration].nome : "—"}</dd>
          <dt className="text-muted">PUBLICAÇÃO</dt>
          <dd className="text-paper">{p.publishAt ? quandoBR(p.publishAt) : "assim que pagar"}</dd>
          <dt className="text-muted">VALOR</dt>
          <dd className="text-paper">
            {p.priceCents ? `${formatarReais(p.priceCents)}${tabela && p.priceCents !== tabela ? " (combinado)" : ""}` : tabela ? `${formatarReais(tabela)} (tabela)` : "—"}
          </dd>
          {p.paidCents != null && (
            <>
              <dt className="text-muted">RECEBIDO</dt>
              <dd className="text-paper">
                {formatarReais(p.paidCents)}
                {p.feeCents ? ` (tarifa ${formatarReais(p.feeCents)})` : ""}
              </dd>
            </>
          )}
          {p.adminNote && (
            <>
              <dt className="text-muted">NOTA</dt>
              <dd className="text-paper">{p.adminNote}</dd>
            </>
          )}
        </dl>
      </Card>

      {p.checkResult.length > 0 && (
        <Card title="Checagem">
          <ul className="flex flex-col gap-1 text-sm">
            {p.checkResult.map((c, i) => (
              <li key={i} className={cx(c.level === "ok" ? "text-paper" : "text-warn", c.level === "bloqueio" && "font-bold")}>
                <span className={c.level === "ok" ? "text-acc" : "text-warn"}>{c.level === "ok" ? "●" : c.level === "alerta" ? "▲" : "✕"}</span> {c.msg}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Só você vê. Etapa 2: checagem com IA.</p>
        </Card>
      )}

      {p.status === "em_analise" && (
        <Card title="Decisão">
          <div className="flex flex-col gap-3">
            {(["aprovar", "ajuste", "recusar"] as const).map((k) => (
              <div key={k} className="border border-line">
                <button
                  type="button"
                  aria-expanded={aberto === k}
                  onClick={() => setAberto(aberto === k ? null : k)}
                  className={cx("flex min-h-10 w-full items-center justify-between px-3 font-mono text-xs font-bold uppercase", aberto === k ? "text-acc" : "text-paper hover:text-acc")}
                >
                  {k === "aprovar" ? "Aprovar" : k === "ajuste" ? "Pedir ajuste" : "Recusar"}
                  <span aria-hidden>{aberto === k ? "−" : "+"}</span>
                </button>
                {aberto === k && (
                  <Form
                    method="post"
                    className="flex flex-col gap-3 border-t border-line p-3"
                    onSubmit={(e) => {
                      if (k === "aprovar" && bloqueio && !confirm("A checagem tem bloqueio. Aprovar mesmo assim?")) e.preventDefault();
                      if (k === "recusar" && !confirm("Recusar este pedido?")) e.preventDefault();
                    }}
                  >
                    <input type="hidden" name="intent" value={k} />
                    {k === "aprovar" ? (
                      <>
                        {p.extras.length > 0 && (
                          <div className="flex flex-col gap-1 border border-line-soft p-3">
                            <p className="font-mono text-xs font-bold uppercase text-body">Extras pedidos</p>
                            {p.extras.map((e) => (
                              <label key={e.codigo} className="flex min-h-9 items-center gap-2 text-sm text-paper">
                                <input
                                  type="checkbox"
                                  name="extra_ok"
                                  value={e.codigo}
                                  checked={mantidos.includes(e.codigo)}
                                  onChange={(ev) => setMantidos((m) => (ev.target.checked ? [...m, e.codigo] : m.filter((x) => x !== e.codigo)))}
                                  className="accent-[var(--color-acc)]"
                                />
                                {EXTRAS[e.codigo].nome}
                                {e.codigo === "botao" ? "" : ` ${rotuloOpcao(e.codigo, e.opcao)}`} · {formatarReais(d.precos.extras[e.codigo]?.[e.opcao] ?? 0)}
                              </label>
                            ))}
                          </div>
                        )}
                        <p className="font-mono text-xs text-muted">
                          Pacote {formatarReais(pacoteC)} + Tempo {formatarReais(tempoC)} + Extras {formatarReais(extrasC)} = {formatarReais(pacoteC + tempoC + extrasC)}
                        </p>
                        <Field label="Valor combinado (R$, opcional)" hint={`Vazio = tabela (${tabelaAprovar ? formatarReais(tabelaAprovar) : "—"}). Use 1,00 para o teste.`}>
                          <input name="valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={inputCls} />
                        </Field>
                        <p className="font-mono text-xs text-paper">
                          SERÁ COBRADO:{" "}
                          <strong className="text-acc">
                            {valor.trim() ? (lerReais(valor) ? formatarReais(lerReais(valor)!) : "valor inválido") : tabelaAprovar ? formatarReais(tabelaAprovar) : "—"}
                          </strong>
                        </p>
                        {!d.mp && <p className="text-xs text-warn">Mercado Pago não configurado (MERCADO_PAGO_ACCESS_TOKEN).</p>}
                        <Button tone="primary" disabled={ocupado}>
                          Aprovar e gerar pagamento
                        </Button>
                      </>
                    ) : (
                      <>
                        <Motivos lista={k === "ajuste" ? MOTIVOS_AJUSTE : MOTIVOS_RECUSA} />
                        <Field label="Nota para o cliente (opcional)">
                          <textarea name="nota" rows={2} className={inputCls} />
                        </Field>
                        <Button tone={k === "recusar" ? "danger" : "default"} disabled={ocupado}>
                          {k === "ajuste" ? "Pedir ajuste" : "Recusar"}
                        </Button>
                      </>
                    )}
                  </Form>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {(p.status === "aguardando_pagamento" || p.status === "expirado") && p.mpInitPoint && (
        <Card title="Pagamento">
          <div className="flex flex-col gap-3">
            <Field label="Link do checkout">
              <Copiar valor={p.mpInitPoint} rotulo="Copiar link" />
            </Field>
            <Form method="post">
              <input type="hidden" name="intent" value="conferir" />
              <Button disabled={ocupado}>Conferir pagamento agora</Button>
            </Form>
          </div>
        </Card>
      )}

      {["aguardando_envio", "ajuste", "aguardando_pagamento", "expirado"].includes(p.status) && <Prazo d={d} ocupado={ocupado} />}

      {d.etapaPagamento && !p.mpPreferenceId && (
        <Card title="Pagamento por fora">
          <Form
            method="post"
            className="flex flex-col gap-3"
            onSubmit={(e) => !confirm("O dinheiro já caiu na sua conta? A matéria é publicada na hora (ou na data marcada) e o cliente recebe o e-mail de confirmação.") && e.preventDefault()}
          >
            <input type="hidden" name="intent" value="por_fora" />
            <p className="text-sm text-body">Este pedido não tem cobrança no Mercado Pago. Quando receber, confirme aqui para publicar.</p>
            <Field label="Valor recebido (R$)">
              <input name="recebido" inputMode="decimal" required defaultValue={p.priceCents ? (p.priceCents / 100).toFixed(2).replace(".", ",") : ""} className={inputCls} />
            </Field>
            <Button tone="primary" disabled={ocupado}>
              Confirmar pagamento e publicar
            </Button>
          </Form>
        </Card>
      )}

      {["pago", "no_ar", "encerrado"].includes(p.status) && d.boosts.length > 0 && (
        <Card title="Extras">
          <ul className="flex flex-col divide-y divide-line text-sm">
            {d.boosts.map((b) => (
              <li key={b.id} className="flex flex-col gap-2 py-2">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-paper">
                    {EXTRAS[b.kind].nome}
                    {b.kind === "botao" ? "" : ` ${rotuloOpcao(b.kind, b.opcao)}`}
                  </span>
                  <span className="font-mono text-xs text-muted">{formatarReais(b.priceCents)}</span>
                </span>
                <span className="font-mono text-[11px] text-muted">
                  {quandoBR(b.startsAt)} → {b.endsAt ? quandoBR(b.endsAt) : "enquanto estiver no ar"} · <span className={b.estado === "ativo" ? "text-acc" : "text-paper"}>{b.estado.toUpperCase()}</span>
                </span>
                {(b.estado === "agendado" || b.estado === "ativo") && (
                  <div className="flex flex-wrap gap-2">
                    {b.endsAt && b.estado === "agendado" && (
                      <Form method="post">
                        <input type="hidden" name="intent" value="extra_adiar" />
                        <input type="hidden" name="boost" value={b.id} />
                        <Button disabled={ocupado}>Adiar p/ próxima vaga (+24 h)</Button>
                      </Form>
                    )}
                    <Form method="post" onSubmit={(e) => !confirm("Cancelar este extra? O estorno, se houver, é pelo app do Mercado Pago.") && e.preventDefault()}>
                      <input type="hidden" name="intent" value="extra_cancelar" />
                      <input type="hidden" name="boost" value={b.id} />
                      <Button tone="danger" disabled={ocupado}>
                        Cancelar extra
                      </Button>
                    </Form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(p.status === "pago" || p.status === "no_ar") && (
        <Card title="Publicação">
          <div className="flex flex-col gap-3 text-sm">
            {d.despublicada && <p className="font-bold text-paper">Matéria despublicada: ninguém consegue abrir. O pedido continua valendo e o prazo segue contando.</p>}
            {d.urlMateria && !d.despublicada && (
              <a href={d.urlMateria} target="_blank" rel="noopener" className="font-mono text-xs font-bold text-acc hover:text-paper">
                VER MATÉRIA ↗
              </a>
            )}
            <p className="text-body">
              Publicada em {quandoBR(p.publishAt ?? p.paidAt)} · {p.liveUntil ? `sai do ar em ${diaBR(p.liveUntil)}` : "permanente"}
            </p>
            <Form
              method="post"
              onSubmit={(e) => !confirm(d.despublicada ? "Colocar a matéria de volta no ar?" : "Despublicar a matéria? Ela sai do site até você republicar; o pedido continua valendo.") && e.preventDefault()}
            >
              <input type="hidden" name="intent" value={d.despublicada ? "republicar" : "despublicar"} />
              <Button disabled={ocupado}>{d.despublicada ? "Republicar" : "Despublicar"}</Button>
            </Form>
            <Form method="post" onSubmit={(e) => !confirm("Antecipar o fim para agora? A matéria sai do ar como num vencimento normal e o cliente recebe o e-mail de encerramento.") && e.preventDefault()}>
              <input type="hidden" name="intent" value="antecipar" />
              <Button disabled={ocupado}>Antecipar o fim (vencer agora)</Button>
            </Form>
            <Form method="post" onSubmit={(e) => !confirm("Encerrar o pedido? A matéria sai do ar e não dá para republicar. Não há reembolso automático.") && e.preventDefault()}>
              <input type="hidden" name="intent" value="retirar" />
              <Button tone="danger" disabled={ocupado}>
                Encerrar de vez
              </Button>
            </Form>
          </div>
        </Card>
      )}

      <Form method="post">
        <input type="hidden" name="intent" value="varrer" />
        <Button disabled={ocupado} className="w-full">
          Rodar a varredura agora
        </Button>
      </Form>

      <Card title={d.mail ? "Texto pronto (o e-mail já sai sozinho)" : "Texto pronto (e-mail automático desligado: copie e responda)"}>
        <CopiarFormatado html={d.texto.html} textoSimples={d.texto.simples} rotulo="Copiar texto" />
      </Card>

      {["aguardando_envio", "em_analise", "ajuste", "aguardando_pagamento", "expirado"].includes(p.status) && (
        <Form method="post" onSubmit={(e) => !confirm("Cancelar este pedido?") && e.preventDefault()}>
          <input type="hidden" name="intent" value="cancelar" />
          <Button tone="danger" disabled={ocupado} className="w-full">
            Cancelar pedido
          </Button>
        </Form>
      )}
    </>
  );
}
