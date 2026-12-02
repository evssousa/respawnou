// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Passo 1 da página do YouTube (docs/video-horizontal-pagina.md, YP5 e YP6): escolher o tipo e as notícias (Resumo) ou o
// artigo (Lista), vendo antes quais itens têm trailer. Criar abre o passo 2 com o Gemini escrevendo o roteiro.
import { Fragment, useRef, useState } from "react";
import { Form, isRouteErrorResponse, Link, redirect, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/videos-youtube-novo";
import { adminMeta, Button, Notice, PageTitle } from "~/components/admin-ui";
import { BarraPe, LinhaItem, MedidorTrailer, Passos } from "~/components/youtube-painel";
import { cx } from "~/components/ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { hasDatabase } from "~/lib/db.server";
import { horaBR } from "~/social/core/agenda";
import { criarLista, criarLongo, descartarLongo, obterLongo, resumoRecente } from "~/video/longo/fila-longo.server";
import { dataCurta, estimativaLongo, mmss, nomeDoLongo } from "~/video/longo/painel-longo";
import { periodoDaSemana, type ArtigoParaLista } from "~/video/longo/selecao";
import { artigosParaLista, listaMaisLida, noticiasDaSemana, previaDaLista } from "~/video/longo/site.server";

export const meta = () => adminMeta("Novo vídeo do YouTube");

const MAX = 7;
const tipoDe = (v: string | null): "resumo" | "lista" => (v === "lista" ? "lista" : "resumo");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  if (!hasDatabase()) return { semBanco: true as const };
  const url = new URL(request.url);
  const tipo = tipoDe(url.searchParams.get("tipo"));
  const substituiId = Number(url.searchParams.get("substitui")) || null;
  const antigo = substituiId ? await obterLongo(substituiId).catch(() => null) : null;
  const substitui = antigo && (antigo.status === "aguardando" || antigo.status === "falhou") ? { id: antigo.id, nome: nomeDoLongo(antigo) } : null;
  const base = { semBanco: false as const, substitui };
  if (tipo === "resumo") {
    const periodo = periodoDaSemana(horaBR(new Date()).dia);
    let erroBusca: string | null = null;
    const noticias = await noticiasDaSemana(periodo.ini, periodo.fim, 12).catch((e) => {
      erroBusca = String((e as Error)?.message ?? e).slice(0, 200);
      return [];
    });
    const recente = await resumoRecente();
    const jaExiste = recente && recente.id !== substitui?.id ? { id: recente.id, nome: nomeDoLongo(recente) } : null;
    return {
      ...base,
      tipo: "resumo" as const,
      periodo,
      erroBusca,
      jaExiste,
      noticias: noticias.map((c) => ({ postId: c.postId, titulo: c.titulo, views: c.views, jogo: c.jogo, appid: c.appid, temVideo: !!c.temVideo })),
    };
  }
  const artigos = await artigosParaLista({ orcamentoMs: 12_000 }).catch(() => [] as ArtigoParaLista[]);
  const sugestao = await listaMaisLida().catch(() => null);
  const pedido = Number(url.searchParams.get("post")) || null;
  const escolhido = pedido && artigos.some((a) => a.id === pedido) ? pedido : sugestao?.postId ?? artigos[0]?.id ?? null;
  const previa = escolhido ? await previaDaLista(escolhido).catch(() => null) : null;
  return { ...base, tipo: "lista" as const, artigos, sugestaoId: sugestao?.postId ?? null, escolhido, previa };
}

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const intent = String(f.get("intent") ?? "");
  const substitui = Number(f.get("substitui")) || 0;
  let r: { id: number } | { erro: string };
  if (intent === "criar_resumo") {
    const postIds = f.getAll("post").map((x) => Number(x)).filter(Boolean);
    r = await criarLongo({ origem: "manual", postIds });
  } else if (intent === "criar_lista") {
    r = await criarLista(Number(f.get("post")), "manual");
  } else return { erro: "Ação desconhecida." };
  if ("erro" in r) return { erro: r.erro };
  if (substitui) await descartarLongo(substitui).catch(() => false);
  return redirect(`/admin/videos/youtube/${r.id}?ok=criado`);
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const msg = isRouteErrorResponse(error) ? String(error.data ?? error.statusText) : error instanceof Error ? error.message : "Erro desconhecido";
  return (
    <>
      <PageTitle>Novo vídeo</PageTitle>
      <Notice tone="warn">{msg}</Notice>
      <p className="mt-3 text-xs text-muted">Copie esta mensagem e mande no chat para eu corrigir.</p>
    </>
  );
}

