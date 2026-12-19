// Agenda de vídeos (/admin/videos/agenda): a semana do dono, dia a dia (docs/agenda-videos-v2.md). Ele cria, move, edita e marca tarefas.
import { Link, redirect, useActionData } from "react-router";
import type { Route } from "./+types/videos-agenda";
import { adminMeta, Card, Notice, PageTitle } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { carregarAgenda } from "~/video/agenda/agenda.server";
import { diaValido, validarTarefa, type EntradaTarefa } from "~/video/agenda/tarefas";
import { ajustar, apagarTarefa, concluirManual, criarTarefa, editarTarefa, moverManual, restaurar } from "~/video/agenda/tarefas.server";
import { linhaSozinho } from "~/video/agenda/textos";
import { somarDias } from "~/video/longo/calendario";
import { diaCurto, nomeCurto, nomeDoDia } from "~/video/agenda/ui/datas";
import { FaixaSemana } from "~/video/agenda/ui/FaixaSemana";
import { BotaoNovaTarefa, type ErroForm } from "~/video/agenda/ui/FormTarefa";
import { TarefaLinha } from "~/video/agenda/ui/TarefaLinha";

export const meta = () => adminMeta("Agenda de vídeos");

export async function loader({ request }: Route.LoaderArgs) {
  await requireAdmin(request);
  const url = new URL(request.url);
  return { agenda: await carregarAgenda(url.searchParams.get("dia") ?? undefined), ok: url.searchParams.get("ok"), erro: url.searchParams.get("erro") };
}

const txt = (f: FormData, n: string) => String(f.get(n) ?? "");

export async function action({ request }: Route.ActionArgs) {
  await requireAdmin(request);
  const f = await request.formData();
  const intent = txt(f, "intent");
  const chave = txt(f, "chave");
  const diaOriginal = txt(f, "diaOriginal");
  const id = Number(f.get("id"));
  const viaFetcher = f.get("fetcher") === "1";
  const voltar = diaValido(txt(f, "voltar")) ? txt(f, "voltar") : "";
  const ir = (q: string, dia = voltar) => redirect(`/admin/videos/agenda?${dia ? `dia=${dia}&` : ""}${q}`);
  const ok = (t: string, dia?: string) => (viaFetcher ? { ok: true } : ir(`ok=${encodeURIComponent(t)}`, dia));
  const erroGeral = (t: string) => (viaFetcher ? { erro: t } : ir(`erro=${encodeURIComponent(t)}`));
  const manual = chave.startsWith("manual:") || (!chave && id > 0);
  const manualId = chave.startsWith("manual:") ? Number(chave.slice(7)) : id;

  const entrada = (): EntradaTarefa => {
    const sel = txt(f, "linkSel");
    return {
      titulo: txt(f, "titulo"), nota: txt(f, "nota"), dia: txt(f, "dia"), minuto: txt(f, "hora"),
      link: sel === "outro" ? txt(f, "linkOutro") : sel || txt(f, "linkOutro"), repete: txt(f, "repete"), repeteAte: txt(f, "repeteAte"),
    };
  };
  const invalido = (campo: string, erro: string, alvo: string) => ({ alvo, campo, erro, valores: Object.fromEntries(["titulo", "nota", "dia", "hora", "repete", "repeteAte"].map((k) => [k, txt(f, k)] as const).concat([["link", entrada().link ?? ""]])) });

  try {
    if (intent === "criar") {
      const v = validarTarefa(entrada(), { origem: "manual" });
      if (!v.ok) return invalido(v.campo, v.erro, "novo");
      await criarTarefa(v.valor);
      return ok("Tarefa criada.", v.valor.dia ?? voltar);
    }
    if (intent === "editar") {
      if (id > 0) {
        const v = validarTarefa(entrada(), { origem: "manual" });
        if (!v.ok) return invalido(v.campo, v.erro, chave);
        await editarTarefa(id, { ...v.valor, dia: null });
      } else {
        const v = validarTarefa({ ...entrada(), dia: "" }, { origem: "auto", diaOriginal });
        if (!v.ok) return invalido(v.campo, v.erro, chave);
        await ajustar(chave, diaOriginal, { titulo: v.valor.titulo, nota: v.valor.nota, minuto: v.valor.minuto });
      }
      return ok("Tarefa salva.");
    }
    if (intent === "mover") {
      const dia = txt(f, "dia");
      const v = validarTarefa({ dia, minuto: txt(f, "hora") }, { origem: "auto", diaOriginal: diaValido(diaOriginal) ? diaOriginal : dia });
      if (!v.ok) return erroGeral(v.erro);
      if (manual && !chave.startsWith("rep:")) await moverManual(manualId, dia, v.valor.minuto);
      else await ajustar(chave, diaOriginal, { dia, ...(v.valor.minuto != null ? { minuto: v.valor.minuto } : {}) });
      return ok("Tarefa movida.", dia);
    }
    if (intent === "concluir" || intent === "reabrir") {
      const feito = intent === "concluir";
      if (chave.startsWith("manual:")) await concluirManual(manualId, feito);
      else if (chave && diaValido(diaOriginal)) await ajustar(chave, diaOriginal, { feito });
      return ok(feito ? "Marcada como feita." : "Marcação desfeita.");
    }
    if (intent === "apagar" && manualId > 0) {
      await apagarTarefa(manualId);
      return ok("Tarefa apagada.");
    }
    if (intent === "esconder" && chave && diaValido(diaOriginal)) {
      await ajustar(chave, diaOriginal, { escondida: true });
      return ok("Tarefa escondida desta semana.");
    }
    if (intent === "restaurar" && chave) {
      await restaurar(chave);
      return ok("Voltou ao original.");
    }
  } catch (e) {
    return erroGeral(`Não deu para salvar: ${String((e as Error)?.message ?? e).slice(0, 160)}`);
  }
  return erroGeral("Ação desconhecida. Se acabou de publicar uma versão nova, espere o deploy terminar e recarregue a página.");
}

