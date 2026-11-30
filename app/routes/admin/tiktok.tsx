// Painel do TikTok (/admin/tiktok): conta, automação, publicação direta e a fila de vídeos. Módulo: app/social (docs/tiktok.md, TT11).
// Só vídeos prontos de /admin/videos entram aqui. O login com o TikTok é feito pelas rotas /admin/tiktok/conectar e /callback.
import { useEffect, useRef, useState } from "react";
import { Form, Link, redirect, useNavigation, useRevalidator } from "react-router";
import type { Route } from "./+types/tiktok";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle, Pill, Stat, when } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { hasDatabase } from "~/lib/db.server";
import { TIKTOK } from "~/social/config";
import { MAX_LEGENDA, rotuloPrivacidade } from "~/social/core/tiktok";
import { hashtagsMinusculas } from "~/social/core/texto";
import { chaveOk } from "~/social/server/cripto.server";
import { desconectarTikTok, getContaTikTok, normalizarOpcoes, salvarConfigTikTok, tokenTikTok } from "~/social/server/tiktok-conta.server";
import { conferirTikTok, listarTikTok, marcarPostadoNoApp, postarAgoraTikTok, publicarDireto, pularTikTok, resumoTikTok, salvarLegendaTikTok, tickTikTok } from "~/social/server/tiktok-fila.server";
import { creatorInfo, temCredenciais, type CreatorInfo } from "~/social/server/tiktok.server";
import { exec } from "~/social/db";

export const meta = () => adminMeta("TikTok");