const FORMATO = (f: { ranking: boolean; ordem: "crescente" | "decrescente" }) =>
  f.ranking ? (f.ordem === "decrescente" ? "Ranking em contagem regressiva: o #1 fecha o vídeo." : "Ranking 1, 2, 3…: o #1 abre o vídeo.") : "Lista sem ranking: o vídeo promete o item mais forte.";

export default function VideosYoutubeNovo({ loaderData: d }: Route.ComponentProps) {
  const nav = useNavigation();
  const ad = useActionData<typeof action>();
  if (d.semBanco) return <Notice tone="warn">Sem banco de dados neste ambiente.</Notice>;
  const enviando = nav.state === "submitting";
  const sub = d.substitui ? `&substitui=${d.substitui.id}` : "";
  return (
    <>
      <Link to="/admin/videos/youtube" className="font-mono text-xs text-muted hover:text-acc">← Vídeos do YouTube</Link>
      <PageTitle>Novo vídeo</PageTitle>
      <Passos atual={1} />
      {d.substitui && <Notice>Você está refazendo o {d.substitui.nome}: ao criar, o rascunho antigo é excluído.</Notice>}
      {ad?.erro && <Notice tone="warn">{ad.erro}</Notice>}

      <div role="radiogroup" aria-label="Tipo de vídeo" className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["resumo", "Resumo da semana", "As notícias mais lidas dos últimos 7 dias, contando até a nº 1."],
            ["lista", "Lista de um artigo", "Um artigo-lista do site vira vídeo, item por item."],
          ] as const
        ).map(([t, nome, explica]) => (
          <Link
            key={t}
            to={`/admin/videos/youtube/novo?tipo=${t}${sub}`}
            role="radio"
            aria-checked={d.tipo === t}
            replace
            className={cx("flex min-h-14 flex-col gap-1 p-3", d.tipo === t ? "border-2 border-acc bg-ink-3" : "border border-line-soft hover:border-acc")}
          >
            <span className="font-display text-xl uppercase text-paper">
              <span aria-hidden className="mr-2 font-mono text-sm text-acc">{d.tipo === t ? "(●)" : "( )"}</span>
              {nome}
            </span>
            <span className="text-sm text-body">{explica}</span>
          </Link>
        ))}
      </div>

      {d.tipo === "resumo" ? <EscolherResumo d={d} enviando={enviando} substituiId={d.substitui?.id} /> : <EscolherLista d={d} nav={nav} enviando={enviando} substituiId={d.substitui?.id} sub={sub} />}
    </>
  );
}

type Dados = Extract<Route.ComponentProps["loaderData"], { semBanco: false }>;
type ResumoData = Extract<Dados, { tipo: "resumo" }>;
type ListaData = Extract<Dados, { tipo: "lista" }>;

// ---------------------------------------------------------------- Resumo (YP5)

