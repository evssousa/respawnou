// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Início da página do YouTube (docs/video-horizontal-pagina.md, YP4): o que espera por você, criar um vídeo, a agenda
// automática e os já feitos. Não busca notícias nem artigos aqui (é lento; isso fica no passo 1).
import { useEffect, useState } from "react";
import { isRouteErrorResponse, Link, useNavigation, useRevalidator } from "react-router";
import type { Route } from "./+types/videos-youtube";
import { adminMeta, Card, Notice, PageTitle } from "~/components/admin-ui";
import { FaixaSituacao, MedidorTrailer } from "~/components/youtube-painel";
import { cx } from "~/components/ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { hasDatabase } from "~/lib/db.server";
import { MARCA } from "~/marca";
import { horaBR } from "~/social/core/agenda";
import { ehSemanaA, proximoDia, somarDias } from "~/video/longo/calendario";
import { caracteresDoLongo } from "~/video/longo/editor-longo";
import { cortesDoLongo } from "~/video/longo/cortes.server";
import { listarLongos, type Longo } from "~/video/longo/fila-longo.server";
import { estimativaLongo, mmss, nomeDoLongo, quandoCurto, situacaoDoLongo, type Situacao } from "~/video/longo/painel-longo";

export const meta = () => adminMeta("Vídeos do YouTube");

/** O que a tela precisa de cada vídeo (sem mandar o roteiro inteiro para o navegador). */
interface CartaoVideo {
  id: number;
  tipo: "resumo" | "lista";
  nome: string;
  sit: Situacao;
  dados: string;
  comTrailer: number;
  total: number;
  mostrarMedidor: boolean;
  duracao: string;
  youtubeId: string | null;
  publicado: boolean;
  velho: boolean;
}

const QUATORZE_DIAS = 14 * 86_400_000;

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  if (!hasDatabase()) return { semBanco: true as const };
  const url = new URL(request.url);
  const cal = MARCA.video.longo.calendario;
  const agora = horaBR(new Date());
  const longos = await listarLongos(30).catch(() => [] as Longo[]);
  const cartoes: CartaoVideo[] = [];
  for (const l of longos) {
    const sit = situacaoDoLongo(l, agora, cal);
    const blocos = l.script?.blocos ?? [];
    const publicado = l.status === "pronto" && l.youtube_status === "publicado";
    let dados = "";
    if (l.status === "pronto") {
      const cortes = publicado ? [] : await cortesDoLongo(l.id).catch(() => []);
      const prontos = cortes.filter((c) => c.status === "pronto" || c.status === "publicado").length;
      dados = [mmss(l.duration_s), !publicado && cortes.length ? `${prontos} de ${cortes.length} vídeos curtos prontos` : ""].filter(Boolean).join(" · ");
    } else if (l.script) {
      const est = estimativaLongo(l.tipo, blocos.length, l.script.previas.length);
      dados = `${blocos.length} itens · ≈ ${mmss(est.segundos)} · ~${caracteresDoLongo(l.script).toLocaleString("pt-BR")} créditos de voz`;
    }
    cartoes.push({
      id: l.id,
      tipo: l.tipo,
      nome: nomeDoLongo(l),
      sit,
      dados,
      comTrailer: blocos.filter((b) => b.appid || l.itens.some((i) => i.postId === b.postId && i.temVideo)).length,
      total: blocos.length,
      mostrarMedidor: !!l.script && l.status !== "pronto",
      duracao: mmss(l.duration_s),
      youtubeId: l.youtube_id,
      publicado,
      velho: l.status === "pronto" && !!l.rendered_at && Date.now() - new Date(l.rendered_at).getTime() > QUATORZE_DIAS,
    });
  }
  const paraVoce = cartoes
    .filter((c) => !c.publicado && !c.velho)
    .sort((a, b) => a.sit.ordem - b.sit.ordem || (a.sit.prazo?.faltaH ?? 1e9) - (b.sit.prazo?.faltaH ?? 1e9) || b.id - a.id);
  const feitos = cartoes.filter((c) => c.publicado || c.velho);
  // Agenda automática (mesmo cálculo da tela antiga).
  const proximo = (ds: number, hora: number) => (proximoDia(agora.dia, ds) === agora.dia && agora.hora >= hora ? proximoDia(somarDias(agora.dia, 1), ds) : proximoDia(agora.dia, ds));
  let lista = proximo(cal.lista.criarDia, cal.lista.criarHora);
  for (let k = 0; k < 3 && !ehSemanaA(proximoDia(lista, cal.lista.publicarDia), cal); k++) lista = somarDias(lista, 7);
  const agenda = cal.ligado
    ? {
        resumo: quandoCurto(proximo(cal.resumo.criarDia, cal.resumo.criarHora), cal.resumo.criarHora),
        lista: quandoCurto(lista, cal.lista.criarHora),
        horaCortes: cal.cortes.hora,
      }
    : null;
  return { semBanco: false as const, paraVoce, feitos, agenda, msg: url.searchParams.get("ok"), erro: url.searchParams.get("erro") };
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
  descartado: "Vídeo excluído.",
  aprovado: "Aprovado. O servidor começou a montar (ou está esperando a vez).",
  cancelado: "Montagem cancelada. O vídeo voltou para o rascunho; as partes prontas ficam guardadas.",
  publicado: "Marcado como publicado. Ele sai de 'Para você agora'.",
};

