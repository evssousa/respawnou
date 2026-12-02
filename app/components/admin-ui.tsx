// Peças visuais do painel /admin (tema "Central de Comando", versão compacta para trabalho).
import { createContext, useContext, type ReactNode } from "react";
import { Form, Link, useLocation } from "react-router";
import { grupoDaUrl, somaSelo } from "~/admin-menus/ativo";
import { MENUS } from "~/admin-menus/menus";
import { Selo } from "~/admin-menus/Selo";
import { tema } from "~/admin-menus/tema";
import type { Pendencia } from "~/admin-menus/tipos";
import { cx } from "./ui";

export const adminMeta = (title: string) => [{ title: `${title} · Painel Respawnou` }, { name: "robots", content: "noindex, nofollow" }];

const marca = (
  <a href="/" className="font-display text-2xl uppercase leading-none text-paper hover:text-acc" title="Ver o site">
    Respawnou<span className="text-acc">.</span>
    <span className="ml-2 align-middle font-mono text-xs font-bold text-acc">ADMIN</span>
  </a>
);

function MenuItens({ pendencias, curto }: { pendencias: Pendencia[]; curto?: boolean }) {
  const ativo = grupoDaUrl(MENUS, useLocation().pathname)?.id;
  return (
    <>
      {MENUS.map((g) => {
        const on = g.id === ativo;
        return (
          <Link key={g.id} to={g.to} aria-current={on ? "page" : undefined} className={cx(tema.itemMenu, on ? tema.itemAtivo : tema.itemNormal)}>
            {curto ? g.rotuloCurto : g.rotulo}
            <Selo n={somaSelo(pendencias, g.id)} ativo={on} />
          </Link>
        );
      })}
    </>
  );
}

/** Casca do painel: menu vertical fixo à esquerda no computador (lg+); no celular, barra no topo com o menu rolando de lado. */
export function AdminShell({ email, pendencias = [], children }: { email: string; pendencias?: Pendencia[]; children: ReactNode }) {
  return (
    <div className="min-h-screen lg:flex">
      {/* Computador: barra lateral */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-56 lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-ink-2">
        <div className="px-4 py-5">{marca}</div>
        <nav aria-label="Painel" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2">
          <MenuItens pendencias={pendencias} />
        </nav>
        <Form method="post" action="/admin/sair" className="flex flex-col gap-2 border-t border-line px-4 py-4">
          <span className="truncate font-mono text-[11px] text-muted" title={email}>{email}</span>
          <button className="self-start font-mono text-xs font-bold text-body hover:text-warn">SAIR</button>
        </Form>
      </aside>

      {/* Celular e tablet: barra no topo */}
      <header className="border-b border-line bg-ink-2 lg:hidden">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          {marca}
          <Form method="post" action="/admin/sair" className="ml-auto">
            <button className="font-mono text-xs font-bold text-body hover:text-warn">SAIR</button>
          </Form>
          <nav aria-label="Painel" className="-mx-1 flex w-full gap-1 overflow-x-auto">
            <MenuItens pendencias={pendencias} curto />
          </nav>
        </div>
      </header>

      <main id="conteudo" className="mx-auto flex w-full min-w-0 max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}

/** Dentro de um grupo com abas o h1 é o nome do grupo; o título da página vira h2 (um h1 por tela). */
export const TituloDeGrupo = createContext(false);

export function PageTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const emGrupo = useContext(TituloDeGrupo);
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      {emGrupo ? <h2 className="font-display text-2xl uppercase leading-none text-body">{children}</h2> : <h1 className="font-display text-4xl uppercase leading-none">{children}</h1>}
      {aside}
    </div>
  );
}

export function Card({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("border border-line bg-ink-2 p-4", className)}>
      {title && <h2 className="mb-3 font-mono text-xs font-bold uppercase text-acc">&gt; {title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: "warn" }) {
  return (
    <div className="border border-line bg-ink-2 p-4">
      <p className="font-mono text-xs uppercase text-muted">{label}</p>
      <p className={cx("mt-1 font-display text-4xl leading-none", tone === "warn" ? "text-warn" : "text-paper")}>{value}</p>
    </div>
  );
}

const PILL: Record<string, string> = {
  ok: "bg-acc/15 text-acc",
  published: "bg-acc/15 text-acc",
  used: "bg-acc/15 text-acc",
  new: "bg-paper/10 text-paper",
  running: "bg-paper/10 text-paper",
  draft: "bg-paper/10 text-paper",
  skipped: "bg-line text-muted",
  archived: "bg-line text-muted",
  error: "bg-warn/15 text-warn",
  failed: "bg-warn/15 text-warn",
  // Pedidos de matéria patrocinada (app/patrocinado).
  aguardando_envio: "bg-paper/10 text-paper",
  em_analise: "bg-warn/15 text-warn",
  ajuste: "bg-warn/15 text-warn",
  aguardando_pagamento: "bg-paper/10 text-paper",
  pago: "bg-acc/15 text-acc",
  no_ar: "bg-acc/15 text-acc",
  encerrado: "bg-line text-muted",
  expirado: "bg-line text-muted",
  cancelado: "bg-line text-muted",
  recusado: "bg-warn/15 text-warn",
  patrocinado: "bg-acc/15 text-acc",
  // Filas das redes (app/social): o TikTok tem "inbox" = na caixa de entrada do app, esperando o dono publicar.
  inbox: "bg-acc text-ink",
  pending: "bg-paper/10 text-paper",
  preview: "bg-paper/10 text-paper",
  sending: "bg-paper/10 text-paper",
  expired: "bg-line text-muted",
};

const PILL_LABEL: Record<string, string> = {
  ok: "ok",
  published: "publicada",
  used: "usada",
  new: "na fila",
  running: "rodando",
  draft: "rascunho",
  skipped: "descartada",
  archived: "arquivada",
  error: "erro",
  failed: "reprovada",
  aguardando_envio: "esperando envio",
  em_analise: "em análise",
  ajuste: "ajuste",
  aguardando_pagamento: "aguardando pgto.",
  pago: "agendada",
  no_ar: "no ar",
  encerrado: "encerrado",
  expirado: "expirado",
  cancelado: "cancelado",
  recusado: "recusado",
  patrocinado: "patrocinado",
  inbox: "no app",
  pending: "na fila",
  preview: "prévia",
  sending: "enviando",
  expired: "expirou",
};

export function Pill({ status }: { status: string }) {
  return <span className={cx("inline-block whitespace-nowrap px-2 py-0.5 font-mono text-[11px] font-bold uppercase", PILL[status] ?? "bg-line text-muted")}>{PILL_LABEL[status] ?? status}</span>;
}

export function Button({
  children,
  tone = "default",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "primary" | "default" | "danger" }) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex min-h-10 items-center justify-center gap-2 px-4 font-mono text-xs font-bold uppercase disabled:opacity-50",
        tone === "primary" && "bg-acc text-ink hover:bg-paper",
        tone === "default" && "border border-line-soft text-paper hover:border-acc hover:text-acc",
        tone === "danger" && "border border-warn/50 text-warn hover:bg-warn hover:text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-mono text-xs font-bold uppercase text-body">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls = "w-full border border-line-soft bg-ink px-3 py-2 text-paper placeholder:text-muted focus:border-acc focus:outline-none";

export function Notice({ tone = "ok", children }: { tone?: "ok" | "warn"; children: ReactNode }) {
  return <p className={cx("border-l-4 bg-ink-2 px-4 py-3 text-sm", tone === "ok" ? "border-acc text-paper" : "border-warn text-warn")}>{children}</p>;
}

/** Data/hora curta no fuso de Brasília. */
export function when(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
