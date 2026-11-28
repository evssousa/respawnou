// Painel: pedidos de matéria patrocinada (docs/patrocinado.md, PT11). Criar link, números do mês e fila por situação.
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
import { contagens, criarPedido, listarPedidos, recebidoNoMes } from "~/patrocinado/pedidos.server";
import { aPartirDe, formatarReais, lerReais, precoCentavos, TABELA_PADRAO, type TabelaPrecos } from "~/patrocinado/precos";
import { carregarPrecos, salvarPrecos } from "~/patrocinado/precos.server";
import { assinaturaHtml, modeloHtml, modelosDeResposta, type Modelo } from "~/patrocinado/modelos";
import { limparCacheKit } from "~/midia-kit/dados.server";
import { definirKitAtivo, kitAtivo, lerManual, salvarManual } from "~/midia-kit/manual.server";
import { estadoManual, todayInBrazil, type ManualKit } from "~/midia-kit/regras";
import { SITE } from "~/lib/site";
import { textoInicial } from "~/patrocinado/textos";
import type { Status } from "~/patrocinado/tipos";
import { Copiar, CopiarFormatado } from "~/patrocinado/ui";

export const meta = () => adminMeta("Patrocinado");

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
  const [pedidos, cont, mes, precos] = await Promise.all([listarPedidos(aba[2]), contagens(), recebidoNoMes(), carregarPrecos()]);
  return {
    aba: aba[0],
    cont,
    mes,
    mp: mpConfigurado(),
    mail: mailConfigured(),
    precos,
    padrao: TABELA_PADRAO,
    modelos: modelosDeResposta(SITE.url, aPartirDe(precos)).map((m) => ({ ...m, html: modeloHtml(m.texto, SITE.url, SITE.email) })),
    assinatura: assinaturaHtml(SITE.url, SITE.email),
    kit: await lerManual(),
    kitAtivo: await kitAtivo(),
    hoje: todayInBrazil(),
    pedidos: pedidos.map((p) => ({
      id: p.id,
      status: p.status,
      quem: p.advertiser || p.contactName || p.contactEmail,
      pacote: p.package,
      duracao: p.duration,
      valor: p.priceCents ?? (p.package && p.duration ? precoCentavos(p.package, p.duration, precos) : null),
      enviado: p.submittedAt,
      criado: p.createdAt,
      bloqueios: p.checkResult.filter((c) => c.level === "bloqueio").length,
      alertas: p.checkResult.filter((c) => c.level === "alerta").length,
      checado: p.checkResult.length > 0,
    })),
  };
}

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  if (f.get("intent") === "kit-ativo") {
    const ligar = f.get("ligar") === "1";
    await definirKitAtivo(ligar);
    return { erro: null, criado: null, kitOk: ligar ? "Mídia kit ATIVADO: público e /anuncie já mostram." : "Mídia kit desativado: só você vê a página." };
  }
  if (f.get("intent") === "midia-kit") {
    const hoje = todayInBrazil();
    const item = (k: string) => {
      const v = String(f.get(`${k}_valor`) ?? "").trim();
      const d = String(f.get(`${k}_data`) ?? "").trim();
      const valor = v === "" ? null : Number(v.replace(/\D/g, ""));
      return { valor: valor != null && Number.isFinite(valor) && valor >= 0 ? valor : null, data: /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= hoje ? d : null };
    };
    const m: ManualKit = { instagram: item("instagram"), indexadas: item("indexadas") };
    await salvarManual(m);
    limparCacheKit();
    return { erro: null, criado: null, kitOk: "Números do mídia kit salvos." };
  }
  if (f.get("intent") === "precos" || f.get("intent") === "precos_padrao") {
    if (f.get("intent") === "precos_padrao") {
      await salvarPrecos(null);
      return { erro: null, criado: null, precosOk: "Preços voltaram ao padrão." };
    }
    const ler = (k: string, min: number) => {
      const v = String(f.get(k) ?? "").trim();
      const c = v === "0" || v === "0,00" ? 0 : lerReais(v);
      return c != null && c >= min ? c : null;
    };
    const t: TabelaPrecos = {
      pacotes: { pequena: ler("p_pequena", 100) ?? -1, maior: ler("p_maior", 100) ?? -1 },
      duracoes: { "6m": ler("d_6m", 0) ?? -1, "12m": ler("d_12m", 0) ?? -1, perm: ler("d_perm", 0) ?? -1 },
      prorrogacao: { "6m": ler("r_6m", 100) ?? -1, "12m": ler("r_12m", 100) ?? -1, perm: ler("r_perm", 100) ?? -1 },
    };
    if ([...Object.values(t.pacotes), ...Object.values(t.duracoes), ...Object.values(t.prorrogacao)].some((x) => x < 0))
      return data({ erro: "Preço inválido: use o formato 49,90 (pacotes a partir de 1,00; tempo no ar pode ser 0).", criado: null }, { status: 400 });
    await salvarPrecos(t);
    return { erro: null, criado: null, precosOk: "Preços salvos. Valem para os próximos pedidos aprovados (os já aprovados mantêm o valor)." };
  }
  const email = String(f.get("email") ?? "").trim();
  const nome = String(f.get("nome") ?? "").trim().slice(0, 120);
  const nota = String(f.get("nota") ?? "").trim().slice(0, 1000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return data({ erro: "Informe o e-mail de quem pediu.", criado: null }, { status: 400 });
  const r = await criarPedido({ contactEmail: email, contactName: nome, adminNote: nota });
  const enviar = f.get("enviar") === "1" && mailConfigured();
  if (enviar) await avisarCliente(r.id);
  return { erro: null, criado: { id: r.id, url: r.url, texto: textoInicial(nome || null, r.url, aPartirDe(await carregarPrecos())), enviado: enviar } };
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
        Patrocinado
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
                <Copiar valor={actionData.criado.texto} multilinha rotulo="Copiar texto" />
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

      <Modelos modelos={d.modelos} assinatura={d.assinatura} />

      <KitCard kit={d.kit} ativo={d.kitAtivo} hoje={d.hoje} msg={actionData && "kitOk" in actionData ? actionData.kitOk : undefined} />

      <Precos precos={d.precos} padrao={d.padrao} msg={actionData && "precosOk" in actionData ? actionData.precosOk : undefined} />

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

      <ul className="flex flex-col divide-y divide-line border border-line">
        {d.pedidos.map((p) => (
          <li key={p.id}>
            <Link to={`/admin/patrocinado/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm hover:bg-ink-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold text-paper">{p.quem}</span>
                <span className="font-mono text-[11px] text-muted">
                  #{p.id}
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

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

function Precos({ precos, padrao, msg }: { precos: TabelaPrecos; padrao: TabelaPrecos; msg?: string }) {
  const [aberto, setAberto] = useState(Boolean(msg));
  const campos: [string, string, number, number][] = [
    ["p_pequena", `${PACOTES.pequena.nome} (inclui 6 meses)`, precos.pacotes.pequena, padrao.pacotes.pequena],
    ["p_maior", `${PACOTES.maior.nome} (inclui 6 meses)`, precos.pacotes.maior, padrao.pacotes.maior],
    ["d_6m", `Acréscimo: ${DURACOES["6m"].nome}`, precos.duracoes["6m"], padrao.duracoes["6m"]],
    ["d_12m", `Acréscimo: ${DURACOES["12m"].nome}`, precos.duracoes["12m"], padrao.duracoes["12m"]],
    ["d_perm", `Acréscimo: ${DURACOES.perm.nome}`, precos.duracoes.perm, padrao.duracoes.perm],
    ["r_6m", "Prorrogar +6 meses", precos.prorrogacao["6m"], padrao.prorrogacao["6m"]],
    ["r_12m", "Prorrogar +12 meses", precos.prorrogacao["12m"], padrao.prorrogacao["12m"]],
    ["r_perm", "Prorrogar: tornar permanente", precos.prorrogacao.perm, padrao.prorrogacao.perm],
  ];
  return (
    <Card title="Preços">
      <div className="flex flex-wrap items-center gap-3 text-sm text-body">
        <span>
          {campos
            .slice(0, 2)
            .map(([, n, v]) => `${n.split(" (")[0]}: ${formatarReais(v)}`)
            .join(" · ")}{" "}
          · 12 meses + {formatarReais(precos.duracoes["12m"])} · permanente + {formatarReais(precos.duracoes.perm)} · prorrogar a partir de{" "}
          {formatarReais(Math.min(...Object.values(precos.prorrogacao)))}
        </span>
        <Button type="button" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>
          {aberto ? "Fechar" : "Mudar preços"}
        </Button>
      </div>
      {msg && (
        <div className="mt-3">
          <Notice>{msg}</Notice>
        </div>
      )}
      {aberto && (
        <Form method="post" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="intent" value="precos" />
          {campos.map(([k, nome, v, pd]) => (
            <Field key={k} label={nome} hint={`padrão ${formatarReais(pd)}`}>
              <input name={k} defaultValue={reais(v)} inputMode="decimal" required className={inputCls} />
            </Field>
          ))}
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
            <Button tone="primary">Salvar preços</Button>
            <Button name="intent" value="precos_padrao" formNoValidate>
              Voltar ao padrão
            </Button>
          </div>
          <p className="text-xs text-muted sm:col-span-2 lg:col-span-4">
            Valem na hora para o link do cliente, os termos, os e-mails e as próximas aprovações. Pedido já aprovado mantém o valor aprovado.
          </p>
        </Form>
      )}
    </Card>
  );
}

function Modelos({ modelos, assinatura }: { modelos: (Modelo & { html: string })[]; assinatura: string }) {
  return (
    <Card title="Modelos de resposta (e-mails que chegam)">
      <p className="mb-3 text-sm text-body">
        Escolha o caso, clique em “Copiar formatado”, cole na resposta do Zoho e troque o [nome]. Já vai com links e a assinatura com a logo. Para quem vai seguir para o pagamento, depois use “+ Novo pedido”: o link pessoal sai
        sozinho por e-mail.
      </p>
      <div className="flex flex-col divide-y divide-line border-y border-line">
        {modelos.map((m) => (
          <details key={m.id} className="group py-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2">
              <span className="flex flex-col">
                <span className="font-semibold text-paper">{m.titulo}</span>
                <span className="text-xs text-muted">{m.quando}</span>
              </span>
              <span aria-hidden className="font-mono text-acc group-open:rotate-45">+</span>
            </summary>
            <div className="flex flex-col gap-3 pb-3">
              <Field label="Assunto">
                <Copiar valor={m.assunto} rotulo="Copiar assunto" />
              </Field>
              <Field label="Resposta (como fica no e-mail)">
                <CopiarFormatado html={m.html} textoSimples={m.texto} />
              </Field>
              <details className="text-xs text-muted">
                <summary className="cursor-pointer">Texto simples (sem formatação)</summary>
                <div className="mt-2">
                  <Copiar valor={m.texto} multilinha rotulo="Copiar texto simples" />
                </div>
              </details>
            </div>
          </details>
        ))}
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer font-mono text-xs font-bold uppercase text-acc">Assinatura para o Zoho (cadastrar uma vez)</summary>
        <div className="mt-3 flex flex-col gap-2 text-sm text-body">
          <p>
            Copie e cole em Zoho Mail → Configurações → Assinatura (escolha a do endereço contato@respawnou.com.br). Assim todo e-mail que você
            responder sai com a assinatura. Se usar a assinatura do Zoho, ao colar um modelo apague a assinatura que vem junto.
          </p>
          <CopiarFormatado html={assinatura} textoSimples={"Equipe Respawnou\nrespawnou.com.br · contato@respawnou.com.br"} rotulo="Copiar assinatura" />
        </div>
      </details>
    </Card>
  );
}

function KitCard({ kit, ativo, hoje, msg }: { kit: ManualKit; ativo: boolean; hoje: string; msg?: string }) {
  const linhas: [keyof ManualKit, string][] = [
    ["instagram", "Seguidores no Instagram"],
    ["indexadas", "Páginas no Google (Search Console → Páginas → Indexadas)"],
  ];
  return (
    <Card title="Mídia kit">
      <Form method="post" className="mb-4 flex flex-wrap items-center gap-3">
        <input type="hidden" name="intent" value="kit-ativo" />
        <input type="hidden" name="ligar" value={ativo ? "0" : "1"} />
        <Pill status={ativo ? "published" : "draft"} />
        <span className="text-sm text-body">
          {ativo ? "Ativo: aparece no /anuncie e qualquer pessoa abre /midia-kit." : "Desativado: o público é mandado para o /anuncie; só você vê a página."}
        </span>
        <Button tone={ativo ? "danger" : "primary"}>{ativo ? "Desativar" : "Ativar mídia kit"}</Button>
      </Form>
      <p className="mb-3 font-mono text-xs font-bold uppercase text-body">Números que você informa</p>
      {msg && (
        <div className="mb-3">
          <Notice>{msg}</Notice>
        </div>
      )}
      <Form method="post" className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="intent" value="midia-kit" />
        {linhas.map(([k, rotulo]) => {
          const estado = estadoManual(kit[k], hoje);
          return (
            <div key={k} className="flex flex-col gap-2 sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-4">
              <Field label={rotulo}>
                <input name={`${k}_valor`} type="number" min={0} defaultValue={kit[k].valor ?? ""} className={inputCls} />
              </Field>
              <Field label="Contado em" hint={estado === "vencido" ? undefined : "Aparece no kit por 90 dias."}>
                <input name={`${k}_data`} type="date" max={hoje} defaultValue={kit[k].data ?? hoje} className={inputCls} />
              </Field>
              {estado === "vencido" && (
                <div className="sm:col-span-2">
                  <Notice tone="warn">Vencido: atualize para voltar a aparecer.</Notice>
                </div>
              )}
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button tone="primary">Salvar números</Button>
          <a href="/midia-kit" target="_blank" rel="noopener" className="font-mono text-xs font-bold text-acc hover:text-paper">
            ABRIR MÍDIA KIT ↗
          </a>
        </div>
      </Form>
    </Card>
  );
}
