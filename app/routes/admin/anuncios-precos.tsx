// Painel → Anúncios → Preços e textos: tabela de preços, modelos de resposta e assinatura do Zoho.
import { useState } from "react";
import { data, Form } from "react-router";
import type { Route } from "./+types/anuncios-precos";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { SITE } from "~/lib/site";
import { DURACOES, EXTRAS, PACOTES } from "~/patrocinado/config";
import { assinaturaHtml, modeloHtml, modelosDeResposta, type Modelo } from "~/patrocinado/modelos";
import { CODIGOS_EXTRA, formatarReais, lerReais, TABELA_PADRAO, type TabelaPrecos } from "~/patrocinado/precos";
import { carregarPrecos, salvarPrecos } from "~/patrocinado/precos.server";
import { aplicarTabelaPromo, enviarPromocao, painelPromocao, promocaoNoAprovado } from "~/patrocinado/promocao.server";
import { PromocaoCard } from "~/patrocinado/promocao-card";
import { Copiar, CopiarFormatado } from "~/patrocinado/ui";

export const meta = () => adminMeta("Preços e textos");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const [precos, promo] = await Promise.all([carregarPrecos(), painelPromocao()]);
  return {
    precos,
    promo,
    padrao: TABELA_PADRAO,
    modelos: modelosDeResposta(SITE.url, precos).map((m) => ({ ...m, html: modeloHtml(m.texto, SITE.url, SITE.email) })),
    assinatura: assinaturaHtml(SITE.url, SITE.email),
  };
}

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const intent = String(f.get("intent") ?? "");
  if (intent.startsWith("promo_")) {
    const falhou = (erro: string) => data({ erro, precosOk: null, promoOk: null }, { status: 400 });
    if (intent === "promo_tabela") {
      const erro = await aplicarTabelaPromo();
      return erro ? falhou(erro) : { erro: null, precosOk: null, promoOk: "Tabela da promoção no ar." };
    }
    if (f.get("confirmo") !== "1") return falhou("Marque a caixa de confirmação antes de enviar.");
    if (intent === "promo_enviar") {
      const r = await enviarPromocao(f.getAll("id").map(Number));
      return typeof r === "string" ? falhou(r) : { erro: null, precosOk: null, promoOk: `Enviando ${r} e-mail(s), um a cada 2 segundos ou pouco mais. Recarregue a página para acompanhar.` };
    }
    if (intent === "promo_aprovado") {
      const erro = await promocaoNoAprovado(Number(f.get("id")), f.get("por_fora") === "1");
      return erro ? falhou(erro) : { erro: null, precosOk: null, promoOk: "Preço novo aplicado, prazo reaberto e e-mail enviado." };
    }
  }
  if (f.get("intent") === "precos" || f.get("intent") === "precos_padrao") {
    if (f.get("intent") === "precos_padrao") {
      await salvarPrecos(null);
      return { erro: null, promoOk: null, precosOk: "Preços voltaram ao padrão." };
    }
    const ler = (k: string, min: number) => {
      const v = String(f.get(k) ?? "").trim();
      const c = v === "0" || v === "0,00" ? 0 : lerReais(v);
      return c != null && c >= min ? c : null;
    };
    const t: TabelaPrecos = {
      pacotes: { pequena: ler("p_pequena", 100) ?? -1, maior: ler("p_maior", 100) ?? -1, vitrine: ler("p_vitrine", 100) ?? -1 },
      duracoes: { "6m": ler("d_6m", 0) ?? -1, "12m": ler("d_12m", 0) ?? -1, perm: ler("d_perm", 0) ?? -1 },
      prorrogacao: { "6m": ler("r_6m", 100) ?? -1, "12m": ler("r_12m", 100) ?? -1, perm: ler("r_perm", 100) ?? -1 },
      extras: {} as TabelaPrecos["extras"],
      extrasAtivos: {} as TabelaPrecos["extrasAtivos"],
    };
    for (const c of CODIGOS_EXTRA) {
      t.extrasAtivos[c] = f.get(`ea_${c}`) === "1";
      t.extras[c] = Object.fromEntries(Object.keys(EXTRAS[c].opcoes).map((o) => [o, ler(`e_${c}_${o}`, 100) ?? -1]));
    }
    if ([...Object.values(t.pacotes), ...Object.values(t.duracoes), ...Object.values(t.prorrogacao), ...CODIGOS_EXTRA.flatMap((c) => Object.values(t.extras[c]))].some((x) => x < 0))
      return data({ erro: "Preço inválido: use o formato 49,90 (pacotes a partir de 1,00; tempo no ar pode ser 0).", precosOk: null, promoOk: null }, { status: 400 });
    await salvarPrecos(t);
    return { erro: null, promoOk: null, precosOk: "Preços salvos. Valem para os próximos pedidos aprovados (os já aprovados mantêm o valor)." };
  }
  return data({ erro: "Ação desconhecida.", precosOk: null, promoOk: null }, { status: 400 });
}

