import { Link } from "react-router";
import type { Route } from "./+types/redes";
import { adminMeta, PageTitle, when } from "~/components/admin-ui";
import { cx } from "~/components/ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { iso, query } from "~/lib/db.server";

export const meta = () => adminMeta("Redes sociais");

interface Cartao {
  nome: string;
  to: string;
  numeros: { rotulo: string; valor: number; pendencia?: boolean }[];
  ultima: string | null | undefined;
}

const um = async (sql: string, args: unknown[] = []) => Number((await query<{ n: number }>(sql, args))[0]?.n ?? 0);
const ultima = async (sql: string) => iso((await query<{ t: string | null }>(sql))[0]?.t ?? null);
const HOJE = "DATE(CONVERT_TZ(published_at, '+00:00', '-03:00')) = DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '-03:00'))";

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const feitos = await Promise.allSettled([
    (async (): Promise<Cartao> => ({
      nome: "Instagram",
      to: "/admin/instagram",
      numeros: [
        { rotulo: "Feed hoje", valor: await um(`SELECT COUNT(*) AS n FROM social_posts WHERE network = 'instagram' AND kind = 'feed' AND status = 'published' AND ${HOJE}`) },
        { rotulo: "Na fila", valor: await um("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'instagram' AND status = 'pending'") },
        { rotulo: "Com erro", valor: await um("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'instagram' AND status = 'failed'"), pendencia: true },
      ],
      ultima: await ultima("SELECT MAX(published_at) AS t FROM social_posts WHERE network = 'instagram' AND status = 'published'"),
    }))(),
    (async (): Promise<Cartao> => ({
      nome: "TikTok",
      to: "/admin/tiktok",
      numeros: [
        { rotulo: "Hoje", valor: await um(`SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status = 'published' AND ${HOJE}`) },
        { rotulo: "Na fila", valor: await um("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status = 'pending'") },
        { rotulo: 'No app, esperando "Já postei"', valor: await um("SELECT COUNT(*) AS n FROM social_posts WHERE network = 'tiktok' AND status = 'inbox'"), pendencia: true },
      ],
      ultima: await ultima("SELECT MAX(published_at) AS t FROM social_posts WHERE network = 'tiktok' AND status = 'published'"),
    }))(),
    (async (): Promise<Cartao> => ({
      nome: "Vídeos curtos",
      to: "/admin/videos",
      numeros: [
        { rotulo: "Prontos no mês", valor: await um("SELECT COUNT(*) AS n FROM video_jobs WHERE status = 'pronto' AND created_at >= DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01')") },
        { rotulo: "Gerando", valor: await um("SELECT COUNT(*) AS n FROM video_jobs WHERE status IN ('aprovado','gerando')") },
        { rotulo: "Aguardando você", valor: await um("SELECT COUNT(*) AS n FROM video_jobs WHERE status = 'aguardando'"), pendencia: true },
      ],
      ultima: await ultima("SELECT MAX(created_at) AS t FROM video_jobs WHERE status = 'pronto'"),
    }))(),
    (async (): Promise<Cartao> => ({
      nome: "YouTube",
      to: "/admin/videos/youtube",
      numeros: [
        { rotulo: "Rascunhos", valor: await um("SELECT COUNT(*) AS n FROM video_longos WHERE status = 'aguardando'"), pendencia: true },
        { rotulo: "Prontos sem publicar", valor: await um("SELECT COUNT(*) AS n FROM video_longos WHERE status = 'pronto' AND youtube_status IS NULL") },
        { rotulo: "Publicados (30 d)", valor: await um("SELECT COUNT(*) AS n FROM video_longos WHERE youtube_status = 'publicado' AND created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY") },
      ],
      ultima: await ultima("SELECT MAX(created_at) AS t FROM video_longos WHERE status = 'pronto'"),
    }))(),
  ]);
  const nomes = ["Instagram", "TikTok", "Vídeos curtos", "YouTube"];
  const destinos = ["/admin/instagram", "/admin/tiktok", "/admin/videos", "/admin/videos/youtube"];
  return {
    cartoes: feitos.map((f, i) => (f.status === "fulfilled" ? { ok: true as const, ...f.value } : { ok: false as const, nome: nomes[i], to: destinos[i] })),
  };
}

const linkBtn = "inline-flex min-h-10 items-center justify-center gap-2 px-4 font-mono text-xs font-bold uppercase";

export default function AdminRedes({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <PageTitle>Visão geral</PageTitle>
      <div className="grid gap-4 md:grid-cols-2">
        {loaderData.cartoes.map((c) => {
          if (!c.ok) {
            return (
              <section key={c.nome} className="flex flex-col gap-3 border border-line bg-ink-2 p-5">
                <h2 className="font-display text-3xl uppercase leading-none text-paper">{c.nome}</h2>
                <p className="text-sm text-muted">Não deu para ler agora.</p>
                <Link to={c.to} className="font-mono text-xs font-bold text-acc">ABRIR {c.nome.toUpperCase()} →</Link>
              </section>
            );
          }
          const pend = c.numeros.filter((n) => n.pendencia).reduce((s, n) => s + n.valor, 0);
          return (
            <section key={c.nome} className={cx("flex flex-col gap-4 border border-line bg-ink-2 p-5", pend > 0 && "border-l-4 border-l-warn")}>
              <h2 className="font-display text-3xl uppercase leading-none text-paper">{c.nome}</h2>
              <dl className="grid grid-cols-3 gap-3">
                {c.numeros.map((n) => (
                  <div key={n.rotulo}>
                    <dt className="font-mono text-[10px] uppercase text-muted">{n.rotulo}</dt>
                    <dd className={cx("font-display text-3xl leading-none", n.pendencia && n.valor > 0 ? "text-warn" : "text-paper")}>{n.valor}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-muted">{c.ultima ? `Última publicação: ${when(c.ultima)}` : "Nada publicado ainda"}</p>
              <div>
                <Link to={c.to} className={cx(linkBtn, pend > 0 ? "bg-acc text-ink hover:bg-paper" : "border border-line-soft text-paper hover:border-acc hover:text-acc")}>
                  {pend > 0 ? `Resolver (${pend}) →` : `Abrir ${c.nome} →`}
                </Link>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
