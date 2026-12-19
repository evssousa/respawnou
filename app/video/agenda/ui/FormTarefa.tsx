// NÚCLEO: formulário de criar e editar uma tarefa da agenda (docs/agenda-videos-v2.md). Funciona sem JS (details + Form).
import { Form } from "react-router";
import { Button, Field, inputCls } from "~/components/admin-ui";
import { horaDeMinuto, type Tarefa } from "../tarefas";

export interface ErroForm { campo: string; erro: string; valores?: Record<string, string> }

const LINKS = [
  ["", "Nenhum"],
  ["/admin/videos", "Vídeos"],
  ["/admin/videos/youtube", "YouTube"],
  ["/admin/tiktok", "TikTok"],
  ["/admin/instagram", "Instagram"],
] as const;

const erroDe = (e: ErroForm | undefined, campo: string) => (e?.campo === campo ? <span className="text-sm text-warn">{e.erro}</span> : null);

/** `tarefa` = edição (com os valores dela); sem `tarefa` = nova tarefa no `dia`. `doCalendario`: só título, hora e nota. */
export function FormTarefa({ dia, voltar, tarefa, erro, onCancelar, alvo }: { dia: string; voltar: string; tarefa?: Tarefa; erro?: ErroForm; onCancelar?: () => void; alvo: string }) {
  const v = erro?.valores ?? {};
  const doCalendario = tarefa?.origem === "auto";
  const link = v.link ?? tarefa?.botao?.link ?? "";
  const conhecido = LINKS.some(([l]) => l === link);
  const aberto = !!erro && ["dia", "nota", "link", "repete", "repeteAte"].includes(erro.campo);
  return (
    <Form method="post" className="flex flex-col gap-3 border border-line bg-ink p-3">
      <input type="hidden" name="intent" value={tarefa ? "editar" : "criar"} />
      <input type="hidden" name="voltar" value={voltar} />
      <input type="hidden" name="alvo" value={alvo} />
      {tarefa && <input type="hidden" name="chave" value={tarefa.chave} />}
      {tarefa && <input type="hidden" name="diaOriginal" value={tarefa.diaOriginal} />}
      {tarefa?.id != null && <input type="hidden" name="id" value={tarefa.id} />}
      <div className="grid items-end gap-2 sm:grid-cols-[1fr_8rem_auto]">
        <Field label="Tarefa" hint={erroDe(erro, "titulo")}>
          <input name="titulo" required={!doCalendario} minLength={doCalendario ? undefined : 3} maxLength={160} defaultValue={v.titulo ?? tarefa?.titulo ?? ""} placeholder="Ex.: Gravar gameplay do Indiana Jones" className={inputCls} autoFocus={!!tarefa} />
        </Field>
        <Field label="Hora" hint={erroDe(erro, "minuto")}>
          <input type="time" name="hora" defaultValue={v.hora ?? (tarefa?.minuto != null ? horaDeMinuto(tarefa.minuto) : "")} className={`${inputCls} w-32`} />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" tone="primary" className="min-h-11">{tarefa ? "Salvar" : "Adicionar"}</Button>
          {onCancelar && <Button type="button" onClick={onCancelar} className="min-h-11">Cancelar</Button>}
        </div>
      </div>
      <details open={aberto} className="group">
        <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1 font-mono text-[11px] font-bold uppercase text-acc focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc">
          <span aria-hidden className="transition-transform group-open:rotate-90">▸</span> Mais opções
        </summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {!tarefa && (
            <Field label="Dia" hint={erroDe(erro, "dia")}>
              <input type="date" name="dia" defaultValue={v.dia ?? dia} className={inputCls} required />
            </Field>
          )}
          <Field label="Nota" hint={erroDe(erro, "nota")}>
            <textarea name="nota" rows={3} maxLength={2000} defaultValue={v.nota ?? tarefa?.nota ?? ""} className={inputCls} />
          </Field>
          {!doCalendario && (
            <>
              <Field label="Botão leva para" hint={erroDe(erro, "link")}>
                <select name="linkSel" defaultValue={conhecido ? link : "outro"} className={inputCls}>
                  {LINKS.map(([l, n]) => <option key={l} value={l}>{n}</option>)}
                  <option value="outro">Outro endereço…</option>
                </select>
                <input name="linkOutro" defaultValue={conhecido ? "" : link} placeholder="/admin/... ou https://..." className={`${inputCls} mt-1.5`} />
              </Field>
              <Field label="Repetir" hint={erroDe(erro, "repeteAte") ?? "Toda semana, no mesmo dia da semana."}>
                <select name="repete" defaultValue={v.repete ?? (tarefa?.repete ? "semanal" : "nao")} className={inputCls}>
                  <option value="nao">Não repetir</option>
                  <option value="semanal">Toda semana</option>
                </select>
                <input type="date" name="repeteAte" defaultValue={v.repeteAte ?? tarefa?.repeteAte ?? ""} aria-label="Repetir até (opcional)" className={`${inputCls} mt-1.5`} />
              </Field>
            </>
          )}
        </div>
      </details>
      {erro && !["titulo", "minuto", "dia", "nota", "link", "repete", "repeteAte"].includes(erro.campo) && <p className="text-sm text-warn">{erro.erro}</p>}
    </Form>
  );
}

export function BotaoNovaTarefa({ dia, voltar, erro }: { dia: string; voltar: string; erro?: ErroForm }) {
  return (
    <details open={!!erro} className="group">
      <summary className="flex min-h-11 w-full cursor-pointer list-none items-center justify-center border border-dashed border-line-soft font-mono text-xs font-bold uppercase text-body hover:border-acc hover:text-acc group-open:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-acc">
        + Nova tarefa neste dia
      </summary>
      <FormTarefa dia={dia} voltar={voltar} erro={erro} alvo="novo" />
    </details>
  );
}