const botao = "inline-flex min-h-11 items-center justify-center gap-2 px-4 font-mono text-xs font-bold uppercase";
const botaoPrimario = `${botao} bg-acc text-ink hover:bg-paper`;
const botaoNormal = `${botao} border border-line-soft text-paper hover:border-acc hover:text-acc`;

export default function VideosYoutube({ loaderData: d }: Route.ComponentProps) {
  const revalidador = useRevalidator();
  const nav = useNavigation();
  const [verTodos, setVerTodos] = useState(false);
  const ativo = !d.semBanco && d.paraVoce.some((c) => ["ESCREVENDO O ROTEIRO", "NA FILA"].includes(c.sit.selo) || c.sit.selo.startsWith("MONTANDO"));
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => revalidador.revalidate(), 5000);
    return () => clearInterval(t);
  }, [ativo, revalidador]);
  if (d.semBanco) return <Notice tone="warn">Sem banco de dados neste ambiente.</Notice>;
  const indo = nav.state === "loading" && nav.location?.pathname.endsWith("/novo") ? new URLSearchParams(nav.location.search).get("tipo") ?? "resumo" : null;
  const feitos = verTodos ? d.feitos : d.feitos.slice(0, 10);
  return (
    <>
      <PageTitle aside={<Link to="/admin/videos" className="font-mono text-xs text-muted hover:text-acc">← Vídeos curtos (verticais)</Link>}>Vídeos do YouTube</PageTitle>
      <p className="-mt-3 text-sm text-body">Você escolhe as notícias, confere o roteiro, o servidor monta e você publica. O Resumo da semana também aparece sozinho todo sábado.</p>
      {d.msg && MSG[d.msg] && <Notice>{MSG[d.msg]}</Notice>}
      {d.erro && <Notice tone="warn">{d.erro}</Notice>}

      <section aria-labelledby="para-voce" className="flex flex-col gap-3">
        <h2 id="para-voce" className="font-mono text-xs font-bold uppercase text-acc">&gt; PARA VOCÊ AGORA ({d.paraVoce.length})</h2>
        {d.paraVoce.length === 0 ? (
          <div className="border border-dashed border-line-soft p-6">
            <p className="text-sm text-paper">Nada esperando por você.</p>
            <p className="mt-1 text-sm text-body">{d.agenda ? `O próximo Resumo aparece sozinho ${d.agenda.resumo.replace(/ (\d+h)$/, " às $1")}.` : "Crie um vídeo abaixo."}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {d.paraVoce.map((c, i) => (
              <li key={c.id} className="flex flex-col gap-3 border border-line bg-ink-2 p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="bg-acc px-2 py-0.5 font-mono text-[11px] font-bold text-ink">{c.tipo === "resumo" ? "RESUMO" : "LISTA"}</span>
                  <h3 className="min-w-0 flex-1 font-display text-xl uppercase leading-tight text-paper">{c.nome}</h3>
                </div>
                <FaixaSituacao s={c.sit} compacta />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-2">
                    {c.dados && <p className="font-mono text-[11px] text-muted">{c.dados}</p>}
                    {c.mostrarMedidor && c.total > 0 && <MedidorTrailer comTrailer={c.comTrailer} total={c.total} semAviso />}
                  </div>
                  <Link to={c.sit.acao.href} className={cx(i === 0 ? botaoPrimario : botaoNormal, "w-full sm:w-auto")}>
                    {c.sit.acao.rotulo} →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="criar" className="flex flex-col gap-3">
        <h2 id="criar" className="font-mono text-xs font-bold uppercase text-acc">&gt; CRIAR UM VÍDEO</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2 border border-line bg-ink-2 p-4">
            <h3 className="font-display text-2xl uppercase text-paper">Resumo da semana</h3>
            <p className="text-sm text-body">As notícias mais lidas dos últimos 7 dias, contando até a nº 1.</p>
            <p className="font-mono text-[11px] uppercase text-muted">~5 min · 3 a 7 notícias · domingo</p>
            <Link to="/admin/videos/youtube/novo?tipo=resumo" aria-disabled={indo === "resumo"} className={cx(botaoNormal, "mt-1 w-full", indo === "resumo" && "pointer-events-none opacity-60")}>
              {indo === "resumo" ? "Buscando as notícias…" : "Escolher as notícias →"}
            </Link>
          </div>
          <div className="flex flex-col gap-2 border border-line bg-ink-2 p-4">
            <h3 className="font-display text-2xl uppercase text-paper">Lista de um artigo</h3>
            <p className="text-sm text-body">Um artigo-lista do site vira vídeo, item por item.</p>
            <p className="font-mono text-[11px] uppercase text-muted">~4 min · 3 a 7 itens · quinta (semana sim, semana não)</p>
            <Link to="/admin/videos/youtube/novo?tipo=lista" aria-disabled={indo === "lista"} className={cx(botaoNormal, "mt-1 w-full", indo === "lista" && "pointer-events-none opacity-60")}>
              {indo === "lista" ? "Buscando os artigos…" : "Escolher o artigo →"}
            </Link>
          </div>
        </div>
      </section>

      {d.agenda && (
        <Card title="Agenda automática">
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
              <dt className="w-32 shrink-0 font-mono text-xs uppercase text-paper">{d.agenda.resumo}</dt>
              <dd className="text-body">O rascunho do Resumo aparece aqui. Aprove até domingo 9h.</dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
              <dt className="w-32 shrink-0 font-mono text-xs uppercase text-paper">{d.agenda.lista}</dt>
              <dd className="text-body">O rascunho da Lista aparece aqui (o artigo-lista mais lido).</dd>
            </div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
              <dt className="w-32 shrink-0 font-mono text-xs uppercase text-paper">SEG A QUA {d.agenda.horaCortes}H</dt>
              <dd className="text-body">Os vídeos curtos do último Resumo vão para o TikTok, um por dia.</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted">Para desligar o automático: MARCA.video.longo.calendario.ligado = false.</p>
        </Card>
      )}

      <section aria-labelledby="feitos" className="flex flex-col gap-3">
        <h2 id="feitos" className="font-mono text-xs font-bold uppercase text-acc">&gt; JÁ FEITOS</h2>
        {d.feitos.length === 0 ? (
          <p className="text-sm text-muted">Nenhum vídeo publicado ainda.</p>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-line border border-line">
              {feitos.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
                  <span className="bg-acc px-2 py-0.5 font-mono text-[11px] font-bold text-ink">{c.tipo === "resumo" ? "RESUMO" : "LISTA"}</span>
                  <span className="min-w-0 flex-1 basis-48 text-sm text-paper">{c.nome}</span>
                  {c.publicado && <span className="font-mono text-[11px] text-acc">PUBLICADO ✓</span>}
                  {c.duracao && <span className="font-mono text-[11px] text-muted">{c.duracao}</span>}
                  {c.youtubeId && (
                    <a href={`https://youtu.be/${c.youtubeId}`} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-body hover:text-acc">
                      Ver no YouTube ↗
                    </a>
                  )}
                  <Link to={`/admin/videos/youtube/${c.id}`} className="inline-flex min-h-11 items-center font-mono text-xs text-acc">Abrir →</Link>
                </li>
              ))}
            </ul>
            {d.feitos.length > 10 && !verTodos && (
              <button type="button" onClick={() => setVerTodos(true)} className="self-start font-mono text-xs text-muted hover:text-acc">
                Ver todos ({d.feitos.length})
              </button>
            )}
          </>
        )}
      </section>
    </>
  );
}
