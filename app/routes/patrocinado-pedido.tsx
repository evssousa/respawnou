// Link pessoal do cliente de matéria patrocinada (docs/patrocinado.md, PT5). Fora do menu e do sitemap, noindex,
// Disallow no robots.txt, sem contagem de visitas, sem GA e sem anúncios.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { data, Form, Link, redirect, useFetcher, useNavigation } from "react-router";
import type { Route } from "./+types/patrocinado-pedido";
import { BodyBlock } from "~/components/BodyBlock";
import { ExtrasPedido, totalExtras, type ItemCatalogo } from "~/components/patrocinado/ExtrasPedido";
import { Faixa, Opcao, inputCls, rotulo } from "~/components/patrocinado/form-ui";
import { SectionTitle } from "~/components/ui";
import { sameOrigin } from "~/lib/admin/auth.server";
import { hasDatabase, query } from "~/lib/db.server";
import { apagarImagem, guardarImagem, urlCliente } from "~/patrocinado/arquivos.server";
import { confirmarAbertura } from "~/patrocinado/autoatendimento.server";
import { validarEnvio, ERRO_TEXTO_LONGO, MAX_CARACTERES_TEXTO } from "~/patrocinado/checagem";
import { errosDoBotao, extrasValidos } from "~/patrocinado/extras";
import { aceitaExtras, boostsDoPedido, estadoDoBoost, iniciarExtras, proximasVagas } from "~/patrocinado/extras.server";
import { idDaImagem, idsNoTexto, marcaImagem, textoParaBlocos, tirarMarca } from "~/patrocinado/formato";
import { DURACOES, EDITORIAS, EXTRAS, ROTA_INICIO, SECAO_DESTINO, FRASE_FATURA, MAX_ENVIO_BYTES, MOTIVOS_AJUSTE, MOTIVOS_RECUSA, PACOTES, PLATAFORMAS_VITRINE, RESPOSTA_DIAS_UTEIS, ROTA_TERMOS, SITE_NOME } from "~/patrocinado/config";
import { adicionarImagem, pedidoPorToken, removerImagem, salvarEnvio } from "~/patrocinado/pedidos.server";
import { contarPalavras, diaBR, formatarReais, precoCentavos, quandoBR, type TabelaPrecos } from "~/patrocinado/precos";
import { carregarPrecos } from "~/patrocinado/precos.server";
import { conciliar, conciliarPagamentosAvulsos } from "~/patrocinado/publicar.server";
import { iniciarProrrogacao, podeProrrogar } from "~/patrocinado/prorrogacao.server";
import { avisarCliente, avisarDono } from "~/patrocinado/avisos.server";
import type { Duracao, ExtraCodigo, ExtraPedido, FichaJogo, ImagemPedido, LinkPedido, Pacote, Status } from "~/patrocinado/tipos";
import { lerFicha, rotuloLoja, SITUACOES, PRECOS } from "~/patrocinado/vitrine";

const NOINDEX = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" };

export const meta = () => [{ title: `Seu pedido de publicidade · ${SITE_NOME}` }, { name: "robots", content: "noindex, nofollow" }];

export function headers({ loaderHeaders, actionHeaders }: Route.HeadersArgs) {
  // Junta os dois: no GET o actionHeaders vem vazio e não pode apagar o Cache-Control/X-Robots-Tag do loader.
  const h = new Headers(loaderHeaders);
  actionHeaders?.forEach((v, k) => h.set(k, v));
  return h;
}

async function carregar(token: string) {
  if (!hasDatabase()) throw data("Não encontrado", { status: 404, headers: NOINDEX });
  const p = await pedidoPorToken(token);
  if (!p) throw data("Não encontrado", { status: 404, headers: NOINDEX });
  return p;
}

/** Extras marcados no formulário: `extra` (vários), `extra_<codigo>` (opção) e, no botão, endereço e texto. */
function lerExtras(f: FormData): ExtraPedido[] {
  return f
    .getAll("extra")
    .map(String)
    .filter((c): c is ExtraCodigo => c in EXTRAS)
    .map((codigo) => ({
      codigo,
      opcao: String(f.get(`extra_${codigo}`) ?? Object.keys(EXTRAS[codigo].opcoes)[0]),
      ...(codigo === "botao" ? { url: String(f.get("botao_url") ?? "").trim(), label: String(f.get("botao_label") ?? "").trim() } : {}),
    }));
}

/** Catálogo de extras oferecidos (os ligados no painel), com os preços do momento. */
function catalogoDe(t: TabelaPrecos): ItemCatalogo[] {
  return (Object.keys(EXTRAS) as ExtraCodigo[])
    .filter((c) => t.extrasAtivos[c])
    .map((c) => ({
      codigo: c,
      nome: EXTRAS[c].nome,
      descricao: EXTRAS[c].descricao,
      soNaoVitrine: EXTRAS[c].soNaoVitrine,
      opcoes: Object.entries(EXTRAS[c].opcoes).map(([id, o]) => ({ id, rotulo: o.rotulo, centavos: t.extras[c][id] ?? o.centavos })),
    }));
}

export async function loader({ request, params }: Route.LoaderArgs) {
  let p = await carregar(params.token);
  // Pedido feito pelo site: abrir o link confirma o e-mail e avisa o dono.
  if (p.origin === "site" && !p.emailConfirmedAt && ["aguardando_envio", "ajuste"].includes(p.status)) {
    await confirmarAbertura(p).catch((e) => console.error("[patrocinado] confirmar abertura:", e));
    p = (await pedidoPorToken(params.token)) ?? p;
  }
  // Volta do Mercado Pago (o link de retorno chega com parâmetros): confere a order na hora para já mostrar "confirmado".
  if (p.status === "aguardando_pagamento" && new URL(request.url).search.length > 1) {
    await conciliar(p.id).catch((e) => console.error("[patrocinado] volta do checkout:", e));
    p = (await pedidoPorToken(params.token)) ?? p;
  }
  // Volta do checkout de uma prorrogação.
  if ((p.status === "no_ar" || p.status === "encerrado") && new URL(request.url).search.length > 1) {
    await conciliarPagamentosAvulsos(p.id);
    p = (await pedidoPorToken(params.token)) ?? p;
  }
  let urlMateria: string | null = null;
  if (p.postId && (p.status === "no_ar" || p.status === "pago")) {
    const [post] = await query<{ section: string; slug: string }>("SELECT section, slug FROM posts WHERE id = ?", [p.postId]);
    if (post) urlMateria = `/${post.section}/${post.slug}`;
  }
  const precos = await carregarPrecos();
  const agora = new Date();
  const boosts = (await boostsDoPedido(p.id).catch(() => [])).map((b) => ({
    id: b.id,
    kind: b.kind,
    opcao: b.opcao,
    startsAt: b.startsAt,
    endsAt: b.endsAt,
    estado: estadoDoBoost(b),
  }));
  const comExtras = p.status === "no_ar" || p.status === "pago";
  // Só o que o cliente pode ver (nunca a checagem, a observação interna ou o nome do contato).
  return data(
    {
      id: p.id,
      status: p.status,
      origin: p.origin,
      naoAberto: p.status === "cancelado" && p.origin === "site" && !p.emailConfirmedAt,
      leadTipo: p.lead?.tipo ?? null,
      game: p.game,
      videoUrl: p.videoUrl ?? "",
      extras: p.extras,
      catalogo: catalogoDe(precos),
      vagas: await proximasVagas(agora).catch((): Partial<Record<ExtraCodigo, string | null>> => ({})),
      agora: agora.toISOString(),
      boosts,
      aceitaExtras: comExtras && aceitaExtras(p),
      jaTemBotao: boosts.some((b) => b.kind === "botao" && b.estado !== "cancelado"),
      email: p.contactEmail,
      advertiser: p.advertiser ?? "",
      pacote: p.package,
      secao: p.section,
      duracao: p.duration,
      publishAt: p.publishAt,
      titulo: p.title ?? "",
      texto: p.bodyText ?? "",
      links: p.links,
      imagens: p.images.map((i) => ({ ...i, src: urlCliente(p.token, i.file) })),
      linkExpiresAt: p.linkExpiresAt,
      submittedAt: p.submittedAt,
      motivos: p.decisionReasons.map((c) => [...MOTIVOS_AJUSTE, ...MOTIVOS_RECUSA].find((m) => m.code === c)?.text).filter(Boolean) as string[],
      nota: p.decisionNote,
      preco: p.priceCents,
      pagarUrl: p.status === "aguardando_pagamento" ? p.mpInitPoint : null,
      pagarAte: p.mpPrefExpiresAt,
      liveUntil: p.liveUntil,
      closedAt: p.closedAt,
      urlMateria,
      precos,
      podeProrrogar: await podeProrrogar(p),
    },
    { headers: NOINDEX },
  );
}