export default function AdminAnunciosPrecos({ loaderData: d, actionData }: Route.ComponentProps) {
  return (
    <>
      <PageTitle>Preços e textos</PageTitle>
      {actionData?.erro && <Notice tone="warn">{actionData.erro}</Notice>}
      {actionData?.promoOk && <Notice>{actionData.promoOk}</Notice>}
      {d.promo && <PromocaoCard d={d.promo} />}
      <Precos precos={d.precos} padrao={d.padrao} msg={actionData?.precosOk ?? undefined} />
      <Modelos modelos={d.modelos} assinatura={d.assinatura} />
    </>
  );
}

const reais = (c: number) => (c / 100).toFixed(2).replace(".", ",");

function Precos({ precos, padrao, msg }: { precos: TabelaPrecos; padrao: TabelaPrecos; msg?: string }) {
  const [aberto, setAberto] = useState(Boolean(msg));
  const campos: [string, string, number, number][] = [
    ["p_pequena", `${PACOTES.pequena.nome} (inclui 6 meses)`, precos.pacotes.pequena, padrao.pacotes.pequena],
    ["p_maior", `${PACOTES.maior.nome} (inclui 6 meses)`, precos.pacotes.maior, padrao.pacotes.maior],
    ["p_vitrine", `${PACOTES.vitrine.nome} (inclui 6 meses)`, precos.pacotes.vitrine, padrao.pacotes.vitrine],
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
        <Form key={JSON.stringify(precos)} method="post" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {campos.map(([k, nome, v, pd]) => (
            <Field key={k} label={nome} hint={`padrão ${formatarReais(pd)}`}>
              <input name={k} defaultValue={reais(v)} inputMode="decimal" required className={inputCls} />
            </Field>
          ))}
          <div className="flex flex-col gap-4 border-t border-line pt-4 sm:col-span-2 lg:col-span-4">
            <p className="font-mono text-xs font-bold uppercase text-body">Extras (período curto, com o selo Publicidade)</p>
            {CODIGOS_EXTRA.map((c) => (
              <div key={c} className="flex flex-col gap-2 border border-line-soft p-3">
                <label className="flex min-h-9 items-center gap-2 font-mono text-xs font-bold uppercase text-paper">
                  <input type="checkbox" name={`ea_${c}`} value="1" defaultChecked={precos.extrasAtivos[c]} className="size-4 accent-[var(--color-acc)]" />
                  Oferecer: {EXTRAS[c].nome}
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {Object.entries(EXTRAS[c].opcoes).map(([o, cfg]) => (
                    <Field key={o} label={cfg.rotulo} hint={`padrão ${formatarReais(padrao.extras[c][o])}`}>
                      <input name={`e_${c}_${o}`} defaultValue={reais(precos.extras[c][o])} inputMode="decimal" required className={inputCls} />
                    </Field>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
            {/* o intent fica nos botões: um campo escondido com o mesmo nome venceria o do "Voltar ao padrão" */}
            <Button tone="primary" name="intent" value="precos">Salvar preços</Button>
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
        Escolha o caso, clique em “Copiar formatado”, cole na resposta do Zoho e troque o [nome]. Já vai com links e a assinatura com a logo. Para quem vai seguir para o pagamento, depois use “+ Novo pedido” na aba Pedidos: o link pessoal sai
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
