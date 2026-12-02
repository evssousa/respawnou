// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Painel do vídeo horizontal longo (/admin/videos/longos e /admin/videos/longos/:id), docs/video-horizontal.md VH8:
// lista das edições, editor do roteiro (blocos, cenas, prévias, YouTube, miniaturas), montagem com andamento e o pronto
// (player, miniaturas, títulos e descrição para copiar). Nada daqui roda no navegador com *.server.ts: tipos puros.
import { useEffect, useState } from "react";
import { Form, isRouteErrorResponse, Link, redirect, useNavigation, useRevalidator } from "react-router";
import type { Route } from "./+types/videos-longos";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle, Pill } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { hasDatabase } from "~/lib/db.server";
import { lerConfig } from "~/video/config.server";
import { resumoMes } from "~/video/fila.server";
import { aplicarFormulario, caracteresDoLongo, CARTOES_LONGO, moverBloco } from "~/video/longo/editor-longo";
import { aprovarLongo, cancelarLongo, creditosLongosMes, criarCortesDoLongo, criarLista, criarLongo, descartarLongo, gerarRoteiroDoLongo, listarLongos, obterLongo, opcoesArteDoLongo, refazerMiniaturas, salvarLongo, type Longo } from "~/video/longo/fila-longo.server";
import { cortesDoLongo, type CorteResumo } from "~/video/longo/cortes.server";
import { contarPalavras, indiceDoAlvo, LIMITES_LONGO, limitesDoBloco, validarRoteiroLongo, type BlocoLongo, type RoteiroLongo } from "~/video/longo/roteiro-longo";
import { artigosParaLista, listaMaisLida } from "~/video/longo/site.server";
import type { ArtigoParaLista } from "~/video/longo/selecao";
import { ehSemanaA, proximoDia, somarDias } from "~/video/longo/calendario";
import { horaBR } from "~/social/core/agenda";
import { MARCA } from "~/marca";

export const meta = () => adminMeta("Vídeos longos");

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAdmin(request);
  if (!hasDatabase()) return { semBanco: true as const };
  const url = new URL(request.url);
  const [cfg, mes, longosMes] = await Promise.all([lerConfig(), resumoMes(), creditosLongosMes()]);
  const credito = { limite: cfg.creditsMonth, usados: mes.creditos + longosMes };
  const base = { semBanco: false as const, credito, msg: url.searchParams.get("ok"), erro: url.searchParams.get("erro") };
  if (params.id) {
    const l = await obterLongo(Number(params.id)).catch(() => null);
    if (!l) throw new Response("Vídeo longo não encontrado.", { status: 404 });
    // Candidatas à arte da miniatura (rascunho e pronto); montando, a tela recarrega a cada 5 s e não precisa delas.
    const artes = l.status === "aguardando" || l.status === "falhou" || l.status === "pronto" ? await opcoesArteDoLongo(l).catch(() => [] as string[]) : [];
    const cortes = l.status === "pronto" ? await cortesDoLongo(l.id) : [];
    return { ...base, modo: "editor" as const, l, artes, cortes, avisos: l.script ? validarRoteiroLongo(l.script) : [] };
  }
  const longos = await listarLongos(30).catch(() => [] as Longo[]);
  // Só artigos que dão vídeo com trailers (3+ itens com o jogo na Steam), do mais lido ao menos lido.
  const artigos = await artigosParaLista({ orcamentoMs: 12_000 }).catch(() => [] as ArtigoParaLista[]);
  // Sugestão: o mais lido das 2 últimas semanas entre eles (já marcado).
  const sugestao = await listaMaisLida().catch(() => null);
  // Calendário (VH12): próximos rascunhos automáticos.
  const cal = MARCA.video.longo.calendario;
  const agora = horaBR(new Date());
  const proximo = (ds: number, hora: number) => (proximoDia(agora.dia, ds) === agora.dia && agora.hora >= hora ? proximoDia(somarDias(agora.dia, 1), ds) : proximoDia(agora.dia, ds));
  let lista = proximo(cal.lista.criarDia, cal.lista.criarHora);
  for (let k = 0; k < 3 && !ehSemanaA(proximoDia(lista, cal.lista.publicarDia), cal); k++) lista = somarDias(lista, 7);
  const calendario = cal.ligado ? { resumo: proximo(cal.resumo.criarDia, cal.resumo.criarHora), lista, horaResumo: cal.resumo.criarHora, horaLista: cal.lista.criarHora } : null;
  return { ...base, modo: "lista" as const, longos, calendario, artigos, sugestao };
}