export default function AgendaVideos({ loaderData: { agenda, ok, erro } }: Route.ComponentProps) {
  const feito = useActionData<typeof action>() as ({ alvo: string; campo: string; erro: string; valores: Record<string, string> } & { ok?: boolean }) | undefined;
  const erroForm = (alvo: string): ErroForm | undefined => (feito && "alvo" in feito && feito.alvo === alvo ? { campo: feito.campo, erro: feito.erro, valores: feito.valores } : undefined);
  const { diaAberto, hojeDia, diasDaSemana, porDia, atrasadas, sozinho } = agenda;
  const tarefas = porDia[diaAberto] ?? [];
  const feitas = tarefas.filter((t) => t.situacao === "feita").length;
  const aberto = diaAberto === hojeDia;
  const domingo = diasDaSemana[0];
  const semanaAtual = diasDaSemana.includes(hojeDia);
  return (
    <>
      <PageTitle
        aside={
          <div className="flex items-center gap-1 font-mono text-sm">
            <Link to={`/admin/videos/agenda?dia=${somarDias(domingo, -7)}`} aria-label="Semana anterior" className="flex h-11 w-11 items-center justify-center text-body hover:text-acc focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc">‹</Link>
            <span className="text-xs text-muted">{diaCurto(domingo)} a {diaCurto(diasDaSemana[6])}</span>
            <Link to={`/admin/videos/agenda?dia=${somarDias(domingo, 7)}`} aria-label="Semana seguinte" className="flex h-11 w-11 items-center justify-center text-body hover:text-acc focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc">›</Link>
            {!semanaAtual && <Link to="/admin/videos/agenda" className="inline-flex min-h-9 items-center border border-acc/40 bg-acc/10 px-3 text-xs font-bold uppercase text-acc hover:bg-acc hover:text-ink">Hoje</Link>}
          </div>
        }
      >
        Agenda de vídeos
      </PageTitle>
      {ok && <Notice>{ok}</Notice>}
      {erro && <Notice tone="warn">{erro}</Notice>}
      {!agenda.calendarioLigado && <Notice tone="warn">Calendário automático desligado em marca.ts: só aparecem as suas tarefas.</Notice>}
      <FaixaSemana dias={diasDaSemana} porDia={porDia} aberto={diaAberto} hoje={hojeDia} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="border border-line bg-ink-2 p-4">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <h2 className={`font-display text-3xl uppercase leading-none ${aberto ? "text-acc" : "text-paper"}`}>{nomeDoDia(diaAberto)} {diaCurto(diaAberto)}</h2>
            <span className="font-mono text-[11px] uppercase text-muted">{tarefas.length} {tarefas.length === 1 ? "tarefa" : "tarefas"} · {feitas} {feitas === 1 ? "feita" : "feitas"}</span>
          </div>
          {tarefas.length ? (
            <ul className="divide-y divide-line">{tarefas.map((t) => <TarefaLinha key={t.chave} t={t} diasDaSemana={diasDaSemana} voltar={diaAberto} erro={erroForm(t.chave)} />)}</ul>
          ) : (
            <p className="py-4 text-sm text-muted">Dia livre. Nada do calendário pede você neste dia.</p>
          )}
          <div className="mt-3"><BotaoNovaTarefa dia={diaAberto} voltar={diaAberto} erro={erroForm("novo")} /></div>
        </section>
        <div className="flex flex-col gap-4">
          {atrasadas.length > 0 && (
            <Card title={`Ficou para trás (${atrasadas.length})`}>
              <ul className="flex flex-col gap-2">
                {atrasadas.map((t) => (
                  <li key={t.chave} className="flex items-start gap-2 text-sm">
                    <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-warn" />
                    <span className="min-w-0 flex-1"><span className="font-mono text-xs text-muted">{nomeCurto(t.dia)} {t.dia.slice(8)} · </span><span className="text-paper">{t.titulo}</span></span>
                    <Link to={`/admin/videos/agenda?dia=${t.dia}`} className="shrink-0 font-mono text-xs font-bold text-acc">ABRIR →</Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Sai sozinho">
            {sozinho.length ? (
              <ul className="flex flex-col gap-1.5 text-sm text-muted">
                {sozinho.map((i) => (
                  <li key={i.chave} className="flex gap-2">
                    <span className="w-16 shrink-0 font-mono text-xs">{nomeCurto(i.dia)} {String(i.hora).padStart(2, "0")}:00</span>
                    <span className="min-w-0 flex-1">{linhaSozinho(i)}</span>
                    {i.situacao === "feito" && <span className="text-acc">✓</span>}
                    {i.situacao === "falhou" && <span className="text-warn">falhou</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nada automático nesta semana.</p>
            )}
            <p className="mt-3 text-xs text-muted">Horários de Brasília. O calendário vem de app/marca.ts.</p>
          </Card>
        </div>
      </div>
    </>
  );
}