const dataUtc = (v: unknown) => (v ? new Date(v instanceof Date ? v : `${String(v).replace(" ", "T")}Z`) : null);
const iso = (v: unknown) => dataUtc(v)?.toISOString() ?? null;

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  if (!hasDatabase()) return { semBanco: true as const };
  const url = new URL(request.url);
  const aba = url.searchParams.get("aba") === "enviados" ? ("enviados" as const) : ("fila" as const);
  const [conta, fila, enviados, resumo] = await Promise.all([getContaTikTok(), listarTikTok("fila"), listarTikTok("enviados"), resumoTikTok()]);

  // creator_info: privacidades permitidas, chaves travadas e duração máxima (só com a conta conectada).
  let ci: CreatorInfo | null = null;
  let ciErro: string | null = null;
  if (conta.hasToken && conta.token_status === "ok") {
    try {
      const token = await tokenTikTok();
      if (token) ci = await creatorInfo(token);
    } catch (e) {
      ciErro = String((e as Error)?.message ?? e).slice(0, 200);
    }
  }
  const refreshAte = dataUtc(conta.refresh_expires_at);
  const diasRefresh = refreshAte ? Math.floor((refreshAte.getTime() - Date.now()) / 86400_000) : null;
  const linha = (l: (typeof fila)[number]) => ({
    id: l.id,
    videoJobId: Number((typeof l.payload === "string" ? JSON.parse(l.payload) : l.payload)?.videoJobId ?? 0) || null,
    post_id: l.post_id,
    title: l.title ?? "",
    status: l.status,
    origin: l.origin,
    caption: hashtagsMinusculas(l.caption ?? ""),
    error: l.error,
    container_id: l.container_id,
    permalink: l.permalink,
    expires_at: iso(l.expires_at),
    published_at: iso(l.published_at),
    cover: l.cover ?? null,
    video: null as string | null,
    duration_s: l.duration_s != null ? Number(l.duration_s) : null,
  });
  return {
    semBanco: false as const,
    aba,
    conta: { ...conta, paused_until: iso(conta.paused_until) },
    resumo: { ...resumo, ultimo: resumo.ultimo?.toISOString() ?? null },
    ci,
    ciErro,
    diasRefresh,
    credenciais: temCredenciais(),
    chave: chaveOk(),
    fila: fila.map(linha),
    enviados: enviados.map(linha),
    msg: url.searchParams.get("ok"),
    erro: url.searchParams.get("erro"),
  };
}

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const intent = String(f.get("intent"));
  const id = Number(f.get("id"));
  const aba = f.get("aba") === "enviados" ? "&aba=enviados" : "";
  const back = (q: string) => redirect(`/admin/tiktok?${q}${aba}`);
  const msg = (t: string) => back(`ok=${encodeURIComponent(t.slice(0, 200))}`);
  const corrida = async (p: Promise<string>) => {
    // Até 25 s para dizer o resultado (a CDN corta pedidos longos); o resto segue em segundo plano.
    const r = await Promise.race([p, new Promise<string>((ok) => setTimeout(() => ok("Enviando em segundo plano; a tela se atualiza sozinha."), 25_000))]);
    p.catch((e) => console.error(`[tiktok] ${intent} ${id}: ${String((e as Error)?.message ?? e).slice(0, 120)}`));
    return r;
  };
  try {
    if (intent === "salvar" || intent === "padroes") {
      const atual = await getContaTikTok();
      const num = (n: string, pad: number) => Math.round(Number(f.get(n) ?? pad));
      const o = atual.options;
      const options =
        intent === "salvar"
          ? normalizarOpcoes({ ...o, modo: f.get("modo") === "direto" ? "direto" : "rascunho", ia: f.get("ia") === "on" })
          : normalizarOpcoes({ ...o, privacidade: String(f.get("privacidade") ?? "") || null, comentarios: f.get("comentarios") === "on", dueto: f.get("dueto") === "on", costura: f.get("costura") === "on", auditado: f.get("auditado") === "on" });
      await salvarConfigTikTok({
        enabled: intent === "salvar" ? f.get("enabled") === "on" : atual.enabled,
        test_mode: intent === "salvar" ? f.get("test_mode") === "on" : atual.test_mode,
        daily_limit: intent === "salvar" ? num("daily_limit", atual.daily_limit) : atual.daily_limit,
        min_gap_minutes: intent === "salvar" ? num("min_gap_minutes", atual.min_gap_minutes) : atual.min_gap_minutes,
        start_hour: intent === "salvar" ? num("start_hour", atual.start_hour) : atual.start_hour,
        end_hour: intent === "salvar" ? num("end_hour", atual.end_hour) : atual.end_hour,
        options,
      });
      return msg("Configurações salvas.");
    }
    if (intent === "testar") {
      const token = await tokenTikTok();
      if (!token) return back(`erro=${encodeURIComponent("Sem acesso válido: conecte o TikTok de novo.")}`);
      const ci = await creatorInfo(token);
      return msg(`Conexão ok: @${ci.creator_username ?? "?"}. Vídeo até ${Math.round(ci.max_video_post_duration_sec / 60)} min.`);
    }
    if (intent === "desconectar") return (await desconectarTikTok(), msg("TikTok desconectado."));
    if (intent === "rodar") {
      const r = await corrida(tickTikTok().then((x) => x.acao));
      return msg(`Ciclo: ${r}`);
    }
    if (intent === "postar") return msg(await corrida(postarAgoraTikTok(id)));
    if (intent === "direto") {
      const r = await corrida(
        publicarDireto(id, {
          privacidade: String(f.get("privacidade") ?? ""),
          comentarios: f.get("comentarios") === "on",
          dueto: f.get("dueto") === "on",
          costura: f.get("costura") === "on",
          ia: f.get("ia") === "on",
          marcaPropria: f.get("comercial") === "on" && f.get("marca") === "on",
          parceriaPaga: f.get("comercial") === "on" && f.get("parceria") === "on",
        }),
      );
      return msg(r);
    }
    if (intent === "pular") return (await pularTikTok(id), msg("Vídeo pulado."));
    if (intent === "postei") return msg(await marcarPostadoNoApp(id, String(f.get("link") ?? "").trim() || null));
    if (intent === "conferir") return msg(await conferirTikTok(id));
    if (intent === "legenda") return msg(await salvarLegendaTikTok(id, String(f.get("caption") ?? "")));
    if (intent === "tirar") {
      await exec("DELETE FROM social_posts WHERE id = ? AND network = 'tiktok' AND status IN ('published','inbox')", [id]);
      return msg("Tirado da lista (continua no TikTok).");
    }
  } catch (e) {
    return back(`erro=${encodeURIComponent(String((e as Error)?.message ?? e).slice(0, 200))}`);
  }
  return back(`erro=${encodeURIComponent(`Ação desconhecida: ${intent}. Se acabou de publicar uma versão nova, espere o deploy terminar e recarregue a página.`)}`);
}