function EscolherResumo({ d, enviando, substituiId }: { d: ResumoData; enviando: boolean; substituiId?: number }) {
  const [marcadas, setMarcadas] = useState<Set<number>>(() => new Set(d.noticias.slice(0, MAX).map((n) => n.postId)));
  const [aviso, setAviso] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const n = marcadas.size;
  const comTrailer = d.noticias.filter((x) => marcadas.has(x.postId) && (x.appid || x.temVideo)).length;
  const est = estimativaLongo("resumo", n);
  const periodo = `${dataCurta(d.periodo.ini)} a ${dataCurta(d.periodo.fim)}`;
  const mudar = (id: number, marcar: boolean) => {
    if (marcar && marcadas.size >= MAX) {
      setAviso("No máximo 7. Desmarque uma antes.");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setAviso(""), 3000);
      return;
    }
    const novo = new Set(marcadas);
    if (marcar) novo.add(id);
    else novo.delete(id);
    setMarcadas(novo);
  };
  return (
    <>
      {d.jaExiste && (
        <Notice tone="warn">
          Já existe o {d.jaExiste.nome} desta semana. Quer mesmo outro? <Link to={`/admin/videos/youtube/${d.jaExiste.id}`} className="text-acc underline">Abrir o que já existe</Link>
        </Notice>
      )}
      <section aria-labelledby="entrar" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="entrar" className="font-mono text-xs font-bold uppercase text-acc">&gt; O QUE VAI ENTRAR</h2>
          <MedidorTrailer comTrailer={comTrailer} total={n} semAviso />
        </div>
        <p className="text-sm text-body">As notícias mais lidas de {periodo}. Marque de 3 a 7. No vídeo a contagem vai do último ao #1: a mais lida fecha o vídeo.</p>
        {d.erroBusca ? (
          <>
            <Notice tone="warn">Não deu para buscar as notícias agora: {d.erroBusca}</Notice>
            <Link to="/admin/videos/youtube/novo?tipo=resumo" reloadDocument className="min-h-11 self-start font-mono text-xs font-bold text-acc">Tentar de novo →</Link>
          </>
        ) : d.noticias.length < 3 ? (
          <Notice tone="warn">Só {d.noticias.length} notícias valem para esta semana ({periodo}). Precisa de 3 com jogo na Steam ou com 2 imagens. Tente de novo amanhã ou faça uma Lista.</Notice>
        ) : (
          <Form method="post" id="criar" className="contents">
            <input type="hidden" name="intent" value="criar_resumo" />
            {substituiId && <input type="hidden" name="substitui" value={substituiId} />}
            <ul className="flex flex-col divide-y divide-line border border-line">
              {d.noticias.map((x, i) => (
                <Fragment key={x.postId}>
                  {i === MAX && <li aria-hidden className="bg-ink-2 px-3 py-2 font-mono text-[11px] uppercase text-muted">Reservas · marque para trocar</li>}
                  <LinhaItem
                    posicao={`#${i + 1}`}
                    marcar={{ name: "post", value: String(x.postId), checked: marcadas.has(x.postId), onChange: (v) => mudar(x.postId, v), rotulo: `Incluir: ${x.titulo}` }}
                    appid={x.appid}
                    videoMateria={!x.appid && x.temVideo}
                    titulo={x.titulo}
                    apoio={`${x.views.toLocaleString("pt-BR")} visitas${x.jogo ? ` · ${x.jogo}` : ""}`}
                  />
                </Fragment>
              ))}
            </ul>
            {aviso && <p role="alert" className="text-xs text-warn">{aviso}</p>}
            <p className="text-xs text-muted">Padrão: trailer em todos os itens: o da Steam ou, sem ele, o vídeo do YouTube que a própria matéria tem (selo VÍDEO DA MATÉRIA). Notícias sem nenhum dos dois só entram para completar 4 itens, com as imagens da matéria.</p>
          </Form>
        )}
      </section>
      <BarraPe
        esquerda={<Link to="/admin/videos/youtube" className="inline-flex min-h-11 items-center justify-center border border-line-soft px-4 font-mono text-xs font-bold uppercase text-paper hover:border-acc hover:text-acc">Cancelar</Link>}
        meio={`${n} notícias · ≈ ${mmss(est.segundos)} · ~${est.creditos.toLocaleString("pt-BR")} créditos de voz (gastos só ao montar)`}
        direita={
          <Button tone="primary" form="criar" disabled={enviando || n < 3 || n > MAX || d.noticias.length < 3} className="min-h-11">
            {enviando ? "Criando…" : "Criar e escrever o roteiro"}
          </Button>
        }
      />
      <p className="-mt-3 text-xs text-muted">O Gemini escreve em até 3 min. Escrever o roteiro não gasta crédito.</p>
    </>
  );
}

// ---------------------------------------------------------------- Lista (YP6)