/** "2026-12-02T10:00" (horário de Brasília) → Date. */
const dataBR = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(`${v}:00-03:00`) : null);

export async function action({ request, params }: Route.ActionArgs) {
  if (!sameOrigin(request)) throw new Response("Origem inválida", { status: 403 });
  if (Number(request.headers.get("Content-Length") ?? 0) > MAX_ENVIO_BYTES)
    return data({ erros: ["O envio passou de 20 MB. Diminua as imagens e tente de novo."] }, { status: 413, headers: NOINDEX });
  const p = await carregar(params.token);

  // Prorrogação (matéria no ar perto de vencer, ou vencida há pouco): cria a cobrança e manda para o checkout.
  if (request.headers.get("Content-Type")?.includes("application/x-www-form-urlencoded")) {
    const f0 = await request.clone().formData();
    if (f0.get("intent") === "prorrogar") {
      const opcao = String(f0.get("opcao")) as Duracao;
      if (!(opcao in DURACOES)) return data({ erros: ["Opção de prorrogação inválida."] }, { status: 400, headers: NOINDEX });
      const r = await iniciarProrrogacao(p, opcao, await carregarPrecos());
      if ("erro" in r) return data({ erros: [r.erro] }, { status: 400, headers: NOINDEX });
      return redirect(r.url);
    }
    if (f0.get("intent") === "extras") {
      const tabela = await carregarPrecos();
      const itens = extrasValidos(lerExtras(f0), p.package, tabela);
      const botao = lerExtras(f0).find((e) => e.codigo === "botao");
      if (botao && !itens.some((e) => e.codigo === "botao") && p.package !== "vitrine") {
        const e = errosDoBotao(botao);
        if (e.length) return data({ erros: e }, { status: 400, headers: NOINDEX });
      }
      const r = await iniciarExtras(p, itens, tabela);
      if ("erro" in r) return data({ erros: [r.erro] }, { status: 400, headers: NOINDEX });
      return redirect(r.url);
    }
  }

  if (!["aguardando_envio", "ajuste"].includes(p.status) || Date.parse(p.linkExpiresAt) < Date.now())
    return data({ erros: ["Este pedido não aceita mais envios. Recarregue a página."] }, { status: 400, headers: NOINDEX });

  const f = await request.formData();
  const str = (k: string) => String(f.get(k) ?? "").trim();

  // Imagens enviadas na hora (fetcher): adicionar ou remover, sem mexer no resto do pedido.
  if (str("intent") === "imagem") {
    const file = f.get("imagem");
    if (!(typeof file === "object" && file && "size" in file && file.size > 0)) return data({ erros: [] as string[], erroImagem: "Escolha uma imagem." }, { headers: NOINDEX });
    const r = await guardarImagem(p.id, file as File);
    if ("erro" in r) return data({ erros: [] as string[], erroImagem: r.erro }, { headers: NOINDEX });
    const e = await adicionarImagem(p, { ...r, credit: "" });
    if (e) await apagarImagem(p.id, r.file);
    return data({ erros: [] as string[], erroImagem: e ?? undefined }, { headers: NOINDEX });
  }
  if (str("intent") === "remover") {
    const e = await removerImagem(p, str("file"));
    return data({ erros: [] as string[], erroImagem: e ?? undefined }, { headers: NOINDEX });
  }
  const pacote = (str("pacote") in PACOTES ? str("pacote") : "pequena") as Pacote;
  const duracao = (str("duracao") in DURACOES ? str("duracao") : "6m") as Duracao;
  const secao = EDITORIAS.some((e) => e.slug === str("secao")) ? str("secao") : SECAO_DESTINO;
  const advertiser = str("advertiser").slice(0, 80);
  // Pedido do site: o e-mail foi confirmado ao abrir o link; trocar aqui furaria a confirmação.
  const email = p.origin === "site" ? p.contactEmail : str("email").slice(0, 190);
  const tabela = await carregarPrecos();
  const bruto = lerExtras(f);
  const extras = extrasValidos(bruto, pacote, tabela);
  const ficha: FichaJogo | null = pacote === "vitrine" ? lerFicha({ nome: f.get("jogo_nome"), dev: f.get("jogo_dev"), genero: f.get("jogo_genero"), situacao: f.get("jogo_situacao"), lancamento: f.get("jogo_lancamento"), preco: f.get("jogo_preco"), valor: f.get("jogo_valor"), plataformas: f.getAll("jogo_plataforma"), loja: f.get("jogo_loja") }) : null;
  const videoUrl = str("video").slice(0, 300);
  const titulo = str("titulo").replace(/\s+/g, " ");
  const texto = String(f.get("texto") ?? "").replace(/\r/g, "").trim();
  if (texto.length > MAX_CARACTERES_TEXTO) return data({ erros: [ERRO_TEXTO_LONGO] }, { status: 400, headers: NOINDEX });
  const urls = f.getAll("link_url").map((v) => String(v).trim());
  const labels = f.getAll("link_label").map((v) => String(v).trim().slice(0, 60));
  const links: LinkPedido[] = urls.map((url, i) => ({ url, label: labels[i] ?? "" })).filter((l) => l.url);
  const quando = str("quando");
  const publishAt = quando === "data" ? dataBR(str("data")) : null;

  const erros: string[] = [];
  if (advertiser.length < 2) erros.push("Informe o nome da marca, produto ou pessoa (aparece no selo).");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push("Informe um e-mail válido para os avisos.");
  if (quando === "data") {
    const min = Date.now() + 12 * 3600_000;
    if (!publishAt || publishAt.getTime() < min || publishAt.getTime() > Date.now() + 60 * 86400_000) erros.push("Escolha uma data de publicação entre amanhã e 60 dias.");
  }
  if (f.get("direitos") !== "1") erros.push("Confirme que você tem direito de usar as imagens.");
  if (f.get("termos") !== "1") erros.push("Aceite os termos do conteúdo patrocinado.");

  // Imagens: as que estão no pedido (enviadas na hora), com a capa escolhida em primeiro.
  const capa = str("capa");
  const imagens: ImagemPedido[] = [...p.images]
    .sort((a, b) => Number(b.file === capa) - Number(a.file === capa))
    .map((i) => ({ ...i, credit: str(`credito_${i.file}`).slice(0, 120) }));
  erros.push(...validarEnvio({ pacote, titulo, texto, links, imagens: imagens.length, ficha, videoUrl, extras, capaLargura: imagens[0]?.w ?? null }));
  // Botão de ação que o cliente marcou mas que foi descartado por estar incompleto: diz o que faltou.
  const botaoBruto = bruto.find((e) => e.codigo === "botao");
  if (botaoBruto && pacote !== "vitrine" && !extras.some((e) => e.codigo === "botao")) erros.push(...errosDoBotao(botaoBruto));
  if (erros.length) return data({ erros }, { status: 400, headers: NOINDEX });

  const ok = await salvarEnvio(p, { advertiser, contactEmail: email, pacote, duracao, secao, publishAt, titulo, texto, links, game: ficha, videoUrl: videoUrl || null, extras, imagens, rightsOk: true });
  if (!ok) return data({ erros: ["Não foi possível salvar. Recarregue a página e tente de novo."] }, { status: 400, headers: NOINDEX });
  void avisarCliente(p.id);
  void avisarDono(p.id);
  return data({ erros: [] as string[], enviado: true }, { headers: NOINDEX });
}

