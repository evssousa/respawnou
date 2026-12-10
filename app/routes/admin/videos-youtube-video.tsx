// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Passos 2, 3 e 4 de um vídeo do YouTube (docs/video-horizontal-pagina.md, YP7 a YP10): conferir o roteiro, acompanhar a
// montagem e publicar. A tela muda pelo estado do vídeo. A lógica de servidor é a mesma da tela antiga.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Form, isRouteErrorResponse, Link, redirect, useActionData, useFetcher, useNavigation, useRevalidator, useSearchParams } from "react-router";
import type { Route } from "./+types/videos-youtube-video";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle } from "~/components/admin-ui";
import { cx } from "~/components/ui";
import { BarraPe, Capinha, Copiar, FaixaSituacao, irAteOCampo, ItemChecklist, LinhaItem, ListaProblemas, MedidorFala, MedidorTrailer, MenuOutrasAcoes, Passos, Selo } from "~/components/youtube-painel";
import { requireAdmin } from "~/lib/admin/auth.server";
import { ajustarTitulo, ESCALA, limitarEscala } from "~/video/render/miniatura-linhas";
import { sugerirChamadas, type Chamada } from "~/video/longo/roteiro-longo.server";
import { hasDatabase } from "~/lib/db.server";
import { MARCA } from "~/marca";
import { lerPronuncia, salvarPronuncia } from "~/video/pronuncia.server";
import { horaBR } from "~/social/core/agenda";
import { diaDePublicacao } from "~/video/longo/calendario";
import { lerConfig } from "~/video/config.server";
import { resumoMes } from "~/video/fila.server";
import { aplicarFormulario, caracteresDoLongo, CARTOES_LONGO, moverBloco } from "~/video/longo/editor-longo";
import { cortesDoLongo, type CorteResumo } from "~/video/longo/cortes.server";
import {
  aprovarLongo,
  cancelarLongo,
  creditosLongosMes,
  criarCortesDoLongo,
  enviosDoLongo,
  removerVideoDoItem,
  salvarVideoDoItem,
  excluirLongo,
  desmarcarPublicado,
  gerarRoteiroDoLongo,
  lerPreviaLongo,
  pedirPreviaLongo,
  previaMiniaturas,
  regravarFala,
  reabrirLongo,
  type FalaPrevia,
  type OpcaoArte,
  marcarPublicado,
  mudarEdicao,
  obterLongo,
  opcoesArteDoLongo,
  refazerMiniaturas,
  salvarLongo,
  type Longo,
} from "~/video/longo/fila-longo.server";
import { diaBR, estimativaLongo, etapasDaMontagem, idDoYoutube, mmss, nomeDoLongo, problemasDoRoteiro, quandoCurto, segundosDaFala, situacaoDoLongo, type Problema } from "~/video/longo/painel-longo";
import { avisosTV, contarPalavras, ehTV, indiceDoAlvo, LIMITES_LONGO, mostraRanking, type BlocoLongo, type RoteiroLongo } from "~/video/longo/roteiro-longo";

export const meta = () => adminMeta("Vídeo do YouTube");

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAdmin(request);
  if (!hasDatabase()) return { semBanco: true as const };
  const url = new URL(request.url);
  const l = await obterLongo(Number(params.id)).catch(() => null);
  if (!l || l.status === "descartado") throw new Response("Vídeo não encontrado.", { status: 404 });
  const cal = MARCA.video.longo.calendario;
  const agora = horaBR(new Date());
  const sit = situacaoDoLongo(l, agora, cal);
  const [cfg, mes, longosMes] = await Promise.all([lerConfig(), resumoMes(), creditosLongosMes()]);
  // Candidatas à arte da miniatura (rascunho e pronto); montando, a tela recarrega a cada 5 s e não precisa delas.
  const artes = l.status === "aguardando" || l.status === "falhou" || l.status === "pronto" ? await opcoesArteDoLongo(l).catch(() => [] as OpcaoArte[]) : [];
  const previa = l.status === "aguardando" || l.status === "falhou" ? await lerPreviaLongo(l).catch(() => null) : null;
  const enviados = await enviosDoLongo(l.id);
  const cortes = l.status === "pronto" ? await cortesDoLongo(l.id).catch(() => [] as CorteResumo[]) : [];
  const agendar = l.status === "pronto" ? quandoCurto(diaDePublicacao(l.tipo, diaBR(l.rendered_at ?? l.created_at), cal), l.tipo === "resumo" ? cal.resumo.publicarHora : cal.lista.publicarHora) : null;
  return {
    semBanco: false as const,
    l,
    sit,
    artes,
    previa,
    cortes,
    enviados,
    agendar,
    problemas: l.script ? problemasDoRoteiro(l.script) : [],
    credito: { limite: cfg.creditsMonth, usados: mes.creditos + longosMes },
    msg: url.searchParams.get("ok"),
    erro: url.searchParams.get("erro"),
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const intent = String(f.get("intent") ?? "");
  const id = Number(params.id);
  const voltar = (q: string) => redirect(`/admin/videos/youtube/${id}?${q}`);
  const erro = (m: string) => voltar(`erro=${encodeURIComponent(m)}`);
  const l = await obterLongo(id);
  if (!l) return redirect("/admin/videos/youtube?erro=" + encodeURIComponent("Vídeo não encontrado."));
  if (intent === "roteiro") {
    void gerarRoteiroDoLongo(id);
    return voltar("ok=roteiro");
  }
  // Pedidos dos botões da miniatura (não salvam nem recarregam a página).
  if (intent === "ver_miniatura") {
    try {
      return { imagens: await previaMiniaturas(l, (k) => (f.has(k) ? String(f.get(k)) : null)) };
    } catch (e) {
      return { falhaMini: `Não deu para gerar a miniatura: ${String((e as Error)?.message ?? e).slice(0, 160)}` };
    }
  }
  if (intent === "chamadas") {
    if (!l.script) return { falhaMini: "Ainda não há roteiro." };
    try {
      return { chamadas: await sugerirChamadas(aplicarFormulario(l.script, (k) => (f.has(k) ? String(f.get(k)) : null))) };
    } catch (e) {
      return { falhaMini: `O Gemini não respondeu agora: ${String((e as Error)?.message ?? e).slice(0, 160)}` };
    }
  }
  if (intent.startsWith("regravar_")) {
    if (l.script) await salvarLongo(id, aplicarFormulario(l.script, (k) => (f.has(k) ? String(f.get(k)) : null)), { exigirValido: false });
    const s = await regravarFala(id, intent.slice("regravar_".length));
    return s === "ok" ? voltar("ok=regravando") : erro(s);
  }
  if (intent === "reabrir") {
    const s = await reabrirLongo(id);
    return s === "ok" ? voltar("ok=reaberto") : erro(s);
  }
  if (intent === "cancelar") return (await cancelarLongo(id)) ? voltar("ok=cancelado") : erro("Esse vídeo não está na fila nem montando.");
  if (intent === "descartar") {
    const x = await excluirLongo(id);
    if (!x.ok) return erro("Não dá para excluir um vídeo que está sendo montado: cancele a montagem antes.");
    return redirect(`/admin/videos/youtube?ok=descartado${x.aviso ? `&erro=${encodeURIComponent(x.aviso)}` : ""}`);
  }
  if (intent === "enviar_video") {
    const arq = f.get("video");
    if (!(arq instanceof File) || !arq.size) return erro("Escolha um arquivo de vídeo primeiro.");
    const s = await salvarVideoDoItem(id, Number(f.get("item")), arq, String(f.get("credito") ?? ""));
    return s === "ok" ? voltar("ok=enviado") : erro(s);
  }
  if (intent === "remover_video") {
    await removerVideoDoItem(id, Number(f.get("item")));
    return voltar("ok=removido");
  }
  if (intent === "cortes") {
    const s = await criarCortesDoLongo(id);
    return s === "ok" ? voltar("ok=cortes") : erro(s);
  }
  if (intent === "miniaturas") {
    const s = await refazerMiniaturas(id, (k) => (f.has(k) ? String(f.get(k)) : null));
    return s === "ok" ? voltar("ok=miniaturas") : erro(s);
  }
  if (intent === "publicado") {
    const txt = String(f.get("youtube") ?? "").trim();
    const yid = txt ? idDoYoutube(txt) : null;
    if (txt && !yid) return erro("Não reconheci esse link do YouTube. Cole o link do vídeo ou deixe em branco.");
    return (await marcarPublicado(id, yid)) ? voltar("ok=publicado") : erro("Só dá para marcar como publicado um vídeo pronto.");
  }
  if (intent === "despublicado") return (await desmarcarPublicado(id)) ? voltar("ok=despublicado") : erro("Não deu para desfazer.");
  if (intent === "salvar" || intent === "aprovar" || intent === "pronuncia" || intent.startsWith("mover_") || intent.startsWith("voz_")) {
    if (!l.script) return erro("Ainda não há roteiro.");
    let r: RoteiroLongo = aplicarFormulario(l.script, (k) => (f.has(k) ? String(f.get(k)) : null));
    const m = /^mover_(\d+)_(cima|baixo)$/.exec(intent);
    if (m) r = moverBloco(r, Number(m[1]), m[2] === "cima" ? -1 : 1);
    if (f.has("edicao")) {
      const n = await mudarEdicao(l, r, Number(f.get("edicao")));
      if ("erro" in n) {
        await salvarLongo(id, r, { exigirValido: false });
        return erro(`${n.erro} O resto do rascunho foi salvo.`);
      }
      r = n.roteiro;
    }
    // O rascunho sempre grava (o que o dono digitou nunca se perde); só o "Aprovar" exige tudo certo.
    const s = await salvarLongo(id, r, { exigirValido: false });
    if (s !== "ok") return erro(s);
    if (intent === "aprovar") {
      const problemas = problemasDoRoteiro(r);
      if (problemas.length) return { problemas, aviso: `Antes de montar, falta corrigir ${problemas.length} ${problemas.length === 1 ? "coisa" : "coisas"}. O rascunho foi salvo.` };
      const a = await aprovarLongo(id);
      return a === "ok" ? voltar("ok=aprovado") : erro(a);
    }
    if (intent === "pronuncia") {
      const de = String(f.get("pron_de") ?? "").trim();
      const para = String(f.get("pron_para") ?? "").trim();
      if (!de || !para) return erro("Preencha a palavra e como ela deve ser falada. O rascunho foi salvo.");
      const atuais = await lerPronuncia();
      await salvarPronuncia([...atuais.filter((x) => x.de.toLowerCase() !== de.toLowerCase()), { de, para }]);
      return voltar("ok=pronuncia");
    }
    const voz = /^voz_(tudo|gancho|fim|b\d+)$/.exec(intent);
    if (voz) {
      const g = await pedirPreviaLongo(id, voz[1]);
      return g === "ok" ? voltar("ok=voz") : erro(g);
    }
    return voltar(m ? "ok=movido" : "ok=salvo");
  }
  return erro("Ação desconhecida.");
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const msg = isRouteErrorResponse(error) ? String(error.data ?? error.statusText) : error instanceof Error ? error.message : "Erro desconhecido";
  return (
    <>
      <PageTitle>Vídeos do YouTube</PageTitle>
      <Notice tone="warn">{msg}</Notice>
      <p className="mt-3 text-xs text-muted">Copie esta mensagem e mande no chat para eu corrigir.</p>
    </>
  );
}