function EscolherLista({ d, nav, enviando, substituiId, sub }: { d: ListaData; nav: ReturnType<typeof useNavigation>; enviando: boolean; substituiId?: number; sub: string }) {
  const trocando = nav.state === "loading" && nav.location?.pathname.endsWith("/novo") && new URLSearchParams(nav.location.search).get("post") !== String(d.escolhido ?? "");
  if (!d.artigos.length)
    return <Notice tone="warn">Nenhum artigo-lista dos últimos 120 dias tem 3 ou mais itens. Escreva um artigo com intertítulos (um jogo por intertítulo) e volte aqui.</Notice>;
  const itens = d.previa?.itens ?? [];
  const comTrailer = itens.filter((i) => i.appid).length;
  const est = estimativaLongo("lista", itens.length);
  return (
    <>
      <section aria-labelledby="artigo" className="flex flex-col gap-3">
        <h2 id="artigo" className="font-mono text-xs font-bold uppercase text-acc">&gt; ESCOLHA O ARTIGO</h2>
        <div role="radiogroup" aria-label="Artigo" className="flex flex-col divide-y divide-line border border-line">
          {d.artigos.map((a) => (
            <Link
              key={a.id}
              to={`/admin/videos/youtube/novo?tipo=lista&post=${a.id}${sub}`}
              replace
              preventScrollReset
              role="radio"
              aria-checked={a.id === d.escolhido}
              className={cx("flex min-h-14 flex-col justify-center gap-0.5 px-3 py-2", a.id === d.escolhido ? "border-l-4 border-acc bg-ink-3" : "border-l-4 border-transparent hover:bg-ink-3")}
            >
              <span className="text-sm text-paper">{a.title}</span>
              <span className="font-mono text-[11px] text-muted">
                {a.views.toLocaleString("pt-BR")} visitas · {a.trailers} de {a.itens} itens com trailer na Steam{a.trailers < 3 ? " · envie seus vídeos depois" : ""}
                {a.id === d.sugestaoId && <span className="ml-2 font-bold text-acc">★ SUGESTÃO</span>}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="entrar" aria-busy={trocando} className={cx("flex flex-col gap-3", trocando && "opacity-50")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="entrar" className="font-mono text-xs font-bold uppercase text-acc">&gt; O QUE VAI ENTRAR</h2>
          {d.previa && <MedidorTrailer comTrailer={comTrailer} total={itens.length} semAviso />}
        </div>
        {trocando && <p className="font-mono text-[11px] text-muted">Conferindo os trailers na Steam…</p>}
        {d.previa ? (
          <>
            <p className="text-sm text-body">{FORMATO(d.previa.formato)}</p>
            <ul className="flex flex-col divide-y divide-line border border-line">
              {itens.map((it, i) => (
                <LinhaItem key={`${it.titulo}-${i}`} posicao={i + 1} appid={it.appid} titulo={it.jogo || it.titulo} apoio={it.titulo !== it.jogo ? it.titulo : undefined} />
              ))}
            </ul>
          </>
        ) : (
          <Notice tone="warn">Não consegui ler os itens deste artigo. Escolha outro.</Notice>
        )}
      </section>

      <Form method="post" id="criar" className="hidden">
        <input type="hidden" name="intent" value="criar_lista" />
        <input type="hidden" name="post" value={d.escolhido ?? ""} />
        {substituiId && <input type="hidden" name="substitui" value={substituiId} />}
      </Form>
      <BarraPe
        esquerda={<Link to="/admin/videos/youtube" className="inline-flex min-h-11 items-center justify-center border border-line-soft px-4 font-mono text-xs font-bold uppercase text-paper hover:border-acc hover:text-acc">Cancelar</Link>}
        meio={`${itens.length} itens · ≈ ${mmss(est.segundos)} · ~${est.creditos.toLocaleString("pt-BR")} créditos de voz (gastos só ao montar)`}
        direita={
          <Button tone="primary" form="criar" disabled={enviando || trocando || !d.previa || itens.length < 3} className="min-h-11">
            {enviando ? "Criando…" : "Criar e escrever o roteiro"}
          </Button>
        }
      />
      <p className="-mt-3 text-xs text-muted">O Gemini escreve em até 3 min. Escrever o roteiro não gasta crédito.</p>
    </>
  );
}