// ───────────── Tela ─────────────

interface Ferramenta {
  rotulo: string;
  titulo: string;
  envolve?: string;
  prefixo?: string;
  bloco?: string;
  exemplo?: string;
}

const FERRAMENTAS: Ferramenta[] = [
  { rotulo: "B", titulo: "Negrito (**texto**)", envolve: "**", exemplo: "negrito" },
  { rotulo: "I", titulo: "Itálico (*texto*)", envolve: "*", exemplo: "itálico" },
  { rotulo: "H2", titulo: "Intertítulo (## )", prefixo: "## ", exemplo: "Intertítulo" },
  { rotulo: "H3", titulo: "Subtítulo (### )", prefixo: "### ", exemplo: "Subtítulo" },
  { rotulo: "• LISTA", titulo: "Lista (- item)", prefixo: "- ", exemplo: "item" },
  { rotulo: "“ CITAÇÃO", titulo: "Citação (> )", prefixo: "> ", exemplo: "citação" },
];

const ETAPAS = ["Envio", "Análise", "Pagamento", "No ar"];
const etapaDe = (s: Status) => ({ aguardando_envio: 0, ajuste: 0, em_analise: 1, aguardando_pagamento: 2, pago: 3, no_ar: 3 })[s as string] ?? -1;

export default function PedidoPatrocinado({ loaderData: d, actionData }: Route.ComponentProps) {
  const formulario = d.status === "aguardando_envio" || d.status === "ajuste";
  const etapa = etapaDe(d.status);

  return (
    <main id="conteudo" className="mx-auto flex max-w-[1180px] flex-col gap-10 px-4 pt-8 pb-16 sm:px-6">
      <header className="flex flex-col gap-3">
        <p className="font-mono text-xs font-semibold text-acc">&gt; PEDIDO DE PUBLICIDADE · #{d.id}</p>
        <h1 className="font-display text-5xl uppercase leading-[0.9] sm:text-7xl">
          Sua matéria no <span className="text-acc">{SITE_NOME}</span>
        </h1>
        <p className="max-w-2xl text-lg text-body">
          Envie o texto, as imagens e os links. A gente revisa e, se aprovar, você paga e a matéria entra no ar marcada como publicidade.
        </p>
        {formulario && (
          <p className="font-mono text-xs text-muted">LINK PESSOAL · VÁLIDO ATÉ {quandoBR(d.linkExpiresAt).toUpperCase()} · NÃO COMPARTILHE</p>
        )}
      </header>

      {etapa >= 0 && (
        <ol className="grid grid-cols-4 gap-1" aria-label="Etapas do pedido">
          {ETAPAS.map((e, i) => {
            const nome = i === 0 && d.status === "ajuste" ? "Ajuste" : e;
            const feito = i < etapa || (i === 3 && d.status === "no_ar");
            const atual = i === etapa && !feito;
            return (
              <li
                key={e}
                aria-current={atual ? "step" : undefined}
                className={
                  "chs px-2 py-2 font-mono text-[10px] font-bold uppercase sm:px-3 sm:text-xs " +
                  (feito ? "bg-acc text-ink" : atual ? "border border-acc text-acc" : "border border-line text-muted")
                }
              >
                {feito ? "✓ " : ""}
                {i + 1} {nome}
              </li>
            );
          })}
        </ol>
      )}

      {formulario ? <Formulario d={d} erros={actionData?.erros ?? []} /> : <Situacao d={d} />}

      <Perguntas />
    </main>
  );
}

type D = Route.ComponentProps["loaderData"];

function Resumo({ d }: { d: D }) {
  if (!d.pacote || !d.duracao) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
      <dt className="text-muted">PACOTE</dt>
      <dd className="text-paper">{PACOTES[d.pacote].nome}</dd>
      <dt className="text-muted">TEMPO NO AR</dt>
      <dd className="text-paper">{DURACOES[d.duracao].nome}</dd>
      <dt className="text-muted">PUBLICAÇÃO</dt>
      <dd className="text-paper">{d.publishAt ? quandoBR(d.publishAt) : "Assim que pagar"}</dd>
      {d.extras.map((e) => (
        <Fragment key={e.codigo}>
          <dt className="text-muted">+ {EXTRAS[e.codigo].nome.toUpperCase()}</dt>
          <dd className="text-paper">{e.codigo === "botao" ? "NO AR" : EXTRAS[e.codigo].opcoes[e.opcao]?.rotulo.toUpperCase()}</dd>
        </Fragment>
      ))}
      <dt className="text-muted">TOTAL</dt>
      <dd className="text-paper">{formatarReais(d.preco ?? precoCentavos(d.pacote, d.duracao, d.precos, d.extras))}</dd>
    </dl>
  );
}

