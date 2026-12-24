// Painel: pedidos de matéria patrocinada (docs/patrocinado.md, PT11). Criar link, números do mês e
// fila por situação. Agenda, preços, textos e ajustes ficam nas outras abas de Anúncios (anuncios-*.tsx).
import { useState } from "react";
import { data, Form, Link } from "react-router";
import type { Route } from "./+types/patrocinado";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle, Pill, Stat, when } from "~/components/admin-ui";
import { cx } from "~/components/ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { DURACOES, PACOTES } from "~/patrocinado/config";
import { mailConfigured } from "~/lib/mail.server";
import { avisarCliente } from "~/patrocinado/avisos.server";
import { mpConfigurado } from "~/patrocinado/mercadopago.server";
import { contagens, contarSiteNaoAbertos, criarPedido, listarPedidos, recebidoNoMes } from "~/patrocinado/pedidos.server";
import { aPartirDe, formatarReais, precoCentavos } from "~/patrocinado/precos";
import { carregarPrecos } from "~/patrocinado/precos.server";
import { comAssinatura } from "~/patrocinado/modelos";
import { SITE } from "~/lib/site";
import { textoInicial } from "~/patrocinado/textos";
import type { Status } from "~/patrocinado/tipos";
import { Copiar, CopiarFormatado } from "~/patrocinado/ui";

export const meta = () => adminMeta("Pedidos patrocinados");

const ABAS: [string, string, Status[]][] = [
  ["analise", "Em análise", ["em_analise"]],
  ["cliente", "Esperando cliente", ["aguardando_envio", "ajuste"]],
  ["pagamento", "Pagamento", ["aguardando_pagamento"]],
  ["no-ar", "No ar", ["pago", "no_ar"]],
  ["encerrados", "Encerrados", ["encerrado", "recusado", "expirado", "cancelado"]],
];

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const aba = ABAS.find(([k]) => k === new URL(request.url).searchParams.get("aba")) ?? ABAS[0];
  const [pedidos, cont, mes, precos, naoAbertos] = await Promise.all([
    listarPedidos(aba[2]),
    contagens(),
    recebidoNoMes(),
    carregarPrecos(),
    contarSiteNaoAbertos().catch(() => 0),
  ]);
  return {
    naoAbertos,
    aba: aba[0],
    cont,
    mes,
    mp: mpConfigurado(),
    mail: mailConfigured(),
    pedidos: pedidos.map((p) => ({
      id: p.id,
      status: p.status,
      quem: p.advertiser || p.contactName || p.contactEmail,
      pacote: p.package,
      duracao: p.duration,
      valor: p.priceCents ?? (p.package && p.duration ? precoCentavos(p.package, p.duration, precos) : null),
      enviado: p.submittedAt,
      criado: p.createdAt,
      site: p.origin === "site",
      lead: p.lead,
      bloqueios: p.checkResult.filter((c) => c.level === "bloqueio").length,
      alertas: p.checkResult.filter((c) => c.level === "alerta").length,
      checado: p.checkResult.length > 0,
    })),
  };
}

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const email = String(f.get("email") ?? "").trim();
  const nome = String(f.get("nome") ?? "").trim().slice(0, 120);
  const nota = String(f.get("nota") ?? "").trim().slice(0, 1000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return data({ erro: "Informe o e-mail de quem pediu.", criado: null }, { status: 400 });
  const r = await criarPedido({ contactEmail: email, contactName: nome, adminNote: nota });
  const enviar = f.get("enviar") === "1" && mailConfigured();
  if (enviar) await avisarCliente(r.id);
  return { erro: null, criado: { id: r.id, url: r.url, email: comAssinatura(textoInicial(nome || null, r.url, aPartirDe(await carregarPrecos())), SITE.url, SITE.email), enviado: enviar } };
}