const MSG: Record<string, string> = {
  criado: "Criado. O Gemini está escrevendo o roteiro (até 3 min); a tela atualiza sozinha.",
  roteiro: "Pedi outro roteiro ao Gemini (até 3 min).",
  salvo: "Rascunho salvo.",
  movido: "Ordem trocada e rascunho salvo.",
  aprovado: "Aprovado. O servidor começou a montar (ou está esperando a vez).",
  cancelado: "Montagem cancelada. O vídeo voltou para o rascunho; as partes prontas ficam guardadas.",
  publicado: "Marcado como publicado. Ele sai de 'Para você agora'.",
  despublicado: "Marca de publicado desfeita.",
  enviado: "Vídeo enviado. Ele vai no lugar do trailer desse item quando você montar.",
  removido: "Vídeo enviado removido.",
  cortes: "Vídeos curtos criados: saem um por dia e entram no TikTok sozinhos.",
  voz: "Rascunho salvo. Gravando a voz; os players aparecem em instantes.",
  pronuncia: "Pronúncia salva. Toque em ouvir de novo nos trechos que têm essa palavra.",
  reaberto: "Voltou ao rascunho. Ajuste o que quiser, ouça a voz e aprove para montar de novo.",
  regravando: "Gravando outra tomada dessa fala; o player atualiza em instantes.",
  miniaturas: "Miniaturas refeitas (o vídeo não mudou, 0 crédito).",
};

const ROTULO_CARTAO: Record<string, string> = { preco: "Preço", lancamento: "Lançamento", nota: "Nota", requisitos: "Requisitos", gratis: "Grátis", plataformas: "Plataformas", status: "Confirmado ou rumor", citacao: "Citação" };
const botao = "inline-flex min-h-11 items-center justify-center gap-2 px-4 font-mono text-xs font-bold uppercase";
const botaoNormal = `${botao} border border-line-soft text-paper hover:border-acc hover:text-acc`;
const botaoPrimario = `${botao} bg-acc text-ink hover:bg-paper`;
const altoAuto = { fieldSizing: "content" } as CSSProperties;

export default function VideoYoutube({ loaderData: d }: Route.ComponentProps) {
  const revalidador = useRevalidator();
  const [sp] = useSearchParams();
  const nav = useNavigation();
  const busy = nav.state !== "idle";
  const ativo = !d.semBanco && (d.l.progress === "roteiro" || !!d.previa?.gravando || d.l.status === "aprovado" || d.l.status === "gerando" || d.cortes.some((c) => c.status === "aprovado" || c.status === "gerando"));
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => revalidador.revalidate(), 5000);
    return () => clearInterval(t);
  }, [ativo, revalidador]);
  if (d.semBanco) return <Notice tone="warn">Sem banco de dados neste ambiente.</Notice>;
  const { l, sit } = d;
  const publicado = l.status === "pronto" && l.youtube_status === "publicado";
  const escrevendo = l.progress === "roteiro";
  const editando = sit.passo === 2 || (l.status === "falhou" && !!l.script && sp.get("editar") === "1");
  const passo = editando ? 2 : sit.passo;
  const feitos = publicado ? [1, 2, 3, 4] : Array.from({ length: passo - 1 }, (_, i) => i + 1);
  return (
    <>
      <Link to="/admin/videos/youtube" className="font-mono text-xs text-muted hover:text-acc">← Vídeos do YouTube</Link>
      <div className="flex flex-wrap items-center gap-3">
        <span className="bg-acc px-2 py-0.5 font-mono text-[11px] font-bold text-ink">{l.tipo === "resumo" ? "RESUMO" : "LISTA"}</span>
        <h1 className="min-w-0 font-display text-xl uppercase leading-tight text-paper sm:text-2xl">{nomeDoLongo(l, 80)}</h1>
        {l.origin === "auto" && <span className="font-mono text-[10px] text-muted">CRIADO SOZINHO</span>}
      </div>
      <Passos atual={passo as 2 | 3 | 4} feitos={[1, ...feitos].filter((x, i, a) => a.indexOf(x) === i)} />
      <FaixaSituacao s={editando && l.status === "falhou" && sit.passo === 3 ? { ...sit, selo: "VOLTOU AO ROTEIRO", tom: "neutro", frase: "Ajuste o roteiro e tente montar de novo; as partes prontas continuam guardadas." } : sit} />
      {d.msg && MSG[d.msg] && <Notice>{MSG[d.msg]}</Notice>}
      {d.erro && <Notice tone="warn">{d.erro}</Notice>}
      {escrevendo ? (
        <Escrevendo l={l} />
      ) : l.status === "falhou" && !l.script ? (
        <FalhaDoRoteiro busy={busy} />
      ) : editando && l.script ? (
        <>
          <Editor key={`${l.id}-${l.script.blocos.map((b) => b.materia ?? b.titulo_curto).join("|")}`} l={l} r={l.script} artes={d.artes} previa={d.previa} problemas={d.problemas} credito={d.credito} busy={busy} />
          <EnviarVideos l={l} r={l.script} enviados={d.enviados} busy={busy} />
        </>
      ) : passo === 3 ? (
        <Montar l={l} busy={busy} />
      ) : (
        <Publicar l={l} cortes={d.cortes} artes={d.artes} agendar={d.agendar} busy={busy} />
      )}
    </>
  );
}

// ---------------------------------------------------------------- Vídeos enviados por você