function Situacao({ d }: { d: D }) {
  switch (d.status) {
    case "em_analise":
      return (
        <section className="ch flex max-w-[720px] flex-col gap-4 bg-ink-2 p-6">
          <p className="font-mono text-xs font-bold text-acc">&gt; RECEBIDO EM {quandoBR(d.submittedAt).toUpperCase()}</p>
          <p className="text-[15px] text-paper">
            Vamos revisar em até {RESPOSTA_DIAS_UTEIS} dias úteis. Você recebe a resposta por e-mail e pode acompanhar por este link.
          </p>
          <Resumo d={d} />
        </section>
      );
    case "aguardando_pagamento":
      return (
        <section className="ch flex max-w-[720px] flex-col gap-4 border border-acc bg-ink-2 p-6">
          <p className="font-mono text-xs font-bold text-acc">&gt; APROVADO</p>
          <p className="font-display text-6xl leading-none text-paper">{formatarReais(d.preco ?? 0)}</p>
          {d.pagarUrl && (
            <a href={d.pagarUrl} className="chs flex min-h-14 items-center justify-center bg-acc px-5 font-display text-2xl uppercase text-ink hover:bg-paper">
              Pagar com Pix ou cartão →
            </a>
          )}
          <p className="font-mono text-xs text-muted">PIX · CARTÃO À VISTA</p>
          <p className="text-sm text-body">
            Pagamento seguro pelo Mercado Pago. O cartão não passa pelo nosso site. Este pagamento vale até {quandoBR(d.pagarAte)}.
          </p>
          <p className="text-sm text-body">{FRASE_FATURA}</p>
          <Resumo d={d} />
        </section>
      );
    case "pago":
      return (
        <>
          <Faixa tom="ok" titulo="PAGAMENTO CONFIRMADO">
            <p>A matéria será publicada em {quandoBR(d.publishAt)}.</p>
            <p className="text-sm text-body">{FRASE_FATURA}</p>
          </Faixa>
          <SeusExtras d={d} />
        </>
      );
    case "no_ar":
      return (
        <>
        <Faixa tom="ok" titulo="NO AR">
          {d.urlMateria && (
            <p>
              <Link to={d.urlMateria} className="text-paper underline decoration-acc underline-offset-4 hover:text-acc">
                Ver a matéria →
              </Link>
            </p>
          )}
          <p>{d.liveUntil ? `Fica no ar até ${diaBR(d.liveUntil)}.` : "Permanente."}</p>
          {d.podeProrrogar && <Prorrogar d={d} />}
        </Faixa>
        <SeusExtras d={d} />
        </>
      );
    case "encerrado":
      return (
        <Faixa tom="warn" titulo="ENCERRADO">
          <p>Esta publicação terminou em {diaBR(d.closedAt)}.</p>
          {d.podeProrrogar && <Prorrogar d={d} />}
        </Faixa>
      );
    case "recusado":
      return (
        <Faixa tom="warn" titulo="NÃO APROVADO">
          <ul className="flex flex-col gap-1">
            {d.motivos.map((m) => (
              <li key={m}>
                <span className="text-warn">✕</span> {m}
              </li>
            ))}
          </ul>
          {d.nota && <p>{d.nota}</p>}
          <p>Nada foi cobrado.</p>
        </Faixa>
      );
    case "expirado":
      return <Faixa tom="warn" titulo="LINK EXPIRADO">Este link expirou. Responda o e-mail para pedir outro.</Faixa>;
    default:
      if (d.naoAberto)
        return (
          <Faixa tom="warn" titulo="LINK CANCELADO">
            <p>
              Este link não foi aberto em 48 horas e foi cancelado.{" "}
              <Link to={ROTA_INICIO} className="underline decoration-acc underline-offset-4 hover:text-acc">
                Peça outro em {ROTA_INICIO} →
              </Link>
            </p>
          </Faixa>
        );
      return <Faixa tom="warn" titulo="CANCELADO">Este pedido foi cancelado.</Faixa>;
  }
}

const ESTADO_EXTRA = { ativo: ["ATIVO", "text-acc"], agendado: ["AGENDADO", "text-paper"], encerrado: ["ENCERRADO", "text-muted"], cancelado: ["CANCELADO", "text-muted"] } as const;