export default function AdminPatrocinado({ loaderData: d, actionData }: Route.ComponentProps) {
  const [novo, setNovo] = useState(Boolean(actionData));
  const n = (ss: Status[]) => ss.reduce((s, x) => s + (d.cont[x] ?? 0), 0);
  return (
    <>
      <PageTitle
        aside={
          <Button tone="primary" type="button" onClick={() => setNovo((v) => !v)} aria-expanded={novo}>
            + Novo pedido
          </Button>
        }
      >
        Pedidos
      </PageTitle>

      {!d.mp && (
        <Notice tone="warn">
          Mercado Pago não configurado: cadastre MERCADO_PAGO_ACCESS_TOKEN no Coolify. Sem ele dá para criar links e analisar, mas não aprovar (gerar
          pagamento).
        </Notice>
      )}

      {!d.mail && (
        <Notice tone="warn">
          E-mails automáticos desligados: cadastre SMTP_HOST, SMTP_PORT, SMTP_USER e SMTP_PASSWORD no Coolify (caixa contato@). Até lá, use o
          botão "Copiar texto" de cada pedido.
        </Notice>
      )}

      {novo && (
        <Card title="Novo pedido">
          {actionData?.criado ? (
            <div className="flex flex-col gap-4">
              <Notice>
                Link do pedido #{actionData.criado.id} criado.{" "}
                {actionData.criado.enviado
                  ? "O link já foi enviado por e-mail ao cliente (confira o histórico do pedido). Se quiser, responda também o e-mail original com o texto abaixo."
                  : "Cole o texto abaixo na resposta do e-mail."}
              </Notice>
              <Field label="Link pessoal (vale 7 dias)">
                <Copiar valor={actionData.criado.url} rotulo="Copiar link" />
              </Field>
              <Field label="Texto pronto do e-mail">
                <CopiarFormatado html={actionData.criado.email.html} textoSimples={actionData.criado.email.simples} rotulo="Copiar texto do e-mail" />
              </Field>
              <Link to={`/admin/patrocinado/${actionData.criado.id}`} className="font-mono text-xs font-bold text-acc hover:text-paper">
                ABRIR O PEDIDO →
              </Link>
            </div>
          ) : (
            <Form method="post" className="grid gap-4 sm:grid-cols-2">
              {actionData?.erro && (
                <div className="sm:col-span-2">
                  <Notice tone="warn">{actionData.erro}</Notice>
                </div>
              )}
              <Field label="E-mail de quem pediu">
                <input name="email" type="email" required className={inputCls} />
              </Field>
              <Field label="Nome (opcional)">
                <input name="nome" className={inputCls} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Observação interna (opcional)">
                  <textarea name="nota" rows={2} className={inputCls} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-body sm:col-span-2">
                <input type="checkbox" name="enviar" value="1" defaultChecked={d.mail} disabled={!d.mail} className="accent-[var(--color-acc)]" />
                Enviar o link por e-mail ao cliente agora{!d.mail && " (precisa das variáveis SMTP_* no Coolify)"}
              </label>
              <Button tone="primary" className="self-start">
                Criar link
              </Button>
            </Form>
          )}
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Em análise" value={n(["em_analise"])} tone={n(["em_analise"]) > 0 ? "warn" : undefined} />
        <Stat label="Aguardando pagamento" value={n(["aguardando_pagamento"])} />
        <Stat label="No ar" value={n(["pago", "no_ar"])} />
        <Stat
          label="Recebido no mês"
          value={
            <>
              {formatarReais(d.mes.bruto)}
              <span className="mt-1 block font-mono text-xs text-muted">líquido {formatarReais(d.mes.liquido)}</span>
            </>
          }
        />
      </div>

      <nav className="flex flex-wrap gap-1">
        {ABAS.map(([k, label, ss]) => (
          <Link
            key={k}
            to={`?aba=${k}`}
            className={cx("px-3 py-2 font-mono text-xs font-bold uppercase", d.aba === k ? "bg-acc text-ink" : "border border-line text-body hover:text-acc")}
          >
            {label} ({n(ss)})
          </Link>
        ))}
      </nav>

      {d.naoAbertos > 0 && (
        <p className="text-xs text-muted">
          {d.naoAbertos} pedido{d.naoAbertos > 1 ? "s" : ""} pelo site ainda não aberto{d.naoAbertos > 1 ? "s" : ""} (cancelado{d.naoAbertos > 1 ? "s" : ""} sozinho{d.naoAbertos > 1 ? "s" : ""} depois de 48 h).
        </p>
      )}

      <ul className="flex flex-col divide-y divide-line border border-line">
        {d.pedidos.map((p) => (
          <li key={p.id}>
            <Link to={`/admin/patrocinado/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm hover:bg-ink-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold text-paper">
                  {p.site && <span className="mr-2 border border-line-soft px-1.5 font-mono text-[10px] font-bold text-body">SITE</span>}
                  {p.quem}
                </span>
                <span className="font-mono text-[11px] text-muted">
                  #{p.id}
                  {p.lead ? ` · ${TIPO_LEAD[p.lead.tipo]}${p.lead.link ? ` · ${p.lead.link.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}` : ""}` : ""}
                  {p.pacote ? ` · ${PACOTES[p.pacote].nome.replace("Matéria ", "").toUpperCase()}` : ""}
                  {p.duracao ? ` · ${DURACOES[p.duracao].nome.toUpperCase()}` : ""}
                  {p.valor ? ` · ${formatarReais(p.valor)}` : ""}
                  {p.enviado ? ` · enviado ${when(p.enviado)}` : ` · criado ${when(p.criado)}`}
                </span>
              </span>
              {p.checado && (
                <span className={cx("font-mono text-[11px] font-bold", p.bloqueios || p.alertas ? "text-warn" : "text-acc")}>
                  {p.bloqueios ? "✕ BLOQUEIO" : p.alertas ? `▲ ${p.alertas} ALERTA${p.alertas > 1 ? "S" : ""}` : "✓ OK"}
                </span>
              )}
              <Pill status={p.status} />
            </Link>
          </li>
        ))}
        {d.pedidos.length === 0 && <li className="p-6 text-center text-muted">Nada aqui.</li>}
      </ul>
    </>
  );
}

const TIPO_LEAD = { jogo: "MEU JOGO", loja: "LOJA/PRODUTO", evento: "EVENTO", outro: "OUTRO" } as const;