const duracao = (s: number | null) => (s == null ? "—" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
const chip = "border border-line-soft px-3 py-1 font-mono text-xs font-bold";
const miniChip = "border border-line-soft px-2 py-0.5 font-mono text-[11px] text-muted";

function Avatar({ src, nome, tam }: { src: string | null | undefined; nome: string; tam: number }) {
  const estilo = { width: tam, height: tam };
  if (src) return <img src={src} alt="" style={estilo} className="shrink-0 border border-line object-cover" referrerPolicy="no-referrer" />;
  return (
    <span style={estilo} className="flex shrink-0 items-center justify-center bg-line font-mono text-acc">
      {(nome || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

function CopiarLegenda({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <Button type="button" onClick={() => { void navigator.clipboard?.writeText(texto); setOk(true); setTimeout(() => setOk(false), 2000); }}>
      {ok ? "COPIADO" : "Copiar legenda"}
    </Button>
  );
}

/** Vídeo em tela cheia (Esc fecha). */
function VerVideo({ src, poster, onFechar }: { src: string; poster: string | null; onFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onFechar} onClick={(e) => e.target === ref.current && ref.current?.close()} className="m-auto max-h-[92vh] border border-line bg-ink p-2 backdrop:bg-ink/90">
      <video src={src} poster={poster ?? undefined} controls playsInline preload="metadata" autoPlay className="max-h-[86vh] w-auto" />
      <div className="mt-2 text-right">
        <button type="button" onClick={() => ref.current?.close()} className="font-mono text-xs font-bold text-body hover:text-acc">FECHAR (ESC)</button>
      </div>
    </dialog>
  );
}

type Dados = Extract<Route.ComponentProps["loaderData"], { semBanco: false }>;
type Item = Dados["fila"][number];

/** Formulário de publicação direta (diretrizes do TikTok: criador visível, privacidade sem valor inicial, chaves, consentimento). */
function FormDireto({ item, d, busy }: { item: Item; d: Dados; busy: boolean }) {
  const [priv, setPriv] = useState("");
  const [comercial, setComercial] = useState(false);
  const [marca, setMarca] = useState(false);
  const [parceria, setParceria] = useState(false);
  const ci = d.ci;
  const opcoes = (ci?.privacy_level_options ?? []).filter((p) => d.conta.options.auditado || p === "SELF_ONLY");
  const consentimento = comercial && parceria ? TIKTOK.consentimentoMarca : TIKTOK.consentimento;
  return (
    <details className="mt-2 border border-line p-3">
      <summary className="cursor-pointer font-mono text-xs font-bold uppercase text-acc">Publicar direto</summary>
      {!ci ? (
        <p className="mt-3 text-xs text-warn">Não deu para consultar a conta no TikTok{d.ciErro ? `: ${d.ciErro}` : ""}. Use "Testar conexão".</p>
      ) : (
        <Form method="post" className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="intent" value="direto" />
          <input type="hidden" name="id" value={item.id} />
          <div className="flex items-center gap-3">
            <Avatar src={ci.creator_avatar_url ?? d.conta.avatar_url} nome={ci.creator_nickname ?? ""} tam={32} />
            <p className="text-sm text-paper">
              Publicando como <b>{ci.creator_nickname ?? d.conta.username}</b> <span className="font-mono text-xs text-acc">@{ci.creator_username ?? d.conta.username}</span>
            </p>
          </div>
          <Field label="Quem pode ver" hint={d.conta.options.auditado ? undefined : "Sem a auditoria do TikTok, só \"Só eu\"."}>
            <select name="privacidade" value={priv} onChange={(e) => setPriv(e.target.value)} className={inputCls} required>
              <option value="">Escolha…</option>
              {opcoes.map((p) => (
                <option key={p} value={p} disabled={comercial && parceria && p === "SELF_ONLY"}>
                  {rotuloPrivacidade(p)}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-body">
            <label className="flex items-center gap-2"><input type="checkbox" name="comentarios" defaultChecked={d.conta.options.comentarios && !ci.comment_disabled} disabled={ci.comment_disabled} /> Permitir comentários</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="dueto" defaultChecked={d.conta.options.dueto && !ci.duet_disabled} disabled={ci.duet_disabled} /> Permitir dueto</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="costura" defaultChecked={d.conta.options.costura && !ci.stitch_disabled} disabled={ci.stitch_disabled} /> Permitir costura</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="ia" defaultChecked={d.conta.options.ia} /> Conteúdo gerado por IA</label>
          </div>
          <label className="flex items-center gap-2 text-sm text-body">
            <input type="checkbox" name="comercial" checked={comercial} onChange={(e) => setComercial(e.target.checked)} /> Conteúdo comercial
          </label>
          {comercial && (
            <div className="flex flex-wrap gap-x-5 gap-y-2 pl-6 text-sm text-body">
              <label className="flex items-center gap-2"><input type="checkbox" name="marca" checked={marca} onChange={(e) => setMarca(e.target.checked)} /> Sua marca</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="parceria" checked={parceria} onChange={(e) => setParceria(e.target.checked)} /> Conteúdo de marca (parceria paga)</label>
            </div>
          )}
          <p className="text-xs text-muted">{consentimento}</p>
          <p className="text-xs text-muted">O TikTok leva alguns minutos para processar; o status aparece aqui.</p>
          <div>
            <Button tone="primary" disabled={busy || !priv || (comercial && !marca && !parceria)}>Publicar</Button>
          </div>
        </Form>
      )}
    </details>
  );
}

function ItemFila({ item, d, busy, onVer }: { item: Item; d: Dados; busy: boolean; onVer: () => void }) {
  const enviado = !["pending", "preview", "failed", "skipped"].includes(item.status);
  const sending = item.status === "sending";
  const direto = d.conta.options.modo === "direto";
  const [legenda, setLegenda] = useState(item.caption);
  const [postei, setPostei] = useState(false);
  const acao = (intent: string, rotulo: string, tone: "primary" | "default" | "danger" = "default") => (
    <Form method="post">
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="id" value={item.id} />
      <Button tone={tone} disabled={busy || sending}>{sending && intent === "postar" ? "Enviando…" : rotulo}</Button>
    </Form>
  );
  return (
    <li id={item.videoJobId ? `v${item.videoJobId}` : undefined} className="flex scroll-mt-4 gap-4 border-b border-line py-4">
      <button type="button" onClick={onVer} className="shrink-0" title="Ver o vídeo" disabled={!item.cover}>
        {item.cover ? (
          <img src={item.cover} alt="" width={108} height={192} className="h-[192px] w-[108px] border border-line object-cover hover:border-acc" loading="lazy" />
        ) : (
          <span className="flex h-[192px] w-[108px] items-center justify-center border border-line font-mono text-[11px] text-muted">SEM CAPA</span>
        )}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="line-clamp-2 font-bold text-paper">{item.title}</p>
        <p className="font-mono text-[11px] uppercase text-muted">
          VÍDEO {duracao(item.duration_s)}
          {item.published_at ? ` · ENVIADO ${when(item.published_at)}` : item.expires_at ? ` · EXPIRA ${when(item.expires_at)}` : ""}
          {item.origin === "manual" ? " · MANUAL" : ""}
        </p>
        <div><Pill status={item.status === "failed" ? "error" : item.status} /></div>
        {item.error && <p className="line-clamp-2 text-xs text-warn" title={item.error}>{item.error}</p>}
        <details>
          <summary className="cursor-pointer font-mono text-xs font-bold uppercase text-body">Legenda ({legenda.length}/{MAX_LEGENDA})</summary>
          {enviado ? (
            <pre className="mt-2 whitespace-pre-wrap border border-line bg-ink p-3 text-xs text-body">{item.caption}</pre>
          ) : (
            <Form method="post" className="mt-2 flex flex-col gap-2">
              <input type="hidden" name="intent" value="legenda" />
              <input type="hidden" name="id" value={item.id} />
              <textarea name="caption" rows={6} maxLength={MAX_LEGENDA} value={legenda} onChange={(e) => setLegenda(e.target.value)} className={inputCls} />
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy}>Salvar legenda</Button>
                <CopiarLegenda texto={legenda} />
              </div>
            </Form>
          )}
          {enviado && <div className="mt-2"><CopiarLegenda texto={item.caption} /></div>}
        </details>
        <div className="flex flex-wrap gap-2">
          {!enviado && !direto && acao("postar", "Mandar para o app", "primary")}
          {!enviado && acao("pular", "Pular")}
          {item.container_id && (sending || item.status === "failed" || item.status === "inbox") && acao("conferir", "Conferir status")}
          {item.status === "inbox" && <Button type="button" onClick={() => setPostei((x) => !x)}>Já postei</Button>}
          {item.permalink && (
            <a href={item.permalink} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center px-2 font-mono text-xs font-bold text-acc hover:text-paper">Abrir no TikTok ↗</a>
          )}
        </div>
        {postei && (
          <Form method="post" className="flex flex-col gap-2 sm:flex-row">
            <input type="hidden" name="intent" value="postei" />
            <input type="hidden" name="id" value={item.id} />
            <input name="link" placeholder="Link do post no TikTok (opcional)" className={inputCls} />
            <Button tone="primary" disabled={busy}>Confirmar</Button>
          </Form>
        )}
        {!enviado && direto && <FormDireto item={item} d={d} busy={busy} />}
      </div>
    </li>
  );
}

export default function AdminTikTok({ loaderData: d }: Route.ComponentProps) {
  const busy = useNavigation().state !== "idle";
  const revalidador = useRevalidator();
  const [ver, setVer] = useState<{ src: string; poster: string | null } | null>(null);
  const enviando = !d.semBanco && d.fila.some((l) => l.status === "sending");
  useEffect(() => {
    if (!enviando) return;
    const t = setInterval(() => revalidador.revalidate(), 15_000);
    return () => clearInterval(t);
  }, [enviando]); // eslint-disable-line react-hooks/exhaustive-deps
  if (d.semBanco) return <><PageTitle>TikTok</PageTitle><Notice tone="warn">Precisa do banco de dados.</Notice></>;

  const { conta, resumo } = d;
  const o = conta.options;
  const conectada = conta.hasToken && conta.token_status !== "none";
  const auditadoPublico = o.auditado && o.privacidade && o.privacidade !== "SELF_ONLY";
  const estado: [string, string] = !conectada
    ? ["NÃO CONECTADO", "text-muted"]
    : conta.token_status === "invalid"
      ? ["RECONECTAR", "text-warn"]
      : !conta.enabled && !conta.test_mode
        ? ["DESLIGADO", "text-muted"]
        : conta.test_mode
          ? ["MODO DE TESTE", "text-acc"]
          : o.modo === "rascunho"
            ? ["RASCUNHO NO APP", "text-acc"]
            : auditadoPublico
              ? ["DIRETO · PÚBLICO", "text-acc"]
              : ["DIRETO · PRIVADO", "text-warn"];
  const max = TIKTOK.maxRascunhosPendentes;
  const naoApp = d.enviados.filter((l) => l.status === "inbox").length;
  const lista = d.aba === "enviados" ? d.enviados : d.fila;
  const podeConectar = d.credenciais && d.chave;
  const okMsg = d.msg?.startsWith("conectado-") ? `TikTok conectado: @${d.msg.slice("conectado-".length)}.` : d.msg;
  const erroMsg = d.erro === "estado" ? "O login voltou com um código de segurança diferente. Tente conectar de novo." : d.erro;
  const verVideo = (l: Item) => l.cover && setVer({ src: l.cover.replace(/\.jpg$/, ".mp4"), poster: l.cover });

  return (
    <>
      <PageTitle aside={<span className={`${chip} ${estado[1]}`}>{estado[0]}</span>}>TikTok</PageTitle>

      {okMsg && <Notice>{okMsg}</Notice>}
      {erroMsg && <Notice tone="warn">{erroMsg}</Notice>}
      {conta.note && <Notice tone="warn">{conta.note}</Notice>}
      {!d.credenciais && <Notice tone="warn">Falta TIKTOK_CLIENT_KEY/TIKTOK_CLIENT_SECRET no Coolify (passo TT0).</Notice>}
      {!d.chave && <Notice tone="warn">Falta a SOCIAL_KEY no Coolify (64 caracteres hexadecimais).</Notice>}

      {naoApp > 0 && (
        <section className="flex flex-col gap-3 border border-l-4 border-line border-l-acc bg-ink-2 p-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-mono text-xs font-bold uppercase text-acc">Precisa de você</h2>
            <p className="mt-1 text-sm text-paper">
              {naoApp === 1 ? "1 vídeo esperando" : `${naoApp} vídeos esperando`} na caixa de entrada do TikTok. No app: Caixa de entrada → aviso do Respawnou → ponha um som → cole a legenda → publique. Depois clique em Já postei.
            </p>
          </div>
          <p className="font-mono text-3xl text-acc">{resumo.inbox24h}/{max}</p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Hoje" value={`${resumo.hoje}/${conta.daily_limit}`} />
        <Stat label="No app" value={`${resumo.inbox24h}/${max}`} tone={resumo.inbox24h >= 3 ? "warn" : undefined} />
        <Stat label="Na fila" value={resumo.naFila} />
        <Stat label="Conexão" value={d.diasRefresh == null ? "—" : <span className="flex flex-col gap-1"><span>{d.diasRefresh} d</span><span className="font-mono text-[11px] uppercase text-muted">renova sozinho</span></span>} tone={d.diasRefresh != null && d.diasRefresh < 30 ? "warn" : undefined} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Card title="Conta">
          {conectada ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Avatar src={conta.avatar_url} nome={conta.username ?? ""} tam={56} />
                <div className="min-w-0">
                  <p className="truncate font-bold text-paper">{d.ci?.creator_nickname ?? conta.username ?? "Conta conectada"}</p>
                  {conta.username && <p className="font-mono text-xs text-acc">@{conta.username}</p>}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(conta.scopes ?? "").split(",").filter(Boolean).map((s) => <span key={s} className={miniChip}>{s}</span>)}
                {d.ci && <span className={miniChip}>Vídeo até {Math.round(d.ci.max_video_post_duration_sec / 60)} min</span>}
              </div>
              {d.ciErro && <p className="text-xs text-warn">{d.ciErro}</p>}
              <div className="flex flex-wrap gap-2">
                <Form method="post"><input type="hidden" name="intent" value="testar" /><Button disabled={busy}>Testar conexão</Button></Form>
                <Form method="post" onSubmit={(e) => { if (!confirm("Desconectar o TikTok? A fila para até conectar de novo.")) e.preventDefault(); }}>
                  <input type="hidden" name="intent" value="desconectar" />
                  <Button tone="danger" disabled={busy}>Desconectar</Button>
                </Form>
                {conta.token_status === "invalid" && (
                  <a href="/admin/tiktok/conectar" className={`inline-flex min-h-10 items-center bg-acc px-4 font-mono text-xs font-bold uppercase text-ink hover:bg-paper ${podeConectar ? "" : "pointer-events-none opacity-50"}`}>Reconectar</a>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-body">Nenhuma conta conectada.</p>
              <div>
                <a href="/admin/tiktok/conectar" aria-disabled={!podeConectar} className={`inline-flex min-h-10 items-center bg-acc px-4 font-mono text-xs font-bold uppercase text-ink hover:bg-paper ${podeConectar ? "" : "pointer-events-none opacity-50"}`}>
                  Conectar com o TikTok
                </a>
              </div>
            </div>
          )}
        </Card>

        <Card title="Automação">
          <Form method="post" className="flex flex-col gap-3">
            <input type="hidden" name="intent" value="salvar" />
            <label className="flex items-center gap-2 text-sm text-body"><input type="checkbox" name="enabled" defaultChecked={conta.enabled} /> Ligado</label>
            <label className="flex items-center gap-2 text-sm text-body"><input type="checkbox" name="test_mode" defaultChecked={conta.test_mode} /> Modo de teste (não envia; só mostra o que sairia)</label>
            <Field label="Como enviar">
              <select name="modo" defaultValue={o.modo} className={inputCls}>
                <option value="rascunho">Rascunho no app (você publica no celular)</option>
                <option value="direto">Publicar direto</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Por dia" hint="No rascunho, até 3."><input name="daily_limit" type="number" min={1} max={5} defaultValue={conta.daily_limit} className={inputCls} /></Field>
              <Field label="Intervalo (min)"><input name="min_gap_minutes" type="number" min={60} max={720} step={15} defaultValue={conta.min_gap_minutes} className={inputCls} /></Field>
              <Field label="Das"><input name="start_hour" type="number" min={0} max={23} defaultValue={conta.start_hour} className={inputCls} /></Field>
              <Field label="Até"><input name="end_hour" type="number" min={1} max={23} defaultValue={conta.end_hour} className={inputCls} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-body"><input type="checkbox" name="ia" defaultChecked={o.ia} /> Marcar como conteúdo gerado por IA (narração sintética)</label>
            <div><Button tone="primary" disabled={busy}>Salvar</Button></div>
            <p className="text-xs text-muted">Só vídeos prontos em /admin/videos entram na fila. Notícia vale 48 h.</p>
          </Form>
          <Form method="post" className="mt-3 border-t border-line pt-3">
            <input type="hidden" name="intent" value="rodar" />
            <Button disabled={busy || !conectada}>Rodar o ciclo agora</Button>
          </Form>
        </Card>

        <Card title="Publicação direta">
          <Form method="post" className="flex flex-col gap-3">
            <input type="hidden" name="intent" value="padroes" />
            {o.modo === "rascunho" && <p className="text-xs text-muted">Só vale quando o modo for Publicar direto.</p>}
            <Field label="Quem pode ver (padrão do automático)" hint={o.auditado ? undefined : "Sem a auditoria do TikTok, os posts diretos saem como \"Só eu\"."}>
              <select name="privacidade" defaultValue={o.privacidade ?? ""} className={inputCls}>
                <option value="">Escolha…</option>
                {(d.ci?.privacy_level_options ?? (o.privacidade ? [o.privacidade] : [])).filter((p) => o.auditado || p === "SELF_ONLY").map((p) => (
                  <option key={p} value={p}>{rotuloPrivacidade(p)}</option>
                ))}
              </select>
            </Field>
            <div className="flex flex-col gap-2 text-sm text-body">
              <label className="flex items-center gap-2"><input type="checkbox" name="comentarios" defaultChecked={o.comentarios && !d.ci?.comment_disabled} disabled={!!d.ci?.comment_disabled} /> Permitir comentários</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="dueto" defaultChecked={o.dueto && !d.ci?.duet_disabled} disabled={!!d.ci?.duet_disabled} /> Permitir dueto</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="costura" defaultChecked={o.costura && !d.ci?.stitch_disabled} disabled={!!d.ci?.stitch_disabled} /> Permitir costura</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="auditado" defaultChecked={o.auditado} /> App auditado pelo TikTok</label>
            </div>
            <p className="text-xs text-muted">{TIKTOK.consentimento}</p>
            <div><Button disabled={busy}>Salvar padrões</Button></div>
          </Form>
        </Card>
      </div>

      <nav className="mt-2 flex gap-5 border-b border-line font-mono text-xs font-bold uppercase" aria-label="Lista">
        <Link to="/admin/tiktok" className={`-mb-px border-b-2 px-1 py-2 ${d.aba === "fila" ? "border-acc text-paper" : "border-transparent text-muted hover:text-paper"}`}>Vídeos ({d.fila.length})</Link>
        <Link to="/admin/tiktok?aba=enviados" className={`-mb-px border-b-2 px-1 py-2 ${d.aba === "enviados" ? "border-acc text-paper" : "border-transparent text-muted hover:text-paper"}`}>Já enviados ({d.enviados.length})</Link>
      </nav>

      {d.aba === "fila" ? (
        lista.length ? (
          <ul>{lista.map((l) => <ItemFila key={l.id} item={l} d={d} busy={busy} onVer={() => verVideo(l)} />)}</ul>
        ) : (
          <p className="text-sm text-muted">Nenhum vídeo na fila. Cada vídeo pronto em /admin/videos entra aqui sozinho.</p>
        )
      ) : lista.length ? (
        <ul>
          {lista.map((l) => (
            <li key={l.id} className="flex items-center gap-3 border-b border-line py-3">
              {l.cover ? <img src={l.cover} alt="" width={54} height={96} className="h-[96px] w-[54px] shrink-0 border border-line object-cover" loading="lazy" /> : <span className="h-[96px] w-[54px] shrink-0 border border-line" />}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-bold text-paper">{l.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase text-muted">
                  <Pill status={l.status} /> {when(l.published_at)}
                  {l.permalink && <a href={l.permalink} target="_blank" rel="noreferrer" className="text-acc hover:text-paper">Abrir ↗</a>}
                </p>
                {l.status === "inbox" && (
                  <Form method="post" className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input type="hidden" name="intent" value="postei" />
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="aba" value="enviados" />
                    <input name="link" placeholder="Link do post no TikTok (opcional)" className={inputCls} />
                    <Button tone="primary" disabled={busy}>Já postei</Button>
                  </Form>
                )}
              </div>
              <Form method="post" onSubmit={(e) => { if (!confirm("Tirar da lista? O vídeo continua no TikTok.")) e.preventDefault(); }}>
                <input type="hidden" name="intent" value="tirar" />
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="aba" value="enviados" />
                <button className="font-mono text-[11px] font-bold text-muted hover:text-warn" disabled={busy}>TIRAR</button>
              </Form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Nada enviado ainda.</p>
      )}

      {ver && <VerVideo src={ver.src} poster={ver.poster} onFechar={() => setVer(null)} />}
    </>
  );
}