export async function action({ request, params }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const intent = String(f.get("intent") ?? "");
  const id = Number(params.id ?? f.get("id"));
  const voltar = (q: string, alvo = id ? `/admin/videos/longos/${id}` : "/admin/videos/longos") => redirect(`${alvo}?${q}`);
  const erro = (m: string) => voltar(`erro=${encodeURIComponent(m)}`);
  if (intent === "novo_resumo") {
    const r = await criarLongo({ origem: "manual", n: Number(f.get("n")) || 7 });
    return "erro" in r ? erro(r.erro) : redirect(`/admin/videos/longos/${r.id}?ok=criado`);
  }
  if (intent === "nova_lista") {
    const r = await criarLista(Number(f.get("post")));
    return "erro" in r ? erro(r.erro) : redirect(`/admin/videos/longos/${r.id}?ok=criado`);
  }
  const l = await obterLongo(id);
  if (!l) return redirect("/admin/videos/longos?erro=" + encodeURIComponent("Vídeo longo não encontrado."));
  if (intent === "roteiro") {
    void gerarRoteiroDoLongo(id);
    return voltar("ok=roteiro");
  }
  if (intent === "cancelar") return (await cancelarLongo(id)) ? voltar("ok=cancelado") : erro("Esse vídeo não está na fila nem montando.");
  if (intent === "descartar") return (await descartarLongo(id)) ? redirect("/admin/videos/longos?ok=descartado") : erro("Não dá para excluir um vídeo que está sendo montado.");
  if (intent === "cortes") {
    const s = await criarCortesDoLongo(id);
    return s === "ok" ? voltar("ok=cortes") : erro(s);
  }
  if (intent === "miniaturas") {
    const s = await refazerMiniaturas(id, (k) => (f.has(k) ? String(f.get(k)) : null));
    return s === "ok" ? voltar("ok=miniaturas") : erro(s);
  }
  if (intent === "salvar" || intent === "aprovar" || intent.startsWith("mover_")) {
    if (!l.script) return erro("Ainda não há roteiro.");
    let r: RoteiroLongo = aplicarFormulario(l.script, (k) => (f.has(k) ? String(f.get(k)) : null));
    const m = /^mover_(\d+)_(cima|baixo)$/.exec(intent);
    if (m) r = moverBloco(r, Number(m[1]), m[2] === "cima" ? -1 : 1);
    const s = await salvarLongo(id, r);
    if (s !== "ok") return erro(s);
    if (intent === "aprovar") {
      const a = await aprovarLongo(id);
      return a === "ok" ? voltar("ok=aprovado") : erro(a);
    }
    return voltar(m ? "ok=movido" : "ok=salvo");
  }
  return erro("Ação desconhecida.");
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const msg = isRouteErrorResponse(error) ? String(error.data ?? error.statusText) : error instanceof Error ? error.message : "Erro desconhecido";
  return (
    <>
      <PageTitle>Vídeos longos</PageTitle>
      <Notice tone="warn">{msg}</Notice>
      <p className="mt-3 text-xs text-muted">Copie esta mensagem e mande no chat para eu corrigir.</p>
    </>
  );
}

