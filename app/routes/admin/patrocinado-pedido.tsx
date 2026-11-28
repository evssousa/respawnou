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
import { DURACOES, EDITORIAS, MOTIVOS_AJUSTE, MOTIVOS_RECUSA, PACOTES } from "~/patrocinado/config";
import { mailConfigured } from "~/lib/mail.server";
import { avisarCliente } from "~/patrocinado/avisos.server";
import { mpConfigurado } from "~/patrocinado/mercadopago.server";
import { cancelar, decidir, eventosDo, linkDoPedido, pedidoPorId, reabrir, type Acao } from "~/patrocinado/pedidos.server";
import { contarPalavras, diaBR, formatarReais, lerReais, precoCentavos, quandoBR } from "~/patrocinado/precos";
import { anteciparFim, conciliar, retirar, varrer } from "~/patrocinado/publicar.server";
import { carregarPrecos } from "~/patrocinado/precos.server";
import { textoDaSituacao } from "~/patrocinado/textos";
import { Copiar } from "~/patrocinado/ui";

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
  return { p, eventos, link, urlMateria, postStatus: post?.status ?? null, texto: textoDaSituacao(p, link, urlMateria), mp: mpConfigurado(), mail: mailConfigured(), msg, precos: await carregarPrecos() };
}

const OK: Record<string, string> = {
  aprovar: "Aprovado. O link de pagamento já aparece para o cliente. O e-mail automático sai quando o SMTP estiver configurado (veja o histórico); senão, copie o texto pronto.",
  ajuste: "Ajuste pedido. O e-mail automático sai quando o SMTP estiver configurado (veja o histórico); senão, copie o texto pronto.",
  recusar: "Pedido recusado. O e-mail automático sai quando o SMTP estiver configurado (veja o histórico); senão, copie o texto pronto.",
  cancelar: "Pedido cancelado.",
  reabrir: "Pedido reaberto com novo prazo.",
  retirar: "Matéria tirada do ar e pedido encerrado.",
  antecipar: "Fim antecipado: a matéria já saiu do site e do sitemap. A varredura (a cada 30 min, ou o botão abaixo) encerra o pedido e manda o e-mail ao cliente.",
  varrer: "Varredura feita: prazos, pagamentos, agendadas e vencidas conferidos.",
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
    else erro = await decidir(id, intent as Acao, { motivos: f.getAll("motivo").map(String), nota: String(f.get("nota") ?? ""), valorCentavos });
  } else if (intent === "cancelar") erro = await cancelar(id);
  else if (intent === "reabrir") erro = await reabrir(id);
  else if (intent === "retirar") await retirar(id, "manual");
  else if (intent === "antecipar") erro = await anteciparFim(id);
  else if (intent === "varrer") {
    await varrer();
    return volta("varrer");
  }
  else if (intent === "conferir") {
    const res = await conciliar(id).catch((e) => `erro: ${(e as Error).message}`);
    return data({ erro: null, info: `Conferência: ${res}.` });
  } else erro = "Ação desconhecida.";

  if (erro) return data({ erro, info: null }, { status: 400 });
  // E-mail automático ao cliente (aprovado, ajuste, recusado, reaberto). Sem SMTP, fica o "Texto pronto".
  if (["aprovar", "ajuste", "recusar", "reabrir"].includes(intent)) await avisarCliente(id);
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="order-last flex min-w-0 flex-col gap-4 lg:order-none">
          <Conteudo d={d} />
        </div>
        <div className="order-first flex flex-col gap-4 self-start lg:sticky lg:top-6 lg:order-none">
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
          ENVIO {p.submissions} · {when(p.submittedAt)} · {contarPalavras(p.bodyText ?? "")} PALAVRAS · {p.images.length} IMAGEM(NS) · {p.links.length} LINK(S)
          {p.advertiser ? ` · ANUNCIANTE: ${p.advertiser.toUpperCase()}` : ""}
        </p>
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

      {p.links.length > 0 && (
        <Card title="Links">
          <ul className="flex flex-col divide-y divide-line text-sm">
            {p.links.map((l) => (
              <li key={l.url} className="flex flex-col gap-0.5 py-2">
                <span className="text-paper">{l.label || "(sem texto)"}</span>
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

function Situacao({ d }: { d: D }) {
  const { p } = d;
  const nav = useNavigation();
  const ocupado = nav.state !== "idle";
  const [aberto, setAberto] = useState<"aprovar" | "ajuste" | "recusar" | null>(null);
  const [valor, setValor] = useState("");
  const tabela = p.package && p.duration ? precoCentavos(p.package, p.duration, d.precos) : null;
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
          <dd className="text-paper">{EDITORIAS.find((e) => e.slug === p.section)?.nome ?? "—"}</dd>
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
                        <Field label="Valor combinado (R$, opcional)" hint={`Vazio = tabela (${tabela ? formatarReais(tabela) : "—"}). Use 1,00 para o teste.`}>
                          <input name="valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={inputCls} />
                        </Field>
                        <p className="font-mono text-xs text-paper">
                          SERÁ COBRADO:{" "}
                          <strong className="text-acc">
                            {valor.trim() ? (lerReais(valor) ? formatarReais(lerReais(valor)!) : "valor inválido") : tabela ? formatarReais(tabela) : "—"}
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

      {p.status === "expirado" && (
        <Form method="post">
          <input type="hidden" name="intent" value="reabrir" />
          <Button disabled={ocupado}>Reabrir (novo prazo)</Button>
        </Form>
      )}

      {(p.status === "pago" || p.status === "no_ar") && (
        <Card title="Publicação">
          <div className="flex flex-col gap-3 text-sm">
            {d.urlMateria && (
              <a href={d.urlMateria} target="_blank" rel="noopener" className="font-mono text-xs font-bold text-acc hover:text-paper">
                VER MATÉRIA ↗
              </a>
            )}
            <p className="text-body">
              Publicada em {quandoBR(p.publishAt ?? p.paidAt)} · {p.liveUntil ? `sai do ar em ${diaBR(p.liveUntil)}` : "permanente"}
            </p>
            <Form method="post" onSubmit={(e) => !confirm("Antecipar o fim para agora? A matéria sai do ar como num vencimento normal e o cliente recebe o e-mail de encerramento.") && e.preventDefault()}>
              <input type="hidden" name="intent" value="antecipar" />
              <Button disabled={ocupado}>Antecipar o fim (vencer agora)</Button>
            </Form>
            <Form method="post" onSubmit={(e) => !confirm("Tirar a matéria do ar agora? Não há reembolso automático.") && e.preventDefault()}>
              <input type="hidden" name="intent" value="retirar" />
              <Button tone="danger" disabled={ocupado}>
                Tirar do ar agora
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
        <Copiar valor={d.texto} multilinha rotulo="Copiar texto" />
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