/** Extras já contratados e, se couber, a compra de mais extras (matéria paga ou no ar). */
function SeusExtras({ d }: { d: D }) {
  const lista = d.boosts.filter((b) => b.estado !== "cancelado");
  if (!lista.length && !d.aceitaExtras) return null;
  return (
    <section className="ch flex flex-col gap-4 bg-ink-2 p-5 sm:p-6">
      {lista.length > 0 && (
        <>
          <p className="font-mono text-xs font-bold text-acc">&gt; SEUS EXTRAS</p>
          <ul className="flex flex-col gap-1 font-mono text-xs">
            {lista.map((b) => {
              const [rot, cor] = ESTADO_EXTRA[b.estado];
              return (
                <li key={b.id} className="flex flex-wrap gap-x-2 text-paper">
                  <span>{EXTRAS[b.kind].nome.toUpperCase()}</span>
                  <span className="text-muted">
                    · {quandoBR(b.startsAt)}
                    {b.endsAt ? ` → ${quandoBR(b.endsAt)}` : " · ENQUANTO ESTIVER NO AR"} ·
                  </span>
                  <span className={cor}>{rot}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {d.aceitaExtras && (
        <ExtrasPedido
          modo="depois"
          catalogo={d.catalogo}
          vagas={d.vagas}
          agora={d.agora}
          pacote={d.pacote ?? "pequena"}
          capaLargura={null}
          jaTemBotao={d.jaTemBotao}
        />
      )}
    </section>
  );
}

/** Opções de prorrogação (cada uma leva ao checkout do Mercado Pago). */
function Prorrogar({ d }: { d: D }) {
  const nav = useNavigation();
  const ocupado = nav.state !== "idle";
  const opcoes: [Duracao, string][] = [
    ["6m", "+6 MESES"],
    ["12m", "+12 MESES"],
    ["perm", "PERMANENTE"],
  ];
  return (
    <div className="mt-2 flex flex-col gap-3 border-t border-line pt-4">
      <p className="font-mono text-xs font-bold text-acc">&gt; {d.status === "encerrado" ? "VOLTAR AO AR" : "PRORROGAR"}</p>
      <p className="text-sm text-body">
        {d.status === "encerrado"
          ? "A matéria volta ao ar no mesmo endereço assim que o pagamento for confirmado."
          : "O tempo novo é somado ao prazo atual. Pix ou cartão, pelo Mercado Pago."}
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {opcoes.map(([k, rotulo]) => (
          <Form key={k} method="post">
            <input type="hidden" name="intent" value="prorrogar" />
            <input type="hidden" name="opcao" value={k} />
            <button
              disabled={ocupado}
              className="chs flex min-h-16 w-full flex-col items-start justify-center gap-1 border border-line-soft bg-ink px-4 py-2 text-left hover:border-acc disabled:opacity-60"
            >
              <span className="font-mono text-[11px] font-bold text-paper">{rotulo}</span>
              <span className="font-display text-2xl leading-none text-paper">{formatarReais(d.precos.prorrogacao[k])}</span>
            </button>
          </Form>
        ))}
      </div>
      <p className="text-xs text-muted">{FRASE_FATURA}</p>
    </div>
  );
}

function Formulario({ d, erros }: { d: D; erros: string[] }) {
  const nav = useNavigation();
  const enviando = nav.state !== "idle";
  const [pacote, setPacote] = useState<Pacote>(d.pacote ?? (d.leadTipo === "jogo" ? "vitrine" : "pequena"));
  const [extras, setExtras] = useState<ExtraPedido[]>(d.extras);
  const [jogo, setJogo] = useState<Partial<FichaJogo>>(d.game ?? {});
  const [plataformas, setPlataformas] = useState<string[]>(d.game?.plataformas ?? []);
  const [video, setVideo] = useState(d.videoUrl);
  const [duracao, setDuracao] = useState<Duracao>(d.duracao ?? "6m");
  const [quando, setQuando] = useState(d.publishAt ? "data" : "pagar");
  const [titulo, setTitulo] = useState(d.titulo);
  const [texto, setTexto] = useState(d.texto);
  const [secao, setSecao] = useState(d.secao ?? SECAO_DESTINO);
  const [previa, setPrevia] = useState(false);
  const areaTexto = useRef<HTMLTextAreaElement>(null);
  const [links, setLinks] = useState<LinkPedido[]>(d.links.length ? d.links : [{ url: "", label: "" }]);
  const envioImg = useFetcher<typeof action>();
  const remocao = useFetcher<typeof action>();
  const [fila, setFila] = useState<File[]>([]);
  const [capa, setCapa] = useState<string | null>(d.imagens[0]?.file ?? null);
  const caixaErros = useRef<HTMLDivElement>(null);

  const p = PACOTES[pacote];
  const palavras = contarPalavras(texto);
  const palavrasOk = palavras >= p.minPalavras && palavras <= p.maxPalavras;
  const vitrine = pacote === "vitrine";
  const extrasAtivos = vitrine ? extras.filter((e) => e.codigo !== "botao") : extras;
  const total = precoCentavos(pacote, duracao, d.precos, extrasAtivos);
  const capaLargura = d.imagens.find((i) => i.file === capa)?.w ?? d.imagens[0]?.w ?? null;
  // Numeração das seções sem buracos (a ficha do jogo só existe na Vitrine).
  const num = (k: "quem" | "pacote" | "jogo" | "imagens" | "materia" | "links" | "extras" | "quando") =>
    String(["quem", "pacote", ...(vitrine ? ["jogo"] : []), "imagens", "materia", "links", "extras", "quando"].indexOf(k) + 1).padStart(2, "0");
  // Imagens do pedido (já enviadas, vêm do loader), com a capa escolhida em primeiro: a mesma ordem do servidor.
  const capaAtual = d.imagens.some((i) => i.file === capa) ? capa : (d.imagens[0]?.file ?? null);
  const imagens = [...d.imagens].sort((a, b) => Number(b.file === capaAtual) - Number(a.file === capaAtual));
  const nImagens = imagens.length;
  const ids = imagens.map((i) => idDaImagem(i.file));
  const noTexto = idsNoTexto(texto, ids);
  const enviandoImg = fila.length + (envioImg.state !== "idle" ? 1 : 0);
  const erroDe = (x: unknown) => (x as { erroImagem?: string } | undefined)?.erroImagem;
  const erroImg = erroDe(envioImg.data) ?? erroDe(remocao.data);
  const blocosPrevia = previa
    ? textoParaBlocos(texto, ids, (id) => {
        const i = imagens.find((x) => idDaImagem(x.file) === id);
        return i ? { type: "img", src: i.src, alt: "" } : null;
      })
    : [];

  // Envia as imagens escolhidas uma por vez.
  useEffect(() => {
    if (envioImg.state !== "idle" || !fila.length) return;
    const fd = new FormData();
    fd.set("intent", "imagem");
    fd.set("imagem", fila[0]);
    envioImg.submit(fd, { method: "post", encType: "multipart/form-data" });
    setFila((f) => f.slice(1));
  }, [envioImg.state, fila]); // eslint-disable-line react-hooks/exhaustive-deps

  function remover(file: string) {
    remocao.submit({ intent: "remover", file }, { method: "post" });
    setTexto((t) => tirarMarca(t, file));
  }

  /** Aplica a ferramenta na seleção do texto (envolve com marcas) ou insere um bloco novo na posição do cursor. */
  function aplicar(f: Ferramenta) {
    const el = areaTexto.current;
    if (!el) return;
    if (previa) setPrevia(false);
    const ini = el.selectionStart ?? texto.length;
    const fim = el.selectionEnd ?? ini;
    const sel = texto.slice(ini, fim);
    let novo: string;
    let cursor: number;
    if (f.envolve) {
      const miolo = sel || f.exemplo || "texto";
      novo = texto.slice(0, ini) + f.envolve + miolo + f.envolve + texto.slice(fim);
      cursor = ini + f.envolve.length + miolo.length + f.envolve.length;
    } else {
      const miolo = f.prefixo
        ? (sel || f.exemplo || "texto")
            .split("\n")
            .map((l) => f.prefixo + l.replace(/^(#{1,3}|>|-)\s+/, ""))
            .join("\n")
        : (f.bloco ?? "");
      const antes = texto.slice(0, ini).replace(/\s*$/, "");
      const depois = texto.slice(fim).replace(/^\s*/, "");
      novo = (antes ? `${antes}\n\n` : "") + miolo + (depois ? `\n\n${depois}` : "");
      cursor = (antes ? antes.length + 2 : 0) + miolo.length;
    }
    setTexto(novo);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  }

  useEffect(() => {
    if (erros.length) caixaErros.current?.focus();
  }, [erros]);

  const amanha = useMemo(() => {
    const t = new Date(Date.now() + 86400_000 - 3 * 3600_000);
    return t.toISOString().slice(0, 16);
  }, []);
  const limite = useMemo(() => new Date(Date.now() + 60 * 86400_000 - 3 * 3600_000).toISOString().slice(0, 16), []);
  const publishLocal = d.publishAt ? new Date(Date.parse(d.publishAt) - 3 * 3600_000).toISOString().slice(0, 16) : "";

  return (
    <Form method="post" encType="multipart/form-data" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col gap-6">
        {d.status === "ajuste" && (
          <Faixa tom="warn" titulo="PRECISAMOS DE UM AJUSTE">
            <ul className="flex flex-col gap-1">
              {d.motivos.map((m) => (
                <li key={m}>
                  <span className="text-warn">▲</span> {m}
                </li>
              ))}
            </ul>
            {d.nota && <p>{d.nota}</p>}
            <p className="text-sm text-body">Corrija abaixo e envie de novo.</p>
          </Faixa>
        )}
        {erros.length > 0 && (
          <div ref={caixaErros} tabIndex={-1} role="alert" className="border-l-4 border-warn bg-ink-2 p-4 focus:outline-none">
            <p className="font-mono text-xs font-bold text-warn">&gt; CONFIRA OS CAMPOS</p>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[15px] text-paper">
              {erros.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <fieldset className="ch flex flex-col gap-5 bg-ink-2 p-5 sm:p-6">
          <legend className="font-mono text-xs font-bold text-acc">&gt; {num("quem")} · QUEM ANUNCIA</legend>
          <label className="flex flex-col gap-1.5">
            <span className={rotulo}>Nome da marca, produto ou pessoa (aparece no selo)</span>
            <input name="advertiser" required minLength={2} maxLength={80} defaultValue={d.advertiser} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={rotulo}>E-mail para avisos</span>
            {d.origin === "site" ? (
              <>
                <input name="email" type="email" value={d.email} readOnly className={`${inputCls} bg-ink-2 text-muted`} />
                <span className="text-xs text-muted">Confirmado ao abrir este link. Para trocar, peça um novo link em {ROTA_INICIO}.</span>
              </>
            ) : (
              <input name="email" type="email" required defaultValue={d.email} className={inputCls} />
            )}
          </label>
        </fieldset>

        <fieldset className="ch flex flex-col gap-5 bg-ink-2 p-5 sm:p-6">
          <legend className="font-mono text-xs font-bold text-acc">&gt; {num("pacote")} · O PACOTE</legend>
          <div role="radiogroup" aria-label="Pacote" className="grid gap-3 sm:grid-cols-3">
            {(Object.keys(PACOTES) as Pacote[]).map((k) => (
              <Opcao key={k} name="pacote" value={k} checked={pacote === k} onChange={() => setPacote(k)}>
                <span className="font-mono text-xs font-bold uppercase text-paper">{PACOTES[k].nome}</span>
                <span className="font-display text-4xl leading-none text-paper">{formatarReais(d.precos.pacotes[k])}</span>
                <ul className="font-mono text-[11px] text-muted">
                  <li>
                    {PACOTES[k].minPalavras} A {PACOTES[k].maxPalavras.toLocaleString("pt-BR")} PALAVRAS
                  </li>
                  <li>{PACOTES[k].maxImagens === 1 ? "1 IMAGEM" : `1 A ${PACOTES[k].maxImagens} IMAGENS`}</li>
                  <li>{k === "vitrine" ? `BOTÃO DA LOJA + ATÉ ${PACOTES[k].maxLinks} LINKS` : PACOTES[k].maxLinks === 1 ? "1 LINK" : `ATÉ ${PACOTES[k].maxLinks} LINKS`}</li>
                  {k === "vitrine" && <li>FICHA + TRAILER</li>}
                </ul>
                {k === "vitrine" && <span className="chs w-fit bg-acc px-2 font-mono text-[10px] font-bold text-ink">PARA JOGOS</span>}
              </Opcao>
            ))}
          </div>
          <span className={rotulo}>Tempo no ar</span>
          <div role="radiogroup" aria-label="Tempo no ar" className="grid grid-cols-3 gap-2">
            {(Object.keys(DURACOES) as Duracao[]).map((k) => (
              <Opcao key={k} name="duracao" value={k} checked={duracao === k} onChange={() => setDuracao(k)}>
                <span className="font-mono text-[11px] font-bold uppercase text-paper">{DURACOES[k].nome}</span>
                <span className="font-display text-xl leading-none text-paper">
                  {d.precos.duracoes[k] ? `+ ${formatarReais(d.precos.duracoes[k])}` : "INCLUÍDO"}
                </span>
              </Opcao>
            ))}
          </div>
        </fieldset>

        {vitrine && (
          <fieldset className="ch flex flex-col gap-5 bg-ink-2 p-5 sm:p-6">
            <legend className="font-mono text-xs font-bold text-acc">&gt; {num("jogo")} · O JOGO</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className={rotulo}>Nome do jogo</span>
                <input name="jogo_nome" required minLength={2} maxLength={60} value={jogo.nome ?? ""} onChange={(e) => setJogo((j) => ({ ...j, nome: e.target.value }))} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={rotulo}>Desenvolvedor ou estúdio</span>
                <input name="jogo_dev" required minLength={2} maxLength={60} value={jogo.dev ?? ""} onChange={(e) => setJogo((j) => ({ ...j, dev: e.target.value }))} className={inputCls} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={rotulo}>Gênero</span>
                <input name="jogo_genero" required minLength={2} maxLength={40} placeholder="Plataforma 2D, roguelike..." value={jogo.genero ?? ""} onChange={(e) => setJogo((j) => ({ ...j, genero: e.target.value }))} className={inputCls} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className={rotulo}>Situação</span>
                  <select name="jogo_situacao" required value={jogo.situacao ?? ""} onChange={(e) => setJogo((j) => ({ ...j, situacao: e.target.value as FichaJogo["situacao"] }))} className={inputCls}>
                    <option value="" disabled>
                      Escolha
                    </option>
                    {Object.entries(SITUACOES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                {jogo.situacao === "embreve" && (
                  <label className="flex flex-col gap-1.5">
                    <span className={rotulo}>Lançamento (opcional)</span>
                    <input name="jogo_lancamento" type="date" value={jogo.lancamento ?? ""} onChange={(e) => setJogo((j) => ({ ...j, lancamento: e.target.value }))} className={inputCls} />
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className={rotulo}>Preço</span>
                  <select name="jogo_preco" required value={jogo.preco ?? ""} onChange={(e) => setJogo((j) => ({ ...j, preco: e.target.value as FichaJogo["preco"] }))} className={inputCls}>
                    <option value="" disabled>
                      Escolha
                    </option>
                    {Object.entries(PRECOS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                {jogo.preco === "pago" && (
                  <label className="flex flex-col gap-1.5">
                    <span className={rotulo}>Valor</span>
                    <input name="jogo_valor" required maxLength={20} placeholder="R$ 19,99" value={jogo.valor ?? ""} onChange={(e) => setJogo((j) => ({ ...j, valor: e.target.value }))} className={inputCls} />
                  </label>
                )}
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={rotulo}>Plataformas (marque pelo menos uma)</span>
                <div className="flex flex-wrap gap-2">
                  {PLATAFORMAS_VITRINE.map((pl) => {
                    const on = plataformas.includes(pl.id);
                    return (
                      <label
                        key={pl.id}
                        className={
                          "chs flex min-h-10 cursor-pointer items-center border px-3 font-mono text-xs font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-acc " +
                          (on ? "border-acc bg-ink-3 text-acc" : "border-line-soft bg-ink text-paper hover:border-acc/60")
                        }
                      >
                        <input
                          type="checkbox"
                          name="jogo_plataforma"
                          value={pl.id}
                          checked={on}
                          onChange={() => setPlataformas((l) => (on ? l.filter((x) => x !== pl.id) : [...l, pl.id]))}
                          className="sr-only"
                        />
                        {on ? "✓ " : ""}
                        {pl.rotulo.toUpperCase()}
                      </label>
                    );
                  })}
                </div>
              </div>
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className={rotulo}>Link da loja</span>
                <input name="jogo_loja" type="url" required placeholder="https://..." value={jogo.loja ?? ""} onChange={(e) => setJogo((j) => ({ ...j, loja: e.target.value }))} className={inputCls} />
                {jogo.loja && /^https:\/\//i.test(jogo.loja) && <span className="font-mono text-[11px] text-acc">O BOTÃO VAI DIZER: {rotuloLoja(jogo.loja)} →</span>}
              </label>
            </div>
          </fieldset>
        )}

        <fieldset className="ch flex flex-col gap-5 bg-ink-2 p-5 sm:p-6">
          <legend className="font-mono text-xs font-bold text-acc">&gt; {num("imagens")} · IMAGENS</legend>
          <p className="text-sm text-body">
            As imagens sobem na hora. Escolha a <strong className="text-paper">capa</strong>, coloque as outras no texto (botão “Colocar no texto” ou a
            miniatura na barra do texto) e remova as que não quiser: dá para testar à vontade antes de enviar.
          </p>
          <input type="hidden" name="capa" value={capaAtual ?? ""} />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {imagens.map((img, i) => {
              const ehCapa = img.file === capaAtual;
              const posicionada = noTexto.has(idDaImagem(img.file));
              return (
                <li key={img.file} className={"flex flex-col gap-2 border p-2 " + (ehCapa ? "border-acc bg-ink-3" : "border-line-soft bg-ink")}>
                  <div className="relative">
                    <img src={img.src} alt="" className="aspect-video w-full object-cover" />
                    <span className="absolute top-1 left-1 bg-ink/90 px-2 font-mono text-[10px] font-bold text-paper">{i + 1}</span>
                    <span
                      className={
                        "absolute top-1 right-1 px-2 font-mono text-[10px] font-bold " +
                        (ehCapa ? "bg-acc text-ink" : posicionada ? "bg-paper text-ink" : "bg-ink/90 text-muted")
                      }
                    >
                      {ehCapa ? "CAPA" : posicionada ? "NO TEXTO" : "AUTOMÁTICA"}
                    </span>
                  </div>
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 font-mono text-xs text-paper">
                    <input type="radio" name="capa_escolha" checked={ehCapa} onChange={() => setCapa(img.file)} className="size-4 accent-[var(--color-acc)]" />
                    USAR COMO CAPA
                  </label>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => aplicar({ rotulo: "", titulo: "", bloco: marcaImagem(img.file) })}
                      className="min-h-9 flex-1 border border-line-soft px-2 font-mono text-[11px] font-bold uppercase text-paper hover:border-acc hover:text-acc"
                    >
                      Colocar no texto
                    </button>
                    <button
                      type="button"
                      onClick={() => remover(img.file)}
                      disabled={remocao.state !== "idle"}
                      className="min-h-9 border border-warn/50 px-2 font-mono text-[11px] font-bold uppercase text-warn hover:bg-warn hover:text-ink disabled:opacity-50"
                    >
                      Remover
                    </button>
                  </div>
                  <input name={`credito_${img.file}`} defaultValue={img.credit} placeholder="Crédito (ex.: Divulgação/Marca)" className={`${inputCls} text-xs`} />
                </li>
              );
            })}
            <li>
              <label className="chs flex h-full min-h-40 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-line-soft bg-ink p-5 text-center hover:border-acc has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-acc">
                <span className="font-mono text-sm font-bold text-paper">{enviandoImg ? `ENVIANDO ${enviandoImg}…` : "+ ADICIONAR IMAGENS"}</span>
                <span className="text-xs text-muted">JPG, PNG OU WEBP · ATÉ 5 MB CADA</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    // Copiar antes de limpar o campo: a lista de e.target.files esvazia junto e o setFila roda depois.
                    const escolhidas = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    setFila((f) => [...f, ...escolhidas]);
                  }}
                />
              </label>
            </li>
          </ul>
          {erroImg && <p className="text-sm text-warn">{erroImg}</p>}
          <p className={`font-mono text-xs ${nImagens >= p.minImagens && nImagens <= p.maxImagens ? "text-muted" : "text-warn"}`}>
            {nImagens} / {p.maxImagens} {p.maxImagens === 1 ? "IMAGEM" : "IMAGENS"} NESTE PACOTE (A CAPA CONTA)
            {nImagens > p.maxImagens ? " · REMOVA ALGUMA OU ESCOLHA A MATÉRIA MAIOR" : nImagens < p.minImagens ? " · ENVIE PELO MENOS A CAPA" : ""}
          </p>
          <label className="flex items-start gap-3 text-[15px] text-paper">
            <input type="checkbox" name="direitos" value="1" required className="mt-1 size-4 accent-[var(--color-acc)]" />
            Tenho direito de usar estas imagens.
          </label>
        </fieldset>

        <fieldset className="ch flex flex-col gap-5 bg-ink-2 p-5 sm:p-6">
          <legend className="font-mono text-xs font-bold text-acc">&gt; {num("materia")} · A MATÉRIA</legend>
          {vitrine ? (
            <p className="font-mono text-xs text-muted">EDITORIA: VITRINE (JOGOS APRESENTADOS POR QUEM FEZ)</p>
          ) : (
            <>
              <span className={rotulo}>Editoria (onde a matéria aparece)</span>
              <div role="radiogroup" aria-label="Editoria" className="grid gap-2 sm:grid-cols-2">
                {EDITORIAS.map((e) => (
                  <Opcao key={e.slug} name="secao" value={e.slug} checked={secao === e.slug} onChange={() => setSecao(e.slug)}>
                    <span className="font-mono text-xs font-bold uppercase text-paper">{e.nome}</span>
                    <span className="text-xs text-muted">{e.dica}</span>
                  </Opcao>
                ))}
              </div>
            </>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="flex justify-between gap-3">
              <span className={rotulo}>Título</span>
              <span className="font-mono text-xs text-muted">{titulo.length} / 90</span>
            </span>
            <input name="titulo" required minLength={10} maxLength={90} value={titulo} onChange={(e) => setTitulo(e.target.value)} className={inputCls} />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="flex flex-wrap justify-between gap-3">
              <label htmlFor="texto-materia" className={rotulo}>
                Texto
              </label>
              <span className={`font-mono text-xs font-bold ${palavrasOk ? "text-acc" : "text-warn"}`} aria-live="polite">
                {palavras} / {p.maxPalavras} PALAVRAS
                {palavras < p.minPalavras ? ` · ABAIXO DO MÍNIMO (${p.minPalavras})` : palavras > p.maxPalavras ? " · ACIMA DO LIMITE" : ""}
              </span>
            </span>
            <div role="toolbar" aria-label="Formatação" className="flex flex-wrap gap-1">
              {FERRAMENTAS.map((f) => (
                <button
                  key={f.rotulo}
                  type="button"
                  title={f.titulo}
                  onClick={() => aplicar(f)}
                  className="min-h-9 min-w-9 border border-line-soft bg-ink px-2.5 font-mono text-xs font-bold text-paper hover:border-acc hover:text-acc"
                >
                  {f.rotulo}
                </button>
              ))}
              {imagens.map((img, i) => (
                <button
                  key={img.file}
                  type="button"
                  title={`Coloca a imagem ${i + 1} neste ponto do texto`}
                  onClick={() => aplicar({ rotulo: "", titulo: "", bloco: marcaImagem(img.file) })}
                  className="flex min-h-9 items-center gap-1.5 border border-dashed border-line-soft bg-ink py-1 pr-2.5 pl-1 font-mono text-xs font-bold text-paper hover:border-acc hover:text-acc"
                >
                  <img src={img.src} alt="" className="h-7 w-10 object-cover" />+ IMG {i + 1}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={previa}
                onClick={() => setPrevia((v) => !v)}
                className={"ml-auto min-h-9 px-3 font-mono text-xs font-bold uppercase " + (previa ? "bg-acc text-ink" : "border border-acc text-acc hover:bg-acc hover:text-ink")}
              >
                {previa ? "Editar" : "Ver como fica"}
              </button>
            </div>
            <textarea
              id="texto-materia"
              ref={areaTexto}
              name="texto"
              required
              rows={16}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className={`${inputCls} font-sans text-[15px] leading-relaxed ${previa ? "hidden" : ""}`}
            />
            {previa && (
              <div className="article-body border border-line-soft bg-ink p-4 sm:p-6">
                {imagens[0] && <img src={imagens[0].src} alt="" className="mb-4 aspect-video w-full object-cover" />}
                <h2>{titulo || "Título da matéria"}</h2>
                {blocosPrevia.map((b, i) => (
                  <BodyBlock key={i} block={b} sponsored />
                ))}
              </div>
            )}
            <span className="text-xs text-muted">
              Parágrafos separados por uma linha em branco. **negrito**, *itálico*, ## intertítulo, ### subtítulo, - lista e &gt; citação (ou use os
              botões). Para pôr uma imagem no meio do texto, deixe o cursor no lugar e clique na miniatura “+ IMG”; as que você não posicionar são
              distribuídas pelo texto. Os links
              entram pelo campo “Links”. Não cole HTML.
            </span>
          </div>
        </fieldset>

        <fieldset className="ch flex flex-col gap-4 bg-ink-2 p-5 sm:p-6">
          <legend className="font-mono text-xs font-bold text-acc">&gt; {num("links")} · LINKS E VÍDEO</legend>
          {links.map((l, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_220px]">
              <input
                name="link_url"
                type="url"
                placeholder="https://..."
                value={l.url}
                onChange={(e) => setLinks((ls) => ls.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                className={inputCls}
                aria-label={`Endereço do link ${i + 1}`}
              />
              <input
                name="link_label"
                maxLength={60}
                placeholder="Texto do link"
                value={l.label}
                onChange={(e) => setLinks((ls) => ls.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                className={inputCls}
                aria-label={`Texto do link ${i + 1}`}
              />
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            {links.length < p.maxLinks && (
              <button
                type="button"
                onClick={() => setLinks((ls) => [...ls, { url: "", label: "" }])}
                className="inline-flex min-h-10 items-center border border-line-soft px-4 font-mono text-xs font-bold uppercase text-paper hover:border-acc hover:text-acc"
              >
                + Adicionar link
              </button>
            )}
            <span className={`font-mono text-xs ${links.filter((l) => l.url).length > p.maxLinks ? "text-warn" : "text-muted"}`}>
              {links.filter((l) => l.url).length} / {p.maxLinks} {p.maxLinks === 1 ? "LINK" : "LINKS"}
            </span>
          </div>
          <p className="text-xs text-muted">
            O link entra no texto onde aparecer o “texto do link”; se não aparecer, vai para o fim, em “Saiba mais”. Todos os links são marcados como
            patrocinados para o Google.
            {vitrine ? " O link da loja não conta aqui: ele fica só no botão da ficha do jogo." : ""}
          </p>
          <label className="flex flex-col gap-1.5 border-t border-line pt-4">
            <span className={rotulo}>{vitrine ? "Trailer do YouTube (opcional)" : "Vídeo do YouTube (opcional)"}</span>
            <input name="video" type="url" maxLength={300} placeholder="https://www.youtube.com/watch?v=..." value={video} onChange={(e) => setVideo(e.target.value)} className={inputCls} />
            <span className="text-xs text-muted">Trailer ou gameplay. Entra depois do 1º parágrafo. Sem custo, em qualquer pacote.</span>
          </label>
        </fieldset>

        {d.catalogo.length > 0 && (
          <ExtrasPedido
            modo="envio"
            legendaNumero={num("extras")}
            catalogo={d.catalogo}
            vagas={d.vagas}
            agora={d.agora}
            pacote={pacote}
            capaLargura={capaLargura}
            selecionados={extras}
            onChange={setExtras}
          />
        )}

        <fieldset className="ch flex flex-col gap-4 bg-ink-2 p-5 sm:p-6">
          <legend className="font-mono text-xs font-bold text-acc">&gt; {num("quando")} · QUANDO PUBLICAR</legend>
          <label className="flex min-h-10 items-center gap-3 text-[15px] text-paper">
            <input type="radio" name="quando" value="pagar" checked={quando === "pagar"} onChange={() => setQuando("pagar")} className="size-4 accent-[var(--color-acc)]" />
            Assim que o pagamento for confirmado
          </label>
          <label className="flex min-h-10 items-center gap-3 text-[15px] text-paper">
            <input type="radio" name="quando" value="data" checked={quando === "data"} onChange={() => setQuando("data")} className="size-4 accent-[var(--color-acc)]" />
            Em uma data
          </label>
          {quando === "data" && (
            <label className="flex flex-col gap-1.5">
              <input type="datetime-local" name="data" min={amanha} max={limite} defaultValue={publishLocal} required className={`${inputCls} max-w-xs`} />
              <span className="text-xs text-muted">Horário de Brasília. Se o pagamento chegar depois da data, publica na hora.</span>
            </label>
          )}
          <label className="flex items-start gap-3 border-t border-line pt-4 text-[15px] text-paper">
            <input type="checkbox" name="termos" value="1" required className="mt-1 size-4 accent-[var(--color-acc)]" />
            <span>
              Li e aceito os{" "}
              <a href={ROTA_TERMOS} target="_blank" rel="noopener" className="underline decoration-acc underline-offset-4 hover:text-acc">
                termos do conteúdo patrocinado
              </a>
              .
            </span>
          </label>
        </fieldset>
      </div>

      <aside className="ch flex flex-col gap-4 self-start bg-ink-2 p-5 sm:p-6 lg:sticky lg:top-[92px]">
        <p className="font-mono text-xs font-bold text-acc">&gt; RESUMO</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
          <dt className="text-muted">PACOTE</dt>
          <dd className="text-paper">{p.nome}</dd>
          <dt className="text-muted">TEMPO NO AR</dt>
          <dd className="text-paper">{DURACOES[duracao].nome}</dd>
          <dt className="text-muted">PUBLICAÇÃO</dt>
          <dd className="text-paper">{quando === "data" ? "Na data escolhida" : "Assim que pagar"}</dd>
          {extrasAtivos.map((e) => {
            const o = d.catalogo.find((c) => c.codigo === e.codigo)?.opcoes.find((x) => x.id === e.opcao);
            return (
              <Fragment key={e.codigo}>
                <dt className="text-muted">+ {EXTRAS[e.codigo].nome.toUpperCase()}{e.codigo === "botao" ? "" : ` ${o?.rotulo.toUpperCase() ?? ""}`}</dt>
                <dd className="text-right text-paper">{formatarReais(o?.centavos ?? 0)}</dd>
              </Fragment>
            );
          })}
        </dl>
        <div className="border-t border-dashed border-line-soft" />
        <p className="font-mono text-xs text-muted">TOTAL</p>
        <p className="font-display text-5xl leading-none text-paper">{formatarReais(total)}</p>
        {extrasAtivos.some((e) => e.codigo !== "botao") && <p className="text-xs text-muted">Os extras começam quando a matéria entrar no ar, na próxima vaga livre.</p>}
        <p className="text-sm text-body">Você só paga depois da aprovação. Pix ou cartão, pelo Mercado Pago. Se não aprovarmos, nada é cobrado.</p>
        <button
          type="submit"
          disabled={enviando || !palavrasOk || enviandoImg > 0}
          className="chs min-h-14 w-full bg-acc px-5 font-display text-2xl uppercase text-ink hover:bg-paper disabled:opacity-70"
        >
          {enviando ? "Enviando…" : "Enviar para análise →"}
        </button>
      </aside>
    </Form>
  );
}

const FAQ: [string, string][] = [
  ["Quando eu pago?", "Só depois da aprovação. Se não aprovarmos, nada é cobrado."],
  [
    "Como a matéria aparece?",
    "Na editoria que você escolher (Notícias, Artigos, Guias ou Promoções) ou, no pacote Vitrine do jogo, na editoria Vitrine, com o selo “Publicidade” no topo, nos cards e no fim do texto, e o nome que você informou. Os links são marcados como patrocinados para o Google.",
  ],
  [
    "O que são os extras?",
    "Destaque na home, card na lateral e botão de ação, por pouco tempo e sempre com o selo Publicidade. Começam quando a matéria entra no ar, na próxima vaga livre. Dá para comprar depois, por este link.",
  ],
  ["Vocês mudam o meu texto?", "Só correções de português e formatação. Mudança de sentido, só pedindo ajuste a você."],
  [
    "O que vocês não aceitam?",
    "Apostas e cassino, cripto com promessa de ganho, remédios, conteúdo adulto, outros sites de notícia, golpes e pirataria. Patrocínio não compra nota, review nem lugar em listas.",
  ],
  ["Quanto tempo fica no ar?", "6 meses incluídos, 12 meses ou permanente. Ao vencer, sai do site e do Google."],
  ["Posso pedir reembolso?", "Depois de publicada, não. Antes da publicação agendada, responda o e-mail."],
  ["Vou receber número de visitas?", "Não enviamos relatório de visitas."],
  ["Como aparece na fatura?", FRASE_FATURA],
];

function Perguntas() {
  return (
    <section className="flex max-w-[720px] flex-col gap-5">
      <SectionTitle code="DÚVIDAS">Perguntas frequentes</SectionTitle>
      <div className="flex flex-col divide-y divide-line border-y border-line">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-mono text-sm font-bold text-paper">
              {q}
              <span aria-hidden className="text-acc group-open:hidden">
                +
              </span>
              <span aria-hidden className="hidden text-acc group-open:inline">
                −
              </span>
            </summary>
            <p className="pb-4 text-[15px] leading-relaxed text-body">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