const MSG: Record<string, string> = {
  criado: "Criado: o Gemini está escrevendo o roteiro (até 3 min). A tela atualiza sozinha.",
  roteiro: "Pedindo outro roteiro ao Gemini (até 3 min). A tela atualiza sozinha.",
  salvo: "Roteiro salvo.",
  movido: "Ordem dos blocos trocada (e o roteiro salvo).",
  aprovado: "Aprovado: o servidor monta o vídeo em segundo plano. A barra mostra o andamento; pode fechar a página.",
  cancelado: "Cancelado: a montagem para no fim da parte em andamento. As partes prontas ficam guardadas para a próxima vez.",
  descartado: "Vídeo excluído.",
  cortes: "Cortes criados e aprovados: saem um por vez na fila dos vídeos verticais e entram no TikTok sozinhos.",
  miniaturas: "Miniaturas refeitas (o vídeo não mudou, 0 crédito).",
};
const ROTULO: Record<string, string> = { aguardando: "rascunho", aprovado: "na fila", gerando: "montando", pronto: "pronto", falhou: "falhou", descartado: "excluído" };
const PILL: Record<string, string> = { aguardando: "draft", aprovado: "new", gerando: "running", pronto: "ok", falhou: "failed" };
const ROTULO_CARTAO: Record<string, string> = { preco: "Preço", lancamento: "Lançamento", nota: "Nota", requisitos: "Requisitos", gratis: "Grátis", plataformas: "Plataformas", status: "Confirmado/rumor", citacao: "Citação" };
const dataBR = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
const duracao = (s: number | null) => (s == null ? "" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
const nomeEdicao = (l: Pick<Longo, "tipo" | "edicao" | "periodo_ini" | "periodo_fim">) => (l.tipo === "resumo" ? `Resumo #${l.edicao} · ${dataBR(l.periodo_ini)} a ${dataBR(l.periodo_fim)}` : `Lista #${l.edicao} · ${dataBR(l.periodo_ini)}`);
const andamento = (p: string | null) => /^g:(\d+):(.*)$/.exec(p ?? "");

export default function VideosLongos({ loaderData: d }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  const revalidador = useRevalidator();
  const ativo = !d.semBanco && (d.modo === "editor" ? d.l.status === "aprovado" || d.l.status === "gerando" || d.l.progress === "roteiro" || d.cortes.some((c) => c.status === "aprovado" || c.status === "gerando") : d.longos.some((l) => l.status === "aprovado" || l.status === "gerando" || l.progress === "roteiro"));
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => revalidador.revalidate(), 5000);
    return () => clearInterval(t);
  }, [ativo, revalidador]);
  if (d.semBanco) return <Notice tone="warn">Sem banco de dados neste ambiente.</Notice>;
  return (
    <>
      <PageTitle aside={<Link to="/admin/videos" className="font-mono text-xs text-muted hover:text-acc">← Vídeos verticais</Link>}>Vídeos longos (YouTube)</PageTitle>
      <Notice>
        Tela nova em teste: <Link to="/admin/videos/youtube" className="text-acc underline">abrir em Vídeos do YouTube</Link>.
      </Notice>
      {d.msg && MSG[d.msg] && <Notice>{MSG[d.msg]}</Notice>}
      {d.erro && <Notice tone="warn">{d.erro}</Notice>}
      {d.modo === "lista" ? <Lista longos={d.longos} artigos={d.artigos} sugestao={d.sugestao} calendario={d.calendario} busy={busy} /> : <Editor l={d.l} artes={d.artes} cortes={d.cortes} avisos={d.avisos} credito={d.credito} busy={busy} />}
    </>
  );
}

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const diaCurto = (dia: string) => `${SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${dataBR(dia)}`;