/** Um vídeo seu por item (o trailer que você baixou): vale no lugar do trailer da Steam e do vídeo da matéria. */
function EnviarVideos({ l, r, enviados, busy }: { l: Longo; r: RoteiroLongo; enviados: Record<number, string>; busy: boolean }) {
  const secao = useRef<HTMLElement>(null);
  const revalidador = useRevalidator();
  const [andamento, setAndamento] = useState("");
  const [enviando, setEnviando] = useState(false);
  const campos = () => [...(secao.current?.querySelectorAll<HTMLInputElement>('input[name="video"]') ?? [])];
  /** Vários arquivos escolhidos de uma vez: um por item que ainda não tem vídeo, na ordem do nome do arquivo. */
  const distribuir = (lista: FileList | null) => {
    const arquivos = [...(lista ?? [])].sort((x, y) => x.name.localeCompare(y.name, "pt-BR", { numeric: true }));
    const livres = campos().filter((c) => c.dataset.tem !== "1");
    const alvo = livres.length >= arquivos.length ? livres : campos();
    alvo.forEach((c, k) => {
      const dt = new DataTransfer();
      if (arquivos[k]) dt.items.add(arquivos[k]);
      c.files = dt.files;
    });
    setAndamento(`${Math.min(arquivos.length, alvo.length)} arquivo(s) distribuídos. Confira o nome em cada item e toque em "Enviar todos".`);
  };
  /** Um pedido por vídeo, em sequência (um pedido só com todos estouraria a memória do servidor). */
  const enviarTodos = async () => {
    const comArquivo = campos().filter((c) => c.files?.length);
    if (!comArquivo.length) return setAndamento("Escolha os arquivos primeiro.");
    setEnviando(true);
    const falhas: string[] = [];
    for (const [k, c] of comArquivo.entries()) {
      setAndamento(`Enviando ${k + 1} de ${comArquivo.length}: ${c.files![0].name}`);
      const fd = new FormData(c.form!);
      fd.set("intent", "enviar_video");
      try {
        const res = await fetch(window.location.pathname, { method: "POST", body: fd });
        const erro = new URL(res.url).searchParams.get("erro");
        if (!res.ok || erro) falhas.push(`${c.files![0].name}: ${erro ?? `erro ${res.status}`}`);
        else c.value = "";
      } catch {
        falhas.push(`${c.files![0].name}: a conexão caiu`);
      }
    }
    setEnviando(false);
    setAndamento(falhas.length ? `Não foram: ${falhas.join("; ")}` : `${comArquivo.length} vídeo(s) enviado(s).`);
    revalidador.revalidate();
  };
  const travado = busy || enviando || l.status === "gerando";
  return (
    <section ref={secao} aria-labelledby="enviar-videos" className="mt-6 flex max-w-[720px] flex-col gap-3 border border-line bg-ink-2 p-3 sm:p-4">
      <h2 id="enviar-videos" className="font-mono text-xs font-bold uppercase text-acc">&gt; SEUS VÍDEOS (OPCIONAL)</h2>
      <p className="text-sm text-body">Baixou o trailer de algum item? Envie aqui (MP4, WebM ou MOV, até 300 MB; o vídeo usa os primeiros 90 segundos). Ele entra no lugar do trailer da Steam. Envie antes de montar.</p>
      <div className="flex flex-col gap-2 border border-line p-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Escolher vários de uma vez (opcional; ou escolha em cada item abaixo)
          <input type="file" multiple accept="video/mp4,video/webm,video/quicktime" disabled={travado} onChange={(e) => distribuir(e.target.files)} className="max-w-full text-xs text-body" />
        </label>
        <button type="button" onClick={() => void enviarTodos()} disabled={travado} className={cx(botaoPrimario, "self-start disabled:opacity-40")}>{enviando ? "Enviando…" : "Enviar todos os vídeos"}</button>
        {andamento && <p aria-live="polite" className="text-xs text-paper">{andamento}</p>}
      </div>
      <ul className="flex flex-col divide-y divide-line">
        {r.blocos.map((b) => {
          const item = b.materia ?? b.posicao - 1;
          const tem = item in enviados;
          return (
            <li key={item} className="flex flex-col gap-2 py-3">
              <span className="text-sm text-paper">
                #{b.posicao} {b.jogo ?? b.titulo_curto}
                {tem && <span className="ml-2 font-mono text-[11px] font-bold uppercase text-acc">VÍDEO ENVIADO{enviados[item] ? ` · ${enviados[item]}` : ""}</span>}
              </span>
              <Form method="post" encType="multipart/form-data" className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="item" value={item} />
                <input type="file" name="video" data-tem={tem ? "1" : "0"} accept="video/mp4,video/webm,video/quicktime" aria-label={`Vídeo do item ${b.posicao}`} className="max-w-full text-xs text-body" />
                <input name="credito" placeholder="Crédito (ex.: Bandai Namco)" maxLength={60} defaultValue={enviados[item] ?? ""} className={cx(inputCls, "min-h-11 max-w-[240px]")} />
                <Button name="intent" value="enviar_video" disabled={travado} className="min-h-11">{tem ? "Trocar o vídeo" : "Enviar"}</Button>
                {tem && <Button name="intent" value="remover_video" disabled={busy} className="min-h-11">Remover</Button>}
              </Form>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- Escrevendo / falha do roteiro

function Escrevendo({ l }: { l: Longo }) {
  return (
    <div className="flex flex-col gap-4">
      <Card title="O Gemini está escrevendo o roteiro">
        <p className="text-sm text-body">Leva até 3 min; a tela atualiza sozinha. Pode sair da página.</p>
        <div aria-hidden className="mt-3 h-1 w-full bg-line"><div className="h-1 w-1/3 bg-acc motion-safe:animate-pulse" /></div>
      </Card>
      <ul className="flex flex-col divide-y divide-line border border-line opacity-60">
        {l.itens.map((it, k) => (
          <LinhaItem key={`${it.postId}-${k}`} posicao={l.tipo === "resumo" ? `#${l.itens.length - k}` : k + 1} appid={it.appid} videoMateria={!it.appid && !!it.temVideo} titulo={it.jogo ?? it.titulo} />
        ))}
      </ul>
    </div>
  );
}

function FalhaDoRoteiro({ busy }: { busy: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <Form method="post">
        <Button tone="primary" name="intent" value="roteiro" disabled={busy} className="min-h-11">Pedir outro roteiro</Button>
      </Form>
      <MenuOutrasAcoes>
        <ExcluirForm busy={busy} />
      </MenuOutrasAcoes>
    </div>
  );
}

function ExcluirForm({ busy, pronto = false }: { busy: boolean; pronto?: boolean }) {
  const aviso = pronto
    ? "Excluir este vídeo? O arquivo, as miniaturas e os vídeos curtos que saíram dele (os que ainda não foram ao TikTok) são apagados. O que já foi publicado no YouTube, no TikTok ou no Instagram você apaga nos aplicativos."
    : "Excluir este vídeo? O roteiro e as partes montadas somem.";
  return (
    <Form method="post" onSubmit={(e) => { if (!confirm(aviso)) e.preventDefault(); }}>
      <Button tone="danger" name="intent" value="descartar" disabled={busy} className="min-h-11">Excluir este vídeo</Button>
    </Form>
  );
}

// ---------------------------------------------------------------- Passo 2: conferir o roteiro (YP7 e YP8)

const palavrasDoBloco = (b: BlocoLongo) => contarPalavras(b.gancho) + b.cenas.reduce((a, c) => a + contarPalavras(c.fala), 0);

function Editor({ l, r, artes, previa, problemas: inicial, credito, busy }: { l: Longo; r: RoteiroLongo; artes: OpcaoArte[]; previa: Previa; problemas: Problema[]; credito: { limite: number; usados: number }; busy: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ad = useActionData<typeof action>();
  const [problemas, setProblemas] = useState<Problema[]>(inicial);
  // "Aprovar" recusado: a lista vem do servidor e a tela rola até ela (sem recarregar o texto antigo).
  useEffect(() => {
    if (ad && "problemas" in ad && ad.problemas) {
      setProblemas(ad.problemas);
      document.getElementById("falta-corrigir")?.scrollIntoView({ block: "center" });
    }
  }, [ad]);
  const recalcular = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!formRef.current) return;
      const fd = new FormData(formRef.current);
      setProblemas(problemasDoRoteiro(aplicarFormulario(r, (k) => (fd.has(k) ? String(fd.get(k)) : null))));
    }, 300);
  };
  const est = estimativaLongo(r.tipo, r.blocos.length, r.previas.length);
  const custo = caracteresDoLongo(r);
  const sobra = credito.limite - credito.usados;
  // Trailer: o da Steam ou o vídeo do YouTube que a própria matéria tem (informado no selo).
  const videoMateria = (b: BlocoLongo) => !b.appid && !!l.itens.find((i) => i.postId === b.postId)?.temVideo;
  const comTrailer = r.blocos.filter((b) => b.appid || videoMateria(b)).length;
  const rank = mostraRanking(r);
  const pos = (b: BlocoLongo, i: number) => (rank ? `#${b.posicao}` : String(i + 1));
  const retomar = l.status === "falhou" && !!l.partes?.feitas.length;
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Form method="post" id="roteiro" ref={formRef} preventScrollReset onChange={recalcular} className="flex min-w-0 flex-col gap-6">
          {ad && "aviso" in ad && <Notice tone="warn">{ad.aviso}</Notice>}
          <ListaProblemas problemas={problemas} />

          <section aria-labelledby="ordem" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="ordem" className="font-mono text-xs font-bold uppercase text-acc">&gt; ORDEM DO VÍDEO</h2>
              <MedidorTrailer comTrailer={comTrailer} total={r.blocos.length} semAviso />
            </div>
            <ul className="flex flex-col divide-y divide-line border border-line">
              {r.blocos.map((b, i) => (
                <LinhaItem
                  key={`${b.postId ?? ""}-${b.materia ?? b.titulo_curto}`}
                  posicao={pos(b, i)}
                  appid={b.appid}
                  videoMateria={videoMateria(b)}
                  titulo={b.titulo_curto}
                  apoio={`≈ ${segundosDaFala(palavrasDoBloco(b))} s${b.jogo ? ` · ${b.jogo}` : ""}`}
                  acoes={
                    <>
                      <button type="submit" name="intent" value={`mover_${i}_cima`} disabled={busy || i === 0} aria-label={`Subir o ${pos(b, i)}`} className="h-11 w-11 border border-line-soft font-mono text-sm text-paper hover:border-acc hover:text-acc disabled:opacity-30">↑</button>
                      <button type="submit" name="intent" value={`mover_${i}_baixo`} disabled={busy || i === r.blocos.length - 1} aria-label={`Descer o ${pos(b, i)}`} className="h-11 w-11 border border-line-soft font-mono text-sm text-paper hover:border-acc hover:text-acc disabled:opacity-30">↓</button>
                      <a href={`#item-${i}`} className="inline-flex min-h-11 items-center px-2 font-mono text-[11px] font-bold text-acc">Ler →</a>
                    </>
                  }
                />
              ))}
            </ul>
            <p className="text-xs text-muted">
              Subir ou descer troca a posição na contagem. {r.tipo === "resumo" || r.lista?.ordem === "decrescente" ? "O último da lista é o #1." : "O primeiro da lista é o #1."}
            </p>
            {comTrailer < r.blocos.length && (
              <p className="text-xs text-body">Itens SÓ IMAGENS usam as fotos da matéria. Para ter trailer, ligue o jogo da Steam na matéria (Matérias → editar → Jogo) ou troque as notícias.</p>
            )}
            {r.blocos.some(videoMateria) && <p className="text-xs text-body">Itens VÍDEO DA MATÉRIA usam como trailer o vídeo do YouTube que a própria matéria tem; se o download falhar na montagem, o item segue só com as imagens.</p>}
          </section>

          {r.blocos.map((b, i) => (
            <ItemCard key={`${b.postId ?? ""}-${b.materia ?? b.titulo_curto}`} b={b} i={i} tipo={r.tipo} posicao={pos(b, i)} videoMateria={videoMateria(b)} previa={previa} busy={busy} tv={ehTV(r)} />
          ))}

          <AberturaEFinal r={r} previa={previa} busy={busy} />

          <VozDoVideo previa={previa} busy={busy} />

          <Card title="Miniatura e título no YouTube">
            <div className="flex flex-col gap-4">
              <Field label="Número deste vídeo" hint="Aparece na vinheta, na miniatura e no título. Excluir um rascunho libera o número dele.">
                <input key={l.edicao} name="edicao" type="number" min={1} inputMode="numeric" defaultValue={l.edicao} className={cx(inputCls, "min-h-11 max-w-[120px]")} />
              </Field>
              <CamposMiniatura r={r} artes={artes} />
              {[0, 1].map((k) => (
                <Field key={k} label={`Título ${k + 1} do vídeo`} hint={<ContadorLetras id={`yt_titulo_${k}`} inicial={r.youtube.titulos[k] ?? ""} max={LIMITES_LONGO.titulo} />}>
                  <input key={`${l.edicao}-${k}`} id={`yt_titulo_${k}`} name={`yt_titulo_${k}`} defaultValue={r.youtube.titulos[k] ?? ""} maxLength={100} className={cx(inputCls, "min-h-11")} />
                </Field>
              ))}
              <p className="-mt-2 text-xs text-muted">O painel guarda os dois; você escolhe qual usar na hora de publicar.</p>
              <Field label="Texto da descrição" hint="Os capítulos e os links entram sozinhos embaixo dele.">
                <textarea name="yt_resumo" defaultValue={r.youtube.resumo} rows={2} className={inputCls} />
              </Field>
            </div>
          </Card>
        </Form>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="Resumo">
            <div className="flex flex-col gap-2 text-sm text-body">
              <p className="font-mono text-xs text-paper">{r.blocos.length} itens · ≈ {mmss(est.segundos)}</p>
              <p className={cx("font-mono text-xs", custo > sobra ? "text-warn" : "text-muted")}>
                ~{custo.toLocaleString("pt-BR")} créditos de voz (sobram {Math.max(0, sobra).toLocaleString("pt-BR")} no mês). Só gasta ao montar; falas já gravadas não gastam de novo.
              </p>
              <MedidorTrailer comTrailer={comTrailer} total={r.blocos.length} semAviso />
              {ehTV(r) && <p className="text-xs text-muted">Estilo: Programa de TV (som do trailer sob a voz, sem música).</p>}
              {avisosTV(r).map((a) => <p key={a} className="text-xs text-warn">{a}</p>)}
              {r.lista && (
                <p className="text-xs text-muted">
                  Artigo: <span className="text-paper">{r.lista.titulo}</span>
                </p>
              )}
            </div>
          </Card>
          <MenuOutrasAcoes>
            <Form method="post" onSubmit={(e) => { if (!confirm("Pedir outro roteiro? O Gemini refaz tudo e o que você editou se perde.")) e.preventDefault(); }}>
              <Button name="intent" value="roteiro" disabled={busy} className="min-h-11">Pedir outro roteiro ao Gemini</Button>
              <p className="mt-1 text-xs text-muted">Refaz tudo; não gasta crédito; o que você editou se perde.</p>
            </Form>
            <Link to={`/admin/videos/youtube/novo?tipo=${l.tipo}&substitui=${l.id}`} className={botaoNormal}>{l.tipo === "resumo" ? "Trocar as notícias" : "Trocar o artigo"}</Link>
            <ExcluirForm busy={busy} />
          </MenuOutrasAcoes>
        </aside>
      </div>

      <BarraPe
        esquerda={<Button form="roteiro" name="intent" value="salvar" disabled={busy} className="min-h-11 w-full">Salvar rascunho</Button>}
        meio={
          <span className="flex flex-wrap items-center justify-center gap-x-2">
            <span>≈ {mmss(est.segundos)} · ~{custo.toLocaleString("pt-BR")} créditos</span>
            {problemas.length ? (
              <button type="button" onClick={() => irAteOCampo("falta-corrigir")} className="min-h-11 font-bold text-warn underline">Falta corrigir {problemas.length}</button>
            ) : (
              <span className="font-bold text-acc">Tudo certo para aprovar</span>
            )}
          </span>
        }
        direita={
          <Button tone="primary" form="roteiro" name="intent" value="aprovar" disabled={busy} className="min-h-11">
            {busy ? "Enviando…" : retomar ? "Salvar e tentar de novo (continua de onde parou)" : "Aprovar e montar o vídeo →"}
          </Button>
        }
      />
    </>
  );
}

function ContadorLetras({ id, inicial, max }: { id: string; inicial: string; max: number }) {
  const [n, setN] = useState(inicial.length);
  useEffect(() => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    if (!el) return;
    const f = () => setN(el.value.length);
    el.addEventListener("input", f);
    return () => el.removeEventListener("input", f);
  }, [id]);
  return <span className={n > max ? "text-warn" : "text-muted"}>{n}/{max}</span>;
}

type Previa = { falas: FalaPrevia[]; gravando: string | null; erro: string | null } | null;

/** Botão de ouvir um trecho (salva o texto e grava o que faltar) e um player por fala já gravada. */
function VozTrecho({ grupo, previa, busy }: { grupo: string; previa: Previa; busy: boolean }) {
  const falas = previa?.falas.filter((f) => f.grupo === grupo) ?? [];
  const gravando = previa?.gravando === grupo || previa?.gravando === "tudo";
  const faltam = falas.filter((f) => !f.url).length;
  return (
    <div className="flex flex-col gap-2 border border-line p-3">
      <button type="submit" name="intent" value={`voz_${grupo}`} disabled={busy || !!previa?.gravando} className={cx(botaoNormal, "self-start disabled:opacity-40")}>
        {gravando && faltam ? "Gravando a voz…" : faltam === falas.length ? "▶ Ouvir a voz deste trecho" : faltam ? `Gravar o que mudou (${faltam})` : "Voz gravada: ouça abaixo"}
      </button>
      {falas.filter((f) => f.url).map((f) => (
        <div key={f.id} className="flex flex-col gap-1 text-xs text-muted">
          <span className="truncate">{f.texto}</span>
          <audio controls preload="none" src={f.url!} aria-label={f.texto} className="h-10 w-full" />
          <button type="submit" name="intent" value={`regravar_${f.id}`} disabled={busy || !!previa?.gravando} className="min-h-11 self-start font-mono text-[11px] text-muted underline hover:text-acc disabled:opacity-40">↻ Saiu engasgada? Gravar de novo</button>
        </div>
      ))}
    </div>
  );
}

/** Voz do vídeo inteiro (ouvir em sequência) e correção de pronúncia. */
function VozDoVideo({ previa, busy }: { previa: Previa; busy: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [tocando, setTocando] = useState<number | null>(null);
  const prontas = previa?.falas.filter((f) => f.url) ?? [];
  const faltam = (previa?.falas.length ?? 0) - prontas.length;
  useEffect(() => () => audio.current?.pause(), []);
  const tocar = (k: number) => {
    audio.current?.pause();
    if (k >= prontas.length) return setTocando(null);
    const a = new Audio(prontas[k].url!);
    audio.current = a;
    a.onended = () => tocar(k + 1);
    setTocando(k);
    void a.play().catch(() => setTocando(null));
  };
  return (
    <Card title="Voz do vídeo: ouvir antes de montar">
      <div className="flex flex-col gap-3">
        {previa?.erro && <Notice tone="warn">{previa.erro}</Notice>}
        <p className="text-sm text-body">Gravar aqui gasta os créditos agora, e a montagem reaproveita: não gasta duas vezes. Se mudar um texto, só o trecho mudado é gravado de novo.</p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" name="intent" value="voz_tudo" disabled={busy || !!previa?.gravando || !faltam} className={cx(botaoNormal, "disabled:opacity-40")}>
            {previa?.gravando ? "Gravando…" : faltam ? `Gravar o vídeo todo (${faltam} falas)` : "Tudo gravado"}
          </button>
          {prontas.length > 0 && (
            <button type="button" onClick={() => (tocando == null ? tocar(0) : (audio.current?.pause(), setTocando(null)))} className={botaoPrimario}>
              {tocando == null ? "▶ Ouvir tudo em sequência" : "■ Parar"}
            </button>
          )}
        </div>
        {tocando != null && <p aria-live="polite" className="text-sm text-paper">{prontas[tocando]?.texto}</p>}
        <fieldset className="grid gap-2 border-t border-line pt-3 sm:grid-cols-[1fr_1fr_auto]">
          <legend className="font-mono text-xs font-bold uppercase text-body">Corrigir pronúncia</legend>
          <input name="pron_de" placeholder="Como está escrito (ex.: Thelecia)" aria-label="Palavra como está escrita" className={cx(inputCls, "min-h-11")} />
          <input name="pron_para" placeholder="Como falar (ex.: Telécia)" aria-label="Como a voz deve falar" className={cx(inputCls, "min-h-11")} />
          <Button name="intent" value="pronuncia" disabled={busy} className="min-h-11">Salvar pronúncia</Button>
        </fieldset>
        <Link to="/admin/videos?aba=pronuncia" className="font-mono text-xs text-acc underline">Ver todas as pronúncias salvas →</Link>
      </div>
    </Card>
  );
}

function ItemCard({ b, i, tipo, posicao, videoMateria, previa, busy, tv = false }: { b: BlocoLongo; i: number; tipo: RoteiroLongo["tipo"]; posicao: string; videoMateria: boolean; previa: Previa; busy: boolean; tv?: boolean }) {
  const p = `b${i}_`;
  const [textos, setTextos] = useState<string[]>([b.gancho, ...b.cenas.map((c) => c.fala)]);
  const [titulo, setTitulo] = useState(b.titulo_curto);
  const muda = (k: number) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setTextos((t) => t.map((x, j) => (j === k ? e.target.value : x)));
  const palavras = textos.reduce((a, t) => a + contarPalavras(t), 0);
  return (
    <section id={`item-${i}`} className="scroll-mt-24 border border-line bg-ink-2 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-display text-4xl leading-none text-acc">{posicao}</span>
        <Capinha appid={b.appid} alt="" grande />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {b.jogo && <span className="text-sm text-paper">{b.jogo}</span>}
          <span className="flex flex-wrap items-center gap-2">
            <Selo tipo={b.appid ? "trailer" : videoMateria ? "materia" : "imagens"} />
            {b.url && <a href={b.url} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-acc underline">Ler a matéria ↗</a>}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-4">
        <Field label="Título na tela" hint={<span className={titulo.length > LIMITES_LONGO.tituloCurto ? "text-warn" : "text-muted"}>{titulo.length}/{LIMITES_LONGO.tituloCurto}</span>}>
          <input name={`${p}titulo`} defaultValue={b.titulo_curto} maxLength={LIMITES_LONGO.tituloCurto} onChange={(e) => setTitulo(e.target.value)} className={cx(inputCls, "min-h-11")} />
        </Field>

        <fieldset>
          <legend className="mb-1.5 font-mono text-xs font-bold uppercase text-body">É fato ou rumor?</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {(
              [
                ["confirmado", "Confirmado"],
                ["rumor", "Rumor"],
                ["", "Não mostrar"],
              ] as const
            ).map(([v, rotulo]) => (
              <label key={rotulo} className="cursor-pointer">
                <input type="radio" name={`${p}status`} value={v} defaultChecked={(b.status ?? "") === v} className="peer sr-only" />
                <span className="flex min-h-11 items-center justify-center border border-line-soft px-2 text-center font-mono text-[11px] font-bold uppercase text-body transition-colors duration-150 peer-checked:bg-acc peer-checked:text-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-acc">{rotulo}</span>
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">Aparece como selo no começo do item.</p>
        </fieldset>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold uppercase text-body">O que a voz fala</span>
            <MedidorFala palavras={palavras} tipo={tipo} />
          </div>
          <div className="flex flex-col gap-1">
            <textarea
              id={`${p}gancho`}
              name={`${p}gancho`}
              defaultValue={b.gancho}
              rows={2}
              style={altoAuto}
              onChange={muda(0)}
              aria-label={`Item ${posicao}, frase de abertura`}
              className="w-full resize-none border-0 border-b border-line-soft bg-transparent py-2 text-[15px] leading-relaxed text-paper focus:border-acc focus:outline-none"
            />
            {b.cenas.map((c, k) => (
              <textarea
                key={k}
                id={`${p}c${k}_fala`}
                name={`${p}c${k}_fala`}
                defaultValue={c.fala}
                rows={2}
                style={altoAuto}
                onChange={muda(k + 1)}
                aria-label={`Item ${posicao}, trecho ${k + 2}`}
                className="w-full resize-none border-0 border-b border-line-soft bg-transparent py-2 text-[15px] leading-relaxed text-paper focus:border-acc focus:outline-none"
              />
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">A primeira frase também abre o vídeo curto deste item.</p>
        </div>

        <VozTrecho grupo={`b${i}`} previa={previa} busy={busy} />

        <details id={`${p}avancado`} className="border border-line">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 font-mono text-xs text-muted hover:text-acc">{tv ? "Ajustes avançados deste item (pausas do locutor, som do trailer)" : "Ajustes avançados deste item (música, o que aparece, palavras gigantes)"}</summary>
          {tv ? (
            <div className="flex flex-col gap-4 border-t border-line p-3">
              <div className="flex flex-col gap-3">
                <span className="font-mono text-xs font-bold uppercase text-body">Pausa do locutor depois de cada trecho (só o trailer, com o som dele)</span>
                {b.cenas.map((c, k) => (
                  <label key={k} className="flex flex-col gap-1 text-xs text-muted">
                    Depois do trecho {k + 1}{k === b.cenas.length - 1 ? " (o fim do item já tem pausa)" : ""}
                    <select name={`${p}c${k}_pausa`} defaultValue={c.pausa ?? ""} disabled={k === b.cenas.length - 1} className={cx(inputCls, "min-h-11")}>
                      <option value="">Sem pausa</option>
                      <option value="curta">Pausa curta (≈ 2 s)</option>
                      <option value="longa">Pausa longa (≈ 4,5 s; no máximo 1 por item)</option>
                    </select>
                  </label>
                ))}
              </div>
              <Field label="Som do trailer neste item" hint="“Mais baixo” serve para trailer com diálogo que briga com o locutor.">
                <select name={`${p}som`} defaultValue={b.somTrailer ?? "normal"} className={cx(inputCls, "min-h-11")}>
                  <option value="normal">Normal</option>
                  <option value="baixo">Mais baixo</option>
                  <option value="mudo">Sem o som do trailer</option>
                </select>
              </Field>
            </div>
          ) : (
          <div className="flex flex-col gap-4 border-t border-line p-3">
            <Field label="Música de fundo">
              <select name={`${p}clima`} defaultValue={b.clima ?? ""} className={cx(inputCls, "min-h-11")}>
                <option value="">Automática</option>
                <option value="energia">Animada</option>
                <option value="tensao">Tensa</option>
                <option value="aventura">Aventura</option>
              </select>
            </Field>
            <div className="flex flex-col gap-3">
              <span className="font-mono text-xs font-bold uppercase text-body">O que aparece em cada trecho</span>
              {b.cenas.map((c, k) => (
                <div key={k} className="grid gap-2 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs text-muted">
                    Trecho {k + 2}: imagem
                    <select name={`${p}c${k}_visual`} defaultValue={c.visual ?? ""} className={cx(inputCls, "min-h-11")}>
                      <option value="">Automático (recomendado)</option>
                      <option value="trailer">Trailer</option>
                      <option value="imagem">Foto</option>
                      <option value="dividido">Trailer + dado ao lado</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-muted">
                    Trecho {k + 2}: dado na tela
                    <select id={`${p}c${k}_cartao`} name={`${p}c${k}_cartao`} defaultValue={c.cartao ?? ""} className={cx(inputCls, "min-h-11")}>
                      <option value="">Sem dado na tela</option>
                      {CARTOES_LONGO.map((t) => <option key={t} value={t}>{ROTULO_CARTAO[t]}</option>)}
                    </select>
                  </label>
                </div>
              ))}
            </div>
            <Field label="Palavras gigantes na tela" hint="1 ou 2, separadas por vírgula; precisam estar na fala.">
              <input name={`${p}destaques`} defaultValue={(b.destaques ?? []).join(", ")} className={cx(inputCls, "min-h-11")} />
            </Field>
          </div>
          )}
        </details>
      </div>
    </section>
  );
}

function AberturaEFinal({ r, previa, busy }: { r: RoteiroLongo; previa: Previa; busy: boolean }) {
  const [gancho, setGancho] = useState(r.gancho.fala);
  return (
    <Card title="Abertura e final">
      <div className="flex flex-col gap-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="gancho" className="font-mono text-xs font-bold uppercase text-body">Primeira frase do vídeo</label>
            <MedidorFala palavras={contarPalavras(gancho)} tipo={r.tipo} gancho />
          </div>
          <textarea id="gancho" name="gancho" defaultValue={r.gancho.fala} rows={2} style={altoAuto} onChange={(e) => setGancho(e.target.value)} className={inputCls} />
          <p className="mt-1 text-xs text-muted">{ehTV(r) ? "Fala do jogo destaque pelo nome e termina numa pergunta que leva aos outros jogos." : "Promete sem contar qual é o #1."}</p>
        </div>
        {ehTV(r) && (
          <Field label="Fala do desfile" hint="Cita todos os jogos, na ordem em que aparecem; cada nome aparece com o trailer dele na tela.">
            <textarea id="desfile" name="desfile" defaultValue={r.desfile?.fala ?? ""} rows={2} style={altoAuto} className={inputCls} />
          </Field>
        )}
        <VozTrecho grupo="gancho" previa={previa} busy={busy} />
        {ehTV(r) && (
          <Field label="Resumo antes da pergunta" hint="1 ou 2 frases, até 30 palavras.">
            <textarea id="fechamento_fala" name="fechamento_fala" defaultValue={r.fechamentoFala ?? ""} rows={2} style={altoAuto} className={inputCls} />
          </Field>
        )}
        <Field label="Pergunta para os comentários">
          <input name="pergunta" defaultValue={r.pergunta} maxLength={90} className={cx(inputCls, "min-h-11")} />
        </Field>
        <VozTrecho grupo="fim" previa={previa} busy={busy} />
        <details className="border border-line">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 font-mono text-xs text-muted hover:text-acc">Ajustes avançados (chamadas "Ainda vem", item mais forte, despedida)</summary>
          <div className="flex flex-col gap-4 border-t border-line p-3">
            {r.lista && !r.lista.ranking && (
              <Field label="Item mais forte" hint="A chamada 'Ainda vem' mostra o nome dele.">
                <select name="lista_forte" defaultValue={r.blocos[indiceDoAlvo(r)]?.materia ?? ""} className={cx(inputCls, "min-h-11")}>
                  {r.blocos.map((b, k) => <option key={k} value={b.materia ?? k}>{`${k + 1}. ${b.titulo_curto}`}</option>)}
                </select>
              </Field>
            )}
            {r.previas.length === 0 ? (
              <p className="text-xs text-muted">{ehTV(r) ? "O estilo Programa de TV não usa chamadas “Ainda vem”." : "Sem chamadas “Ainda vem” neste vídeo."}</p>
            ) : (
              r.previas.map((pv, k) => (
                <Field key={k} label={`Chamada "Ainda vem" nº ${k + 1}`} hint="Aparece entre os itens para segurar quem está assistindo; máx. 16 palavras.">
                  <input id={`previa_${k}`} name={`previa_${k}`} defaultValue={pv.fala} className={cx(inputCls, "min-h-11")} />
                </Field>
              ))
            )}
            <Field label="Frase de despedida">
              <input name="fechamento" defaultValue={r.fechamento} maxLength={90} className={cx(inputCls, "min-h-11")} />
            </Field>
          </div>
        </details>
      </div>
    </Card>
  );
}

/** Arte de fundo (de qualquer item) e palavras das miniaturas A e B; o destaque é por toque na palavra. */
function CamposMiniatura({ r, artes }: { r: RoteiroLongo; artes: OpcaoArte[] }) {
  const prometido = r.blocos[indiceDoAlvo(r)];
  const salvo = `${r.miniatura.arteItem ?? prometido?.materia ?? (prometido?.posicao ?? 1) - 1}:${r.miniatura.arte ?? 0}`;
  const [arte, setArte] = useState(salvo);
  const [a, setA] = useState(r.miniatura.a.join(" "));
  const [b, setB] = useState(r.miniatura.b.join(" "));
  const [dA, setDA] = useState(r.miniatura.destaqueA);
  const [escalaA, setEscalaA] = useState(r.miniatura.escalaA ?? 1);
  const [escalaB, setEscalaB] = useState(r.miniatura.escalaB ?? 1);
  const sugestoes = useFetcher<{ chamadas?: Chamada[]; falhaMini?: string }>();
  const real = useFetcher<{ imagens?: string[]; falhaMini?: string }>();
  const pedir = (f: typeof real | typeof sugestoes, intent: string, botaoClicado: HTMLButtonElement) => {
    const fd = new FormData(botaoClicado.form!);
    fd.set("intent", intent);
    void f.submit(fd, { method: "post" });
  };
  const usar = (c: Chamada) => {
    setA(c.a);
    setB(c.b);
    setDA(c.destaque);
  };
  const separar = (t: string, max: number) => t.trim().split(/[\s,]+/).filter(Boolean).slice(0, max).map((x) => x.toUpperCase());
  const palavrasA = separar(a, 8);
  const destaque = Math.min(dA, Math.max(0, palavrasA.length - 1));
  const escolhida = artes.find((x) => x.valor === arte) ?? artes[0];
  const ajusteA = ajustarTitulo(palavrasA, escalaA);
  const ajusteB = ajustarTitulo(separar(b, 4), escalaB, { linhas: 3, larguraMax: 780, max: 200 });
  return (
    <div className="flex flex-col gap-4">
      {escolhida && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-mono text-xs font-bold uppercase text-body">Imagem de fundo ({artes.length} opções)</legend>
          <input type="hidden" name="mini_arte" value={escolhida.valor} />
          <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4">
            {artes.map((o) => (
              <button key={o.valor} type="button" onClick={() => setArte(o.valor)} aria-pressed={escolhida.valor === o.valor} aria-label={`Imagem de ${o.rotulo}`} className={cx("relative aspect-video overflow-hidden border-2", escolhida.valor === o.valor ? "border-acc" : "border-transparent opacity-70 hover:opacity-100")}>
                <img src={o.src} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 truncate bg-ink/80 px-1 font-mono text-[9px] text-paper">{o.rotulo}</span>
                {escolhida.valor === o.valor && <span className="absolute left-1 top-1 bg-acc px-1.5 font-mono text-[10px] font-bold text-ink">ESCOLHIDA</span>}
              </button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {[ajusteA, ajusteB].map(({ linhas, tam }, m) => (
              <figure key={m} className="flex flex-col gap-1">
                <div className="relative aspect-video w-full overflow-hidden border border-line bg-ink [container-type:inline-size]">
                  <img src={escolhida.src} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-[rgba(6,8,7,0.92)] via-[rgba(6,8,7,0.5)] to-transparent" />
                  <div className="absolute left-2 top-2 flex items-center bg-ink/80 px-1.5 py-0.5 font-display text-[10px] uppercase leading-none text-paper">RESPAWNOU<span className="text-acc">.</span></div>
                  {/* Tamanho proporcional ao da imagem real (1280 px de largura). */}
                  <div className="absolute inset-y-0 left-3 flex flex-col justify-center font-display uppercase leading-[0.98]" style={{ fontSize: `${(tam / 1280) * 100}cqw` }}>
                    {linhas.map((linha, k) => (
                      <span key={k} className="flex gap-1.5">
                        {linha.map((w) => <span key={w.indice} className={m === 0 && w.indice === destaque ? "text-acc" : "text-paper"}>{w.texto}</span>)}
                      </span>
                    ))}
                  </div>
                  {m === 1 && <span className="absolute right-2 top-1/4 font-display text-6xl leading-none text-acc">#1</span>}
                  <span className="absolute inset-x-0 bottom-0 h-1 bg-acc" />
                </div>
                <figcaption className="font-mono text-[10px] text-muted">Miniatura {m === 0 ? "A" : "B"} (prévia aproximada)</figcaption>
              </figure>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-col gap-2">
        <button type="button" onClick={(e) => pedir(sugestoes, "chamadas", e.currentTarget)} disabled={sugestoes.state !== "idle"} className={cx(botaoPrimario, "self-start disabled:opacity-40")}>
          {sugestoes.state !== "idle" ? "Criando chamadas…" : "✦ Gerar título chamativo"}
        </button>
        {sugestoes.data?.falhaMini && <p className="text-xs text-warn">{sugestoes.data.falhaMini}</p>}
        {!!sugestoes.data?.chamadas?.length && (
          <ul className="flex flex-col divide-y divide-line border border-line">
            {sugestoes.data.chamadas.map((c) => (
              <li key={`${c.a}|${c.b}`}>
                <button type="button" onClick={() => usar(c)} aria-pressed={a === c.a && b === c.b} className={cx("flex min-h-11 w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-ink-3", a === c.a && b === c.b && "bg-ink-3")}>
                  <span className="font-display text-lg uppercase leading-tight text-paper">{c.a.split(" ").map((w, k) => <span key={k} className={k === c.destaque ? "text-acc" : ""}>{w} </span>)}</span>
                  <span className="font-mono text-[11px] text-muted">Miniatura B: {c.b}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Field label="Palavras da miniatura A (até 8)">
        <input id="mini_a" name="mini_a" value={a} onChange={(e) => setA(e.target.value)} className={cx(inputCls, "min-h-11")} />
      </Field>
      {palavrasA.length > 1 && (
        <div>
          <p className="mb-1.5 font-mono text-xs font-bold uppercase text-body">Toque na palavra que fica verde</p>
          <div className="flex flex-wrap gap-2">
            {palavrasA.map((w, k) => (
              <button key={`${w}-${k}`} type="button" aria-pressed={k === destaque} onClick={() => setDA(k)} className={cx("min-h-11 px-4 font-mono text-xs font-bold", k === destaque ? "bg-acc text-ink" : "border border-line-soft text-paper hover:border-acc")}>{w}</button>
            ))}
          </div>
        </div>
      )}
      <input type="hidden" name="mini_destaque" value={destaque} />
      <TamanhoDaLetra rotulo="Tamanho da letra na miniatura A" campo="mini_escala_a" valor={escalaA} mudar={setEscalaA} />
      <Field label="Palavras da miniatura B (até 4)">
        <input id="mini_b" name="mini_b" value={b} onChange={(e) => setB(e.target.value)} className={cx(inputCls, "min-h-11")} />
      </Field>
      <TamanhoDaLetra rotulo="Tamanho da letra na miniatura B" campo="mini_escala_b" valor={escalaB} mudar={setEscalaB} />
      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <button type="button" onClick={(e) => pedir(real, "ver_miniatura", e.currentTarget)} disabled={real.state !== "idle"} className={cx(botaoNormal, "self-start disabled:opacity-40")}>
          {real.state !== "idle" ? "Gerando a imagem…" : "Ver como fica de verdade"}
        </button>
        {real.data?.falhaMini && <p className="text-xs text-warn">{real.data.falhaMini}</p>}
        {real.data?.imagens?.map((src, k) => <img key={k} src={src} alt={`Miniatura ${k === 0 ? "A" : "B"} real`} className="w-full max-w-xl border border-line" />)}
      </div>
    </div>
  );
}

function TamanhoDaLetra({ rotulo, campo, valor, mudar }: { rotulo: string; campo: string; valor: number; mudar: (v: number) => void }) {
  const b = "h-11 w-11 border border-line-soft font-mono text-lg text-paper hover:border-acc hover:text-acc disabled:opacity-30";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="hidden" name={campo} value={valor} />
      <span className="font-mono text-xs font-bold uppercase text-body">{rotulo}</span>
      <button type="button" aria-label={`Diminuir: ${rotulo}`} disabled={valor <= ESCALA.min} onClick={() => mudar(limitarEscala(valor - ESCALA.passo))} className={b}>−</button>
      <span aria-live="polite" className="w-14 text-center font-mono text-xs text-paper">{Math.round(valor * 100)}%</span>
      <button type="button" aria-label={`Aumentar: ${rotulo}`} disabled={valor >= ESCALA.max} onClick={() => mudar(limitarEscala(valor + ESCALA.passo))} className={b}>+</button>
    </div>
  );
}

// ---------------------------------------------------------------- Passo 3: montar (YP9)

function Montar({ l, busy }: { l: Longo; busy: boolean }) {
  const e = etapasDaMontagem(l);
  const falhou = l.status === "falhou";
  const fila = l.status === "aprovado";
  const comecou = l.approved_at ? new Date(l.approved_at) : null;
  const hora = comecou ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(comecou) : "";
  const min = comecou ? Math.max(0, Math.round((Date.now() - comecou.getTime()) / 60000)) : 0;
  const atual = e.partes.find((p) => p.estado === "atual")?.nome ?? "";
  return (
    <div className="flex max-w-[720px] flex-col gap-4">
      {falhou ? (
        <>
          <Notice tone="warn">A montagem parou: {l.error}</Notice>
          <div className="flex flex-wrap gap-2">
            <Form method="post"><Button tone="primary" name="intent" value="aprovar" disabled={busy} className="min-h-11">Tentar de novo (continua de onde parou)</Button></Form>
            <Link to="?editar=1" className={botaoNormal}>Voltar ao roteiro</Link>
          </div>
          <p className="text-xs text-muted">Copie a mensagem e mande no chat se repetir.</p>
        </>
      ) : (
        <Card title={fila ? "Na fila" : "Montando o vídeo"}>
          <div className="flex flex-col gap-3">
            <div className="flex items-end justify-between gap-3">
              <div className="h-3 flex-1 bg-ink" role="progressbar" aria-label="Andamento da montagem" aria-valuemin={0} aria-valuemax={100} aria-valuenow={e.pct} aria-valuetext={`${e.pct}%${atual ? `, montando ${atual}` : ""}`}>
                <div className="h-3 bg-acc transition-[width] duration-500" style={{ width: `${e.pct}%` }} />
              </div>
              <span className="font-display text-5xl leading-none text-acc">{e.pct}%</span>
            </div>
            <p className="font-mono text-[11px] text-muted" suppressHydrationWarning>
              {fila ? "Esperando a vez: o servidor monta um vídeo por vez." : comecou ? `Começou às ${hora} · há ${min} min · costuma levar de 20 a 40 min` : "Começando…"}
            </p>
            <ol className="flex flex-col gap-1">
              {e.etapas.map((et, k) => (
                <li key={et.nome} className={cx("flex flex-col gap-1.5 px-2 py-1.5", et.estado === "atual" && "bg-ink-3")}>
                  <span className={cx("flex items-center gap-2 text-sm", et.estado === "atual" ? "font-bold text-paper" : et.estado === "feita" ? "text-body" : "text-muted")}>
                    <span aria-hidden className="flex w-4 justify-center font-mono text-xs">
                      {et.estado === "feita" ? <span className="text-acc">✓</span> : et.estado === "atual" ? <span className="h-2 w-2 bg-acc motion-safe:animate-pulse" /> : "·"}
                    </span>
                    {et.nome}
                  </span>
                  {k === 2 && e.partes.length > 0 && (
                    <span className="flex flex-wrap gap-1 pl-6 font-mono text-[11px]">
                      {e.partes.map((p, j) => (
                        <span key={`${p.nome}-${j}`} className={cx("px-1.5 py-0.5", p.estado === "feita" ? "bg-acc/15 text-acc" : p.estado === "atual" ? "border border-acc text-paper" : "bg-line text-muted")}>
                          {p.estado === "feita" ? "✓ " : ""}{p.nome}
                        </span>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ol>
            <p className="text-sm text-body">Pode fechar esta página: a montagem continua no servidor.</p>
            <Form method="post" onSubmit={(ev) => { if (!confirm("Cancelar a montagem? O vídeo volta para o rascunho na hora, com o seu roteiro. As partes já montadas ficam guardadas e a próxima montagem continua delas.")) ev.preventDefault(); }}>
              <Button tone="danger" name="intent" value="cancelar" disabled={busy} className="min-h-11">{fila ? "Tirar da fila" : "Cancelar a montagem"}</Button>
            </Form>
          </div>
        </Card>
      )}
      {(falhou || fila) && (
        <MenuOutrasAcoes>
          <ExcluirForm busy={busy} />
        </MenuOutrasAcoes>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Passo 4: publicar (YP10)

/** "2026-12-07 15:00:00" (UTC) → "seg 07/12 12h" (Brasília). */
const quandoBR = (utc: string) => {
  const d = new Date(new Date(`${utc.replace(" ", "T")}Z`).getTime() - 3 * 3600_000);
  return quandoCurto(d.toISOString().slice(0, 10), d.getUTCHours());
};

function Publicar({ l, cortes, artes, agendar, busy }: { l: Longo; cortes: CorteResumo[]; artes: OpcaoArte[]; agendar: string | null; busy: boolean }) {
  const publicado = l.youtube_status === "publicado";
  const chave = `yt-publicar-${l.id}`;
  const [feitos, setFeitos] = useState<number[]>([]);
  const [titulo, setTitulo] = useState(0);
  const [verTudo, setVerTudo] = useState(false);
  useEffect(() => {
    try {
      setFeitos(JSON.parse(localStorage.getItem(chave) ?? "[]") as number[]);
    } catch {
      /* sem localStorage */
    }
  }, [chave]);
  const marcar = (n: number, v = true) =>
    setFeitos((a) => {
      const novo = v ? [...new Set([...a, n])] : a.filter((x) => x !== n);
      try {
        localStorage.setItem(chave, JSON.stringify(novo));
      } catch {
        /* ignora */
      }
      return novo;
    });
  const tem = (n: number) => feitos.includes(n);
  const c = l.captions;
  const proximo = [1, 2, 3, 4, 5, 6].find((n) => !tem(n)) ?? 7;
  const todos16 = [1, 2, 3, 4, 5, 6].every(tem);
  const total = [1, 2, 3, 4, 5, 6].filter(tem).length + (publicado ? 1 : 0);
  const sit1 = proximo === 1;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <div className="flex min-w-0 flex-col gap-6">
        {l.video && (
          <video controls playsInline preload="metadata" poster={l.covers[0]} className="aspect-video w-full bg-ink">
            <source src={l.video} type="video/mp4" />
          </video>
        )}
        <p className="font-mono text-[11px] text-muted">
          {mmss(l.duration_s)} · 1920×1080{l.chars ? ` · gastou ${l.chars.toLocaleString("pt-BR")} créditos` : ""}
        </p>
        {!publicado && (
          <Form method="post" onSubmit={(e) => { if (!confirm("Voltar ao roteiro e montar de novo? O MP4 e as miniaturas atuais são apagados. Falas que mudarem gastam crédito de voz.")) e.preventDefault(); }}>
            <Button name="intent" value="reabrir" disabled={busy} className="min-h-11">Voltar ao roteiro e montar de novo</Button>
          </Form>
        )}
        <Cortes l={l} cortes={cortes} busy={busy} />
        {l.script && (
          <details className="border border-line bg-ink-2">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 font-mono text-xs font-bold uppercase text-body hover:text-acc">Refazer as miniaturas</summary>
            <Form method="post" className="flex flex-col gap-4 border-t border-line p-4">
              <CamposMiniatura r={l.script} artes={artes} />
              <div>
                <Button name="intent" value="miniaturas" disabled={busy} className="min-h-11">Refazer miniaturas</Button>
                <p className="mt-1 text-xs text-muted">O vídeo não muda e não gasta crédito.</p>
              </div>
            </Form>
          </details>
        )}
        <MenuOutrasAcoes>
          <ExcluirForm busy={busy} pronto />
        </MenuOutrasAcoes>
      </div>

      <section aria-labelledby="publicar" className="border border-line bg-ink-2 p-4 lg:sticky lg:top-4 lg:self-start">
        <div className="flex items-center justify-between">
          <h2 id="publicar" className="font-mono text-xs font-bold uppercase text-acc">&gt; PUBLICAR NO YOUTUBE</h2>
          <span className="font-mono text-xs text-muted">{total} DE 7</span>
        </div>
        <ol className="mt-2 divide-y divide-line">
          <ItemChecklist n={1} titulo="Baixar o vídeo" dica="Arquivo grande (centenas de MB)." feito={tem(1)} onFeito={(v) => marcar(1, v)}>
            {l.video && <a href={l.video} download onClick={() => marcar(1)} className={sit1 ? botaoPrimario : botaoNormal}>Baixar MP4</a>}
          </ItemChecklist>
          <ItemChecklist n={2} titulo="Baixar as 2 miniaturas" dica="Use as duas no 'Testar e comparar' do YouTube Studio." feito={tem(2)} onFeito={(v) => marcar(2, v)}>
            {l.covers.map((cv, k) => (
              <a key={cv} href={cv} download onClick={() => marcar(2)} className="flex items-center gap-2">
                <img src={cv} alt={`Miniatura ${k === 0 ? "A" : "B"}`} className="aspect-video w-24 object-cover" loading="lazy" />
                <span className={botaoNormal}>Baixar {k === 0 ? "A" : "B"}</span>
              </a>
            ))}
          </ItemChecklist>
          <ItemChecklist n={3} titulo="Escolher e copiar o título" feito={tem(3)} onFeito={(v) => marcar(3, v)}>
            <div className="flex w-full flex-col gap-2">
              {(c?.titulos ?? []).map((t, k) => (
                <label key={k} className="flex min-h-11 cursor-pointer items-start gap-2 text-sm text-paper">
                  <input type="radio" name="titulo" checked={titulo === k} onChange={() => setTitulo(k)} className="mt-1 h-4 w-4 accent-[#c8ff2e]" />
                  <span className="min-w-0 flex-1 break-words">{t}</span>
                </label>
              ))}
              <Copiar texto={c?.titulos[titulo] ?? ""} rotulo="Copiar" aoCopiar={() => marcar(3)} className="self-start" />
            </div>
          </ItemChecklist>
          <ItemChecklist n={4} titulo="Copiar a descrição" dica={c?.capitulos?.length ? "Já tem os capítulos, os links das matérias e os créditos dos trailers." : undefined} feito={tem(4)} onFeito={(v) => marcar(4, v)}>
            <div className="flex w-full flex-col gap-2">
              {!c?.capitulos?.length && <p className="text-xs text-warn">Sem capítulos: o vídeo tem menos de 3 partes de 10 s.</p>}
              <pre className={cx("overflow-auto whitespace-pre-wrap border border-line bg-ink p-2 font-sans text-xs text-body", !verTudo && "max-h-40")}>{c?.descricao ?? ""}</pre>
              <div className="flex flex-wrap gap-2">
                <Copiar texto={c?.descricao ?? ""} rotulo="Copiar" aoCopiar={() => marcar(4)} />
                <button type="button" onClick={() => setVerTudo((v) => !v)} className="min-h-11 font-mono text-xs text-muted hover:text-acc">{verTudo ? "ver menos" : "ver tudo"}</button>
              </div>
            </div>
          </ItemChecklist>
          <ItemChecklist n={5} titulo="Copiar as tags" dica="Cole no campo Tags, em 'Mostrar mais'." feito={tem(5)} onFeito={(v) => marcar(5, v)}>
            <Copiar texto={(c?.tags ?? []).join(", ")} rotulo="Copiar" aoCopiar={() => marcar(5)} />
          </ItemChecklist>
          {c?.srt && (
            <li className="flex flex-col gap-1 border-t border-line-soft py-3 text-xs text-muted">
              <span>Opcional: legenda do vídeo (o estilo TV não queima legenda). No YouTube Studio: Legendas → Adicionar → Enviar arquivo.</span>
              <a href={c.srt} download className={cx(botaoNormal, "self-start")}>Baixar legendas (.srt)</a>
            </li>
          )}
          <ItemChecklist n={6} titulo="Subir no YouTube Studio" dica={agendar ? `Agende para ${agendar}.` : undefined} feito={tem(6)} onFeito={(v) => marcar(6, v)}>
            <a href="https://studio.youtube.com" target="_blank" rel="noreferrer" onClick={() => marcar(6)} className={botaoNormal}>Abrir o YouTube Studio ↗</a>
          </ItemChecklist>
          <li className="flex flex-col gap-2 py-3">
            <div className="flex items-start gap-3">
              <span className={cx("flex h-7 w-7 shrink-0 items-center justify-center font-mono text-xs font-bold", publicado ? "bg-acc text-ink" : "border border-line-soft text-muted")}>{publicado ? "✓" : 7}</span>
              <div className="min-w-0 flex-1">
                <p className={cx("text-sm", publicado ? "text-muted line-through" : "text-paper")}>Marcar como publicado</p>
                {publicado && (
                  <p className="mt-0.5 text-xs text-acc">
                    Publicado ✓{l.youtube_id && <> · <a href={`https://youtu.be/${l.youtube_id}`} target="_blank" rel="noreferrer" className="underline">Ver no YouTube ↗</a></>}
                  </p>
                )}
              </div>
            </div>
            {publicado ? (
              <Form method="post" className="pl-10">
                <button name="intent" value="despublicado" className="min-h-11 font-mono text-xs text-muted underline hover:text-acc">desfazer</button>
              </Form>
            ) : (
              <Form method="post" className="flex flex-col gap-2 pl-10">
                <input name="youtube" inputMode="url" placeholder="Link do vídeo no YouTube (opcional)" aria-label="Link do vídeo no YouTube" className={cx(inputCls, "min-h-11")} />
                <Button tone={todos16 ? "primary" : "default"} name="intent" value="publicado" disabled={busy} className="min-h-11 self-start">Marcar como publicado</Button>
              </Form>
            )}
          </li>
        </ol>
      </section>
    </div>
  );
}

function Cortes({ l, cortes, busy }: { l: Longo; cortes: CorteResumo[]; busy: boolean }) {
  const posicao = (b: number | null) => (b != null ? l.script?.blocos[b]?.posicao : undefined);
  const faltam = cortes.length < Math.min(3, l.script?.blocos.length ?? 0);
  const estado = (c: CorteResumo): ReactNode => {
    const g = /^g:(\d+):/.exec(c.progress ?? "");
    if (c.status === "pronto") return "pronto";
    if (c.status === "gerando") return `montando${g ? ` ${g[1]}%` : ""}`;
    if (c.status === "aprovado") return "na fila para montar";
    if (c.status === "falhou") return <span className="text-warn">não saiu{c.error ? `: ${c.error}` : ""}</span>;
    return "rascunho";
  };
  return (
    <section aria-labelledby="curtos" className="flex flex-col gap-3">
      <h2 id="curtos" className="font-mono text-xs font-bold uppercase text-acc">&gt; VÍDEOS CURTOS (TIKTOK E REELS)</h2>
      <p className="text-sm text-body">
        {cortes.length ? `${cortes.length} vídeos verticais feitos deste, com a mesma voz (não gastam crédito). ` : ""}Vão sozinhos para a caixa de entrada do app do TikTok na data abaixo; o Reels você publica no painel dos vídeos curtos.
      </p>
      {cortes.length > 0 && (
        <ul className="flex flex-col divide-y divide-line border border-line">
          {[...cortes].sort((a, b) => (posicao(a.bloco) ?? 99) - (posicao(b.bloco) ?? 99)).map((c) => (
            <li key={c.id} className="flex items-center gap-3 p-2">
              {c.cover ? <img src={c.cover} alt="" className="h-16 w-9 shrink-0 object-cover" loading="lazy" /> : <span className="h-16 w-9 shrink-0 bg-line" />}
              <span className="w-10 shrink-0 font-display text-2xl text-acc">#{posicao(c.bloco) ?? "?"}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm text-paper">{l.script?.blocos[c.bloco ?? -1]?.titulo_curto ?? `vídeo ${c.id}`}</span>
                <span className="text-xs text-muted">{estado(c)}</span>
                {c.publish_at && <span className="font-mono text-xs text-paper">TikTok: {quandoBR(c.publish_at)}</span>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {c.video && <a href={c.video} download className="font-mono text-xs text-acc underline">MP4</a>}
                <Link to="/admin/videos" className="inline-flex min-h-11 items-center font-mono text-xs text-acc">Abrir →</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      {faltam && (
        <Form method="post">
          <Button name="intent" value="cortes" disabled={busy} className="min-h-11">{cortes.length ? "Criar os que faltam" : "Criar os vídeos curtos"}</Button>
        </Form>
      )}
    </section>
  );
}