function Lista({
  longos,
  artigos,
  sugestao,
  calendario,
  busy,
}: {
  longos: Longo[];
  artigos: ArtigoParaLista[];
  sugestao: { postId: number; titulo: string; views: number; itens: number; trailers: number } | null;
  calendario: { resumo: string; lista: string; horaResumo: number; horaLista: number } | null;
  busy: boolean;
}) {
  return (
    <div className="mt-4 flex flex-col gap-4">
      {calendario && (
        <p className="border border-line bg-ink-2 px-3 py-2 font-mono text-xs text-muted">
          Automático: próximo Resumo em rascunho <span className="text-paper">{diaCurto(calendario.resumo)} {calendario.horaResumo}h</span> (aprove até domingo 9h, senão não sai) · próxima Lista{" "}
          <span className="text-paper">{diaCurto(calendario.lista)} {calendario.horaLista}h</span> (artigo-lista mais lido). Os cortes saem seg–qua (+ sex na semana sem Lista) e qui–sáb os da Lista.
        </p>
      )}
      <Card title="Novo vídeo">
        <div className="flex flex-col gap-3">
          <Form method="post" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="intent" value="novo_resumo" />
            <select name="n" defaultValue="7" aria-label="Quantas notícias" className="min-h-10 border border-line-soft bg-ink px-2 text-xs text-paper">
              {[3, 5, 7].map((n) => <option key={n} value={n}>{n} notícias</option>)}
            </select>
            <Button tone="primary" disabled={busy}>+ Novo resumo</Button>
            <span className="text-xs text-muted">as mais lidas dos últimos 7 dias</span>
          </Form>
          <Form method="post" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="intent" value="nova_lista" />
            <select name="post" aria-label="Artigo com lista" defaultValue={sugestao?.postId} className="min-h-10 w-full max-w-md border border-line-soft bg-ink px-2 text-xs text-paper">
              {artigos.map((a) => <option key={a.id} value={a.id}>{`${a.id === sugestao?.postId ? "★ " : ""}${a.title} · ${a.trailers} de ${a.itens} com trailer`}</option>)}
            </select>
            <Button disabled={busy || !artigos.length}>+ Nova lista</Button>
            <span className="text-xs text-muted">
              {!artigos.length
                ? "nenhum artigo-lista com pelo menos 3 jogos da Steam (trailer) nos últimos 120 dias"
                : sugestao
                  ? `★ sugestão: o mais lido das 2 semanas (${sugestao.views.toLocaleString("pt-BR")} visitas, ${sugestao.trailers} de ${sugestao.itens} itens com trailer). Só aparecem artigos com 3+ trailers.`
                  : "só aparecem artigos com 3 ou mais itens com trailer da Steam"}
            </span>
          </Form>
        </div>
      </Card>
      {!longos.length && <p className="text-sm text-muted">Nenhum vídeo longo ainda. O robô cria o rascunho do Resumo no sábado e o da Lista na quarta (nas semanas com Lista); ou clique em + Novo resumo / + Nova lista.</p>}
      <div className="flex flex-col divide-y divide-line border border-line">
        {longos.map((l) => {
          const g = andamento(l.progress);
          return (
            <Link key={l.id} to={`/admin/videos/longos/${l.id}`} className="flex flex-wrap items-center gap-3 p-3 hover:bg-paper/5">
              <span className="bg-acc px-2 py-0.5 font-mono text-[11px] font-bold text-ink">{l.tipo === "resumo" ? "RESUMO" : "LISTA"}</span>
              <span className="text-sm text-paper">{nomeEdicao(l)}</span>
              {l.origin === "auto" && <span className="font-mono text-[10px] text-muted">AUTOMÁTICO</span>}
              {l.error && l.status === "aguardando" && <span className="font-mono text-[10px] text-warn">PRAZO</span>}
              <Pill status={PILL[l.status] ?? l.status} />
              <span className="font-mono text-xs text-muted">
                {ROTULO[l.status] ?? l.status}
                {l.progress === "roteiro" ? " · escrevendo o roteiro" : g ? ` · ${g[1]}%` : ""}
                {l.duration_s != null ? ` · ${duracao(l.duration_s)}` : ""}
                {l.chars ? ` · ${l.chars.toLocaleString("pt-BR")} créditos` : ""}
              </span>
              <span className="ml-auto font-mono text-xs text-acc">Abrir →</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Editor({ l, artes, cortes, avisos, credito, busy }: { l: Longo; artes: string[]; cortes: CorteResumo[]; avisos: string[]; credito: { limite: number; usados: number }; busy: boolean }) {
  const r = l.script;
  const editavel = (l.status === "aguardando" || l.status === "falhou") && !!r && l.progress !== "roteiro";
  const custo = r ? caracteresDoLongo(r) : 0;
  const sobra = credito.limite - credito.usados;
  const g = andamento(l.progress);
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="flex min-w-0 flex-col gap-4">
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-acc px-2 py-0.5 font-mono text-[11px] font-bold text-ink">{l.tipo === "resumo" ? "RESUMO" : "LISTA"}</span>
            <h2 className="font-display text-2xl uppercase text-paper">{nomeEdicao(l)}</h2>
            <Pill status={PILL[l.status] ?? l.status} />
          </div>
          {r && l.status !== "pronto" && (
            <p className={`mt-2 font-mono text-xs ${custo > sobra ? "text-warn" : "text-muted"}`}>
              Gasto estimado: {custo.toLocaleString("pt-BR")} créditos (sobram {Math.max(0, sobra).toLocaleString("pt-BR")} no mês; falas já geradas não gastam de novo)
            </p>
          )}
          {r?.lista && (
            <p className="mt-2 font-mono text-xs text-muted">
              Artigo: <span className="text-paper">{r.lista.titulo}</span> ·{" "}
              {r.lista.ranking ? (r.lista.ordem === "decrescente" ? "ranking em contagem regressiva (o #1 por último)" : "ranking 1, 2, 3… (o #1 abre)") : "lista sem ranking (a prévia promete o item mais forte)"}
            </p>
          )}
          {l.progress === "roteiro" && <p className="mt-3 animate-pulse font-mono text-xs font-bold text-acc">GERANDO O ROTEIRO… ATÉ 3 MIN</p>}
          {l.error && (l.status === "falhou" || l.status === "aguardando") && (
            <div className="mt-3">
              <Notice tone="warn">{l.error}</Notice>
            </div>
          )}
        </Card>

        {(l.status === "aprovado" || l.status === "gerando") && <Montagem l={l} g={g} busy={busy} />}
        {l.status === "pronto" && <Pronto l={l} />}
        {l.status === "pronto" && <Cortes l={l} cortes={cortes} busy={busy} />}
        {l.status === "pronto" && r && (
          <Form method="post">
            <Card title="Refazer as miniaturas">
              <div className="flex flex-col gap-3">
                <p className="text-xs text-muted">Troque a arte ou as palavras e refaça só as 2 imagens: o vídeo não muda e não gasta crédito.</p>
                <CamposMiniatura r={r} artes={artes} />
                <div><Button name="intent" value="miniaturas" disabled={busy}>Refazer miniaturas</Button></div>
              </div>
            </Card>
          </Form>
        )}

        {r && editavel && (
          <Form method="post" className="flex flex-col gap-4">
            {avisos.length > 0 && <Notice tone="warn">Antes de aprovar, corrija: {avisos.join("; ")}.</Notice>}
            {(() => {
              const sem = r.blocos.filter((b) => !b.appid).length;
              if (!sem) return null;
              return (
                <Notice tone="warn">
                  {sem} de {r.blocos.length} blocos sem trailer da Steam (só imagens da matéria){sem * 2 > r.blocos.length ? ": o vídeo vai ficar bem diferente do padrão com trailer em todos os blocos" : ""}. Confira se o jogo
                  da matéria está ligado e com o appid da Steam (ou escolha outra matéria) antes de aprovar; não impede a aprovação.
                </Notice>
              );
            })()}
            <Card title="Abertura">
              <Field label="Gancho (até 26 palavras)" hint={<Contador texto={r.gancho.fala} max={LIMITES_LONGO.palavrasGancho} />}>
                <textarea name="gancho" defaultValue={r.gancho.fala} rows={2} className={inputCls} />
              </Field>
            </Card>
            {r.blocos.map((b, i) => (
              <BlocoCartao key={`${b.postId ?? ""}-${b.materia ?? b.titulo_curto}`} b={b} i={i} total={r.blocos.length} tipo={r.tipo} busy={busy} />
            ))}
            <Card title="Prévias e fechamento">
              <div className="flex flex-col gap-3">
                {r.lista && !r.lista.ranking && (
                  <Field label="Item mais forte (a prévia mostra AINDA VEM e o nome dele)">
                    <select name="lista_forte" defaultValue={r.blocos[indiceDoAlvo(r)]?.materia ?? ""} className={inputCls}>
                      {r.blocos.map((b, k) => (
                        <option key={k} value={b.materia ?? k}>{`${b.posicao}. ${b.titulo_curto}`}</option>
                      ))}
                    </select>
                  </Field>
                )}
                {r.previas.length === 0 && <p className="text-xs text-muted">Sem prévias neste vídeo.</p>}
                {r.previas.map((p, k) => (
                  <Field key={k} label={`Prévia depois do bloco ${p.depoisDoBloco + 1} (até 16 palavras)`}>
                    <input name={`previa_${k}`} defaultValue={p.fala} className={inputCls} />
                  </Field>
                ))}
                <Field label="Pergunta do fim">
                  <input name="pergunta" defaultValue={r.pergunta} maxLength={90} className={inputCls} />
                </Field>
                <Field label="Fechamento falado">
                  <input name="fechamento" defaultValue={r.fechamento} maxLength={90} className={inputCls} />
                </Field>
              </div>
            </Card>
            <Card title="YouTube e miniaturas">
              <div className="flex flex-col gap-3">
                {[0, 1].map((k) => (
                  <Field key={k} label={`Título ${k + 1} (até 60)`}>
                    <input name={`yt_titulo_${k}`} defaultValue={r.youtube.titulos[k] ?? ""} maxLength={100} className={inputCls} />
                  </Field>
                ))}
                <Field label="Resumo para a descrição">
                  <textarea name="yt_resumo" defaultValue={r.youtube.resumo} rows={2} className={inputCls} />
                </Field>
                <CamposMiniatura r={r} artes={artes} />
              </div>
            </Card>
            <div className="sticky bottom-0 z-10 flex flex-wrap gap-2 border-t border-line bg-ink/95 py-3">
              <Button name="intent" value="salvar" disabled={busy}>Salvar</Button>
              <Button tone="primary" name="intent" value="aprovar" disabled={busy}>
                {l.status === "falhou" && l.partes?.feitas.length ? "Salvar e tentar de novo (retoma)" : "Aprovar e montar o vídeo"}
              </Button>
            </div>
          </Form>
        )}

        {(l.status === "aguardando" || l.status === "falhou" || l.status === "pronto") && (
          <Form method="post" className="flex flex-wrap gap-2">
            {l.status !== "pronto" && l.progress !== "roteiro" && (
              <Button name="intent" value="roteiro" disabled={busy}>Outro roteiro (Gemini)</Button>
            )}
            <Button tone="danger" name="intent" value="descartar" disabled={busy} onClick={(e) => { if (!confirm("Excluir este vídeo longo?")) e.preventDefault(); }}>Excluir</Button>
          </Form>
        )}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
        <Card title="Matérias">
          <ol className="flex flex-col gap-1 text-xs">
            {l.itens.map((it, k) => (
              <li key={`${it.postId}-${k}`} className="flex flex-wrap gap-1">
                <span className="font-mono font-bold text-acc">{l.tipo === "resumo" ? `#${k + 1}` : `${k + 1}.`}</span>
                <span className="text-paper">{it.jogo ?? it.titulo}</span>
                <span className="text-muted">{it.appid ? "· trailer Steam" : "· sem trailer"}{l.tipo === "resumo" ? ` · ${it.views} visitas` : ""}</span>
              </li>
            ))}
          </ol>
        </Card>
        {l.covers.length > 0 && (
          <Card title="Miniaturas">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {l.covers.map((c, i) => (
                <a key={c} href={c} download className="flex flex-col gap-1 text-xs text-acc">
                  <img src={c} alt={`Miniatura ${i === 0 ? "A" : "B"}`} className="aspect-video w-full object-cover" loading="lazy" />
                  Baixar miniatura {i === 0 ? "A" : "B"}
                </a>
              ))}
            </div>
          </Card>
        )}
      </aside>
    </div>
  );
}

/** Arte de fundo (entre as candidatas do nº 1) e palavras das miniaturas A e B. */
function CamposMiniatura({ r, artes }: { r: RoteiroLongo; artes: string[] }) {
  const [arte, setArte] = useState(Math.min(r.miniatura.arte ?? 0, Math.max(0, artes.length - 1)));
  const [a, setA] = useState(r.miniatura.a.join(" "));
  const [dA, setDA] = useState(r.miniatura.destaqueA);
  const palavrasA = a.trim().split(/[\s,]+/).filter(Boolean).slice(0, 3).map((x) => x.toUpperCase());
  return (
    <div className="flex flex-col gap-3">
      {artes.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-mono text-[11px] uppercase tracking-wider text-muted">Arte de fundo (do nº 1)</legend>
          <input type="hidden" name="mini_arte" value={arte} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {artes.map((src, k) => (
              <button
                key={src}
                type="button"
                onClick={() => setArte(k)}
                aria-pressed={arte === k}
                aria-label={k === 0 ? "Arte grande" : `Imagem ${k}`}
                className={`relative aspect-video overflow-hidden border-2 ${arte === k ? "border-acc" : "border-transparent opacity-70 hover:opacity-100"}`}
              >
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                {arte === k && <span className="absolute left-1 top-1 bg-acc px-1.5 font-mono text-[10px] font-bold text-ink">ESCOLHIDA</span>}
              </button>
            ))}
          </div>
          {/* Prévia aproximada da miniatura A (a final sai do servidor, com recorte pela parte mais chamativa). */}
          <div className="relative aspect-video w-full max-w-sm overflow-hidden border border-line bg-ink">
            <img src={artes[arte]} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-[rgba(6,8,7,0.92)] via-[rgba(6,8,7,0.5)] to-transparent" />
            <div className="absolute inset-y-0 left-3 flex flex-col justify-center font-display text-3xl uppercase leading-[0.92]">
              {palavrasA.map((w, k) => <span key={k} className={k === dA ? "text-acc" : "text-paper"}>{w}</span>)}
            </div>
            <span className="absolute inset-x-0 bottom-0 h-1 bg-acc" />
          </div>
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-[1fr_120px_1fr]">
        <Field label="Miniatura A (até 3 palavras)">
          <input name="mini_a" value={a} onChange={(e) => setA(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Destaque (nº)">
          <input name="mini_destaque" type="number" min={0} max={2} value={dA} onChange={(e) => setDA(Number(e.target.value))} className={inputCls} />
        </Field>
        <Field label="Miniatura B (2 palavras)">
          <input name="mini_b" defaultValue={r.miniatura.b.join(" ")} className={inputCls} />
        </Field>
      </div>
    </div>
  );
}

function Contador({ texto, min, max }: { texto: string; min?: number; max: number }) {
  const n = contarPalavras(texto);
  const ok = n <= max && (min == null || n >= min);
  return <span className={ok ? "text-acc" : "text-warn"}>{n} palavras{min != null ? ` (${min}–${max})` : ""}</span>;
}

function BlocoCartao({ b, i, total, tipo, busy }: { b: BlocoLongo; i: number; total: number; tipo: RoteiroLongo["tipo"]; busy: boolean }) {
  // Contador de palavras ao vivo (gancho + cenas do bloco).
  const [textos, setTextos] = useState<string[]>([b.gancho, ...b.cenas.map((c) => c.fala)]);
  const muda = (k: number) => (e: React.ChangeEvent<HTMLTextAreaElement>) => setTextos((t) => t.map((x, j) => (j === k ? e.target.value : x)));
  const palavras = textos.reduce((a, t) => a + contarPalavras(t), 0);
  const [minP, maxP] = limitesDoBloco(tipo).alvo;
  const p = `b${i}_`;
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-[72px_1fr]">
        <div className="flex items-start gap-2 sm:flex-col">
          <span className="font-display text-5xl leading-none text-acc">#{b.posicao}</span>
          <div className="flex gap-1 sm:flex-col">
            <Button name="intent" value={`mover_${i}_cima`} disabled={busy || i === 0} className="min-h-8 px-2" aria-label="Subir o bloco">↑</Button>
            <Button name="intent" value={`mover_${i}_baixo`} disabled={busy || i === total - 1} className="min-h-8 px-2" aria-label="Descer o bloco">↓</Button>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
            {b.jogo && <span className="text-paper">{b.jogo}</span>}
            {!b.appid && <span className="bg-warn/15 px-2 py-0.5 font-bold text-warn">SEM TRAILER: SÓ IMAGENS</span>}
            {b.url && <a href={b.url} target="_blank" rel="noreferrer" className="text-acc underline">matéria</a>}
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_150px_150px]">
            <Field label={`Título curto (até ${LIMITES_LONGO.tituloCurto})`}>
              <input name={`${p}titulo`} defaultValue={b.titulo_curto} maxLength={LIMITES_LONGO.tituloCurto} className={inputCls} />
            </Field>
            <Field label="Status">
              <select name={`${p}status`} defaultValue={b.status ?? ""} className={inputCls}>
                <option value="">—</option>
                <option value="confirmado">Confirmado</option>
                <option value="rumor">Rumor</option>
              </select>
            </Field>
            <Field label="Clima (trilha)">
              <select name={`${p}clima`} defaultValue={b.clima ?? "energia"} className={inputCls}>
                <option value="energia">Energia</option>
                <option value="tensao">Tensão</option>
                <option value="aventura">Aventura</option>
              </select>
            </Field>
          </div>
          <Field label="Gancho do bloco" hint={<span>Bloco inteiro: <span className={palavras >= minP && palavras <= maxP ? "text-acc" : "text-warn"}>{palavras} palavras</span> (alvo {minP}–{maxP})</span>}>
            <textarea name={`${p}gancho`} defaultValue={b.gancho} rows={2} onChange={muda(0)} className={inputCls} />
          </Field>
          {b.cenas.map((c, k) => (
            <div key={k} className="flex flex-col gap-2 border-l-2 border-line pl-3">
              <Field label={`Cena ${k + 1}`}>
                <textarea name={`${p}c${k}_fala`} defaultValue={c.fala} rows={3} onChange={muda(k + 1)} className={inputCls} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <select name={`${p}c${k}_visual`} defaultValue={c.visual ?? ""} aria-label={`Visual da cena ${k + 1}`} className="min-h-9 border border-line-soft bg-ink px-2 text-xs text-paper">
                  <option value="">Visual automático</option>
                  <option value="trailer">Trailer</option>
                  <option value="imagem">Imagem</option>
                  <option value="dividido">Dividido (trailer + cartão)</option>
                </select>
                <select name={`${p}c${k}_cartao`} defaultValue={c.cartao ?? ""} aria-label={`Cartão da cena ${k + 1}`} className="min-h-9 border border-line-soft bg-ink px-2 text-xs text-paper">
                  <option value="">Sem cartão</option>
                  {CARTOES_LONGO.map((t) => <option key={t} value={t}>{ROTULO_CARTAO[t]}</option>)}
                </select>
              </div>
            </div>
          ))}
          <Field label="Palavras que pulam na tela (1 ou 2, separadas por vírgula)" hint="Precisam aparecer na fala do bloco.">
            <input name={`${p}destaques`} defaultValue={(b.destaques ?? []).join(", ")} className={inputCls} />
          </Field>
        </div>
      </div>
    </Card>
  );
}

function Montagem({ l, g, busy }: { l: Longo; g: RegExpExecArray | null; busy: boolean }) {
  const pct = g ? Number(g[1]) : 0;
  return (
    <Card title={l.status === "aprovado" ? "Na fila para montar" : "Montando"}>
      <div className="flex flex-col gap-2">
        <div className="h-3 w-full bg-ink" role="progressbar" aria-label="Andamento da montagem" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="h-3 bg-acc transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="font-mono text-xs text-muted">{g ? `${g[1]}% · ${g[2]}` : l.status === "aprovado" ? "Esperando a vez (um vídeo por vez no servidor)." : "Começando…"}</p>
        {l.partes && (
          <p className="flex flex-wrap gap-1 font-mono text-[11px]">
            {Array.from({ length: l.partes.total }, (_, k) => (
              <span key={k} className={l.partes!.feitas.includes(k) ? "bg-acc/15 px-1.5 text-acc" : "bg-line px-1.5 text-muted"}>{l.partes!.feitas.includes(k) ? "✓" : "·"} {k + 1}</span>
            ))}
          </p>
        )}
        <Form method="post">
          <Button name="intent" value="cancelar" disabled={busy}>Cancelar</Button>
        </Form>
      </div>
    </Card>
  );
}

/** "2026-12-07 15:00:00" (UTC) → "seg 07/12 12h" (Brasília). */
const quandoBR = (utc: string) => {
  const d = new Date(new Date(`${utc.replace(" ", "T")}Z`).getTime() - 3 * 3600_000);
  const dia = d.toISOString().slice(0, 10);
  return `${diaCurto(dia)} ${d.getUTCHours()}h`;
};

const ROTULO_CORTE: Record<string, string> = { aguardando: "rascunho", aprovado: "na fila", gerando: "montando", pronto: "pronto", falhou: "falhou" };

/** Cortes verticais do longo (VH10): status de cada um e link para o painel dos verticais. */
function Cortes({ l, cortes, busy }: { l: Longo; cortes: CorteResumo[]; busy: boolean }) {
  const posicao = (b: number | null) => (b != null ? l.script?.blocos[b]?.posicao : undefined);
  return (
    <Card title={`Cortes verticais · ${cortes.length}`}>
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted">Um vertical por bloco, com a voz do longo (sem gastar crédito, só o fechamento na 1ª vez). Saem um por vez e entram na fila do TikTok sozinhos; o Reels você publica no painel dos verticais.</p>
        {cortes.length > 0 && (
          <ul className="flex flex-col divide-y divide-line border border-line">
            {[...cortes].sort((a, b) => (posicao(a.bloco) ?? 99) - (posicao(b.bloco) ?? 99)).map((c) => {
              const g = andamento(c.progress);
              return (
                <li key={c.id} className="flex items-center gap-3 p-2">
                  {c.cover ? <img src={c.cover} alt="" className="h-16 w-9 shrink-0 object-cover" loading="lazy" /> : <span className="h-16 w-9 shrink-0 bg-line" />}
                  <span className="w-10 shrink-0 font-display text-2xl text-acc">#{posicao(c.bloco) ?? "?"}</span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                    <span className="min-w-0 text-sm text-paper sm:flex-1">{l.script?.blocos[c.bloco ?? -1]?.titulo_curto ?? `vídeo ${c.id}`}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill status={PILL[c.status] ?? c.status} />
                      <span className="font-mono text-xs text-muted">{ROTULO_CORTE[c.status] ?? c.status}{g ? ` · ${g[1]}%` : ""}</span>
                      {c.publish_at && <span className="font-mono text-xs text-muted">· TikTok a partir de {quandoBR(c.publish_at)}</span>}
                      {c.video && <a href={c.video} download className="font-mono text-xs text-acc underline">MP4</a>}
                      <Link to="/admin/videos" className="font-mono text-xs text-acc">Painel →</Link>
                    </div>
                    {c.status === "falhou" && c.error && <p className="text-xs text-warn">{c.error}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {cortes.length < Math.min(3, l.script?.blocos.length ?? 0) && (
          <Form method="post">
            <Button name="intent" value="cortes" disabled={busy}>{cortes.length ? "Criar os cortes que faltam" : "Criar os cortes"}</Button>
          </Form>
        )}
      </div>
    </Card>
  );
}

function Copiar({ texto, rotulo }: { texto: string; rotulo: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(texto).then(() => {
          setOk(true);
          setTimeout(() => setOk(false), 2000);
        });
      }}
    >
      {ok ? "COPIADO" : rotulo}
    </Button>
  );
}

function Pronto({ l }: { l: Longo }) {
  return (
    <Card title={`Pronto · ${duracao(l.duration_s)}${l.chars ? ` · ${l.chars.toLocaleString("pt-BR")} créditos` : ""}`}>
      <div className="flex flex-col gap-3">
        {l.video && (
          <video controls playsInline preload="metadata" poster={l.covers[0]} className="aspect-video w-full bg-ink">
            <source src={l.video} type="video/mp4" />
          </video>
        )}
        <div className="flex flex-wrap gap-2">
          {l.video && <a href={l.video} download className="inline-flex min-h-10 items-center bg-acc px-4 font-mono text-xs font-bold uppercase text-ink hover:bg-paper">Baixar MP4</a>}
        </div>
        {l.captions && (
          <>
            {l.captions.titulos.map((t, k) => (
              <div key={k} className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 text-sm text-paper">{t}</span>
                <Copiar texto={t} rotulo={`Copiar título ${k + 1}`} />
              </div>
            ))}
            {l.captions.capitulos && l.captions.capitulos.length === 0 && (
              <Notice tone="warn">Sem capítulos: o YouTube pede pelo menos 3, cada um com 10 s ou mais. A descrição sai sem eles.</Notice>
            )}
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap border border-line bg-ink p-3 font-mono text-xs text-body">{l.captions.descricao}</pre>
            <div><Copiar texto={l.captions.descricao} rotulo="Copiar descrição" /></div>
            {!!l.captions.tags?.length && (
              <div className="flex flex-col gap-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Tags (campo Tags do YouTube Studio)</p>
                <p className="text-xs text-body">{l.captions.tags.join(", ")}</p>
                <div><Copiar texto={l.captions.tags.join(", ")} rotulo="Copiar tags" /></div>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
