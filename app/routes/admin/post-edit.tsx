import { useState } from "react";
import { MARCA } from "~/marca";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/post-edit";
import { criarJobDoFormato } from "~/video/fila.server";
import { adminMeta, Button, Card, Field, inputCls, Notice, PageTitle, Pill, when } from "~/components/admin-ui";
import { requireAdmin } from "~/lib/admin/auth.server";
import { textToBlocks } from "~/lib/admin/body-text";
import { validarBlocos } from "~/editor/blocos";
import { Corpo } from "~/editor/Corpo";
import { palavrasDosBlocos } from "~/editor/converter";
import { deletePost, getPost, setPostStatus, toggleFeatured, updateDraftAddress, updatePost } from "~/lib/admin/data.server";
import { publish, rodarFilaSocial } from "~/lib/robot/robot.server";
import { criarCarrossel, enfileirar, gerarAgora } from "~/social/server/fila.server";
import { PLATFORMS, SECTIONS } from "~/lib/site";

export const meta = ({ loaderData }: Route.MetaArgs) => adminMeta(loaderData?.post.title ?? "Matéria");

export async function loader({ request, params }: Route.LoaderArgs) {
  await requireAdmin(request);
  const post = await getPost(Number(params.id));
  if (!post) throw data("Matéria não encontrada", { status: 404 });
  const msg = new URL(request.url).searchParams.get("ok");
  return { post, msg };
}

const MESSAGES: Record<string, string> = {
  criado: "Rascunho criado. Escreva o texto, envie a capa e clique em Salvar; depois, Publicar.",
  salvo: "Alterações salvas.",
  publicado: "Matéria publicada.",
  rascunho: "Matéria tirada do ar (voltou para rascunho).",
  arquivado: "Matéria arquivada (fora do ar).",
  destaque: "Destaque na home alterado.",
  refazendo: "O robô está reescrevendo a matéria em segundo plano (leva até ~1 min). Recarregue a página depois; o resultado aparece em Robô.",
};

export async function action({ request, params }: Route.ActionArgs) {
  await requireAdmin(request);
  const id = Number(params.id);
  const form = await request.formData();
  const intent = String(form.get("intent"));
  const back = (ok: string) => redirect(`/admin/materias/${id}?ok=${ok}`);

  // Matéria patrocinada: quem publica é o pagamento (docs/patrocinado.md, PT6).
  if (["publicar", "destaque", "video"].includes(intent)) {
    const atual = await getPost(id);
    if (atual?.sponsor_order_id) {
      return data({ errors: [`Matéria patrocinada: publica sozinha quando o pagamento do pedido #${atual.sponsor_order_id} for confirmado.`] }, { status: 400 });
    }
  }

  if (intent === "publicar") {
    const current = await getPost(id);
    const missing = [!current?.body.length && "o corpo", !current?.image_url && "a capa"].filter(Boolean);
    if (missing.length) return data({ errors: [`Antes de publicar, preencha ${missing.join(" e ")} e clique em Salvar.`] }, { status: 400 });
    const primeira = !current?.published_at;
    await setPostStatus(id, "published");
    // Instagram: publicar um rascunho pela primeira vez também entra na fila (a arte e o envio saem em segundo plano).
    if (primeira) void enfileirar(id).then(() => rodarFilaSocial());
    return back("publicado");
  }
  if (intent === "rascunho") return (await setPostStatus(id, "draft"), back("rascunho"));
  if (intent === "arquivar") return (await setPostStatus(id, "archived"), back("arquivado"));
  if (intent === "destaque") return (await toggleFeatured(id), back("destaque"));
  if (intent === "excluir") {
    if (!(await deletePost(id))) return data({ errors: ["Matéria no ar não pode ser excluída: tire do ar primeiro."] }, { status: 400 });
    return redirect("/admin/materias?ok=excluida");
  }
  if (intent === "video") {
    // Vídeo curto desta matéria: cria o job e o roteiro (Gemini); a revisão e a aprovação são em /admin/videos.
    const formato = String(form.get("formato") ?? "auto");
    try {
      const r = await criarJobDoFormato(id, ["auto", "avulso", "review-60", "top5"].includes(formato) ? formato : "auto");
      return redirect("erro" in r ? `/admin/videos?erro=${encodeURIComponent(r.erro)}` : "/admin/videos?ok=roteiro");
    } catch (e) {
      console.error("[video] criar vídeo da matéria:", e);
      return redirect(`/admin/videos?erro=${encodeURIComponent(`Não consegui criar o vídeo: ${String((e as Error)?.message ?? e).slice(0, 300)}`)}`);
    }
  }
  if (intent === "carrossel") {
    // Artigo, guia e review são evergreen: viram carrossel a qualquer hora. Gera a arte na hora (até 25 s) e abre o item no painel.
    const r = await criarCarrossel(id);
    if ("erro" in r) return redirect(`/admin/instagram?erro=${encodeURIComponent(r.erro)}`);
    const arte = gerarAgora(r.id);
    await Promise.race([arte, new Promise((ok) => setTimeout(ok, 25_000))]);
    arte.catch(() => undefined);
    return redirect(`/admin/instagram?ok=carrossel#item-${r.id}`);
  }
  if (intent === "quente") {
    // Notícia quente (VH13): vertical com trailer que sai SEM revisão (validação rígida e aprovação automática).
    const { marcarNoticiaQuente } = await import("~/video/longo/quente.server");
    const r = await marcarNoticiaQuente(id);
    return redirect("erro" in r ? `/admin/videos?erro=${encodeURIComponent(r.erro)}` : "/admin/videos?ok=quente");
  }
  if (intent === "refazer") {
    publish({ redoPostId: id }).catch((err) => console.error("[admin] refazer:", err));
    return back("refazendo");
  }

  // Salvar
  const title = String(form.get("title") ?? "").trim();
  // Editor visual manda o corpo pronto em bodyJson (validado aqui); o campo antigo "body" (texto) segue aceito.
  let body = textToBlocks(String(form.get("body") ?? ""));
  if (form.get("bodyJson") != null) {
    let v: ReturnType<typeof validarBlocos> = null;
    try {
      v = validarBlocos(JSON.parse(String(form.get("bodyJson"))));
    } catch {
      v = null;
    }
    if (!v) return data({ errors: ["Corpo inválido; recarregue a página."] }, { status: 400 });
    body = v;
  }
  const errors: string[] = [];
  if (title.length < 10) errors.push("Título curto demais.");
  if (!body.length) errors.push("O corpo está vazio.");
  if (errors.length) return data({ errors }, { status: 400 });
  const list = (name: string) => String(form.get(name) ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  await updatePost(id, {
    title,
    excerpt: String(form.get("excerpt") ?? "").trim(),
    metaDescription: String(form.get("metaDescription") ?? "").trim(),
    focusKeyword: String(form.get("focusKeyword") ?? "").trim(),
    tags: list("tags").slice(0, 8),
    platforms: form.getAll("platforms").map(String),
    imageUrl: String(form.get("imageUrl") ?? "").trim(),
    imageAlt: String(form.get("imageAlt") ?? "").trim(),
    imageCredit: String(form.get("imageCredit") ?? "").trim(),
    body,
    readMinutes: Math.max(2, Math.round(palavrasDosBlocos(body) / 200)),
  });
  if (form.get("section")) await updateDraftAddress(id, String(form.get("section")), title);
  return back("salvo");
}

function Counter({ value, min, max }: { value: string; min: number; max: number }) {
  const n = value.length;
  return <span className={n < min || n > max ? "text-warn" : "text-acc"}>{`${n} caracteres (ideal ${min}–${max})`}</span>;
}

export default function AdminPostEdit({ loaderData, actionData }: Route.ComponentProps) {
  const { post, msg } = loaderData;
  const busy = useNavigation().state !== "idle";
  const [title, setTitle] = useState(post.title);
  const [metaDesc, setMetaDesc] = useState(post.meta_description ?? "");
  const [cover, setCover] = useState(post.image_url ?? "");
  const [enviando, setEnviando] = useState(0);
  const url = `/${post.section}/${post.slug}`;
  // Nunca publicada: editoria e endereço ainda podem mudar.
  const neverPublished = !post.published_at;

  return (
    <>
      <PageTitle
        aside={
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <Pill status={post.status} />
            {post.featured ? <span className="text-acc">★ destaque</span> : null}
            {post.status === "published" ? (
              <a href={url} target="_blank" rel="noopener" className="text-acc underline">
                ver no site ↗
              </a>
            ) : (
              <a href={`${url}?previa=1`} target="_blank" rel="noopener" className="text-acc underline" title="Mostra a última versão salva, com o visual do site. Só você vê.">
                pré-visualizar ↗
              </a>
            )}
          </div>
        }
      >
        Editar matéria
      </PageTitle>
      <p className="font-mono text-xs text-muted">
        #{post.id} · {url} · publicada {when(post.published_at)} · atualizada {when(post.updated_at)} · {post.origin === "auto" ? "robô" : "manual"}
        {post.source_url && (
          <>
            {" "}
            · fonte:{" "}
            <a href={post.source_url} target="_blank" rel="noopener" className="underline">
              {post.source_name}
            </a>
          </>
        )}
      </p>

      {post.sponsor_order_id ? (
        <Notice tone="warn">
          Matéria patrocinada: publica sozinha quando o pagamento for confirmado.{" "}
          <Link to={`/admin/patrocinado/${post.sponsor_order_id}`} className="underline">
            Pedido #{post.sponsor_order_id} →
          </Link>
        </Notice>
      ) : null}
      {msg && MESSAGES[msg] && <Notice>{MESSAGES[msg]}</Notice>}
      {actionData?.errors && <Notice tone="warn">{actionData.errors.join(" ")}</Notice>}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Form method="post" className="flex flex-col gap-4">
          {neverPublished && (
            <Field label="Editoria" hint="Enquanto não for publicada, editoria e endereço acompanham o título.">
              <select name="section" defaultValue={post.section} className={inputCls}>
                {SECTIONS.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Título" hint={<Counter value={title} min={30} max={70} />}>
            <input name="title" value={title} onChange={(e) => setTitle(e.target.value)} required className={inputCls} />
          </Field>
          <Field label="Linha fina">
            <textarea name="excerpt" defaultValue={post.excerpt} rows={2} className={inputCls} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Palavra-chave">
              <input name="focusKeyword" defaultValue={post.focus_keyword ?? ""} className={inputCls} />
            </Field>
            <Field label="Tags" hint="separadas por vírgula">
              <input name="tags" defaultValue={post.tags.join(", ")} className={inputCls} />
            </Field>
          </div>
          <Field label="Descrição para o Google" hint={<Counter value={metaDesc} min={120} max={160} />}>
            <textarea name="metaDescription" value={metaDesc} onChange={(e) => setMetaDesc(e.target.value)} rows={2} className={inputCls} />
          </Field>
          <fieldset className="flex flex-wrap gap-4">
            <legend className="mb-1.5 font-mono text-xs font-bold uppercase text-body">Plataformas</legend>
            {PLATFORMS.map((p) => (
              <label key={p.slug} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="platforms" value={p.slug} defaultChecked={post.platforms.includes(p.slug)} className="accent-[var(--color-acc)]" />
                {p.label}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
            <Field label="Capa (endereço da imagem)" hint={<UploadButton label="Enviar capa do computador" name={title} onDone={(img) => setCover(img.src)} />}>
              <input name="imageUrl" value={cover} onChange={(e) => setCover(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Crédito da capa">
              <input name="imageCredit" defaultValue={post.image_credit ?? ""} className={inputCls} />
            </Field>
          </div>
          <Field label="Texto alternativo da capa">
            <input name="imageAlt" defaultValue={post.image_alt ?? ""} className={inputCls} />
          </Field>
          <Corpo key={post.updated_at ?? ""} inicial={post.body} nomeUpload={title} aoEnviando={setEnviando} />
          <div className="flex flex-wrap gap-2">
            <Button tone="primary" name="intent" value="salvar" disabled={busy || enviando > 0}>
              {enviando > 0 ? "Aguarde o envio da imagem" : busy ? "Salvando..." : "Salvar alterações"}
            </Button>
            <Link to="/admin/materias" className="inline-flex min-h-10 items-center px-4 font-mono text-xs font-bold uppercase text-muted hover:text-paper">
              Voltar
            </Link>
          </div>
        </Form>

        <aside className="flex flex-col gap-4">
          {cover && <img src={cover} alt="" className="w-full border border-line" />}
          <Card title="Ações">
            <Form method="post" className="flex flex-col gap-2">
              {post.status !== "published" && (
                <Button tone="primary" name="intent" value="publicar" disabled={busy}>
                  Publicar
                </Button>
              )}
              {post.status === "published" && (
                <Button name="intent" value="rascunho" disabled={busy}>
                  Tirar do ar (rascunho)
                </Button>
              )}
              {post.status === "published" && (
                <>
                  <select name="formato" defaultValue="auto" aria-label="Formato do vídeo" className="min-h-10 border border-line bg-ink px-2 text-xs text-paper">
                    <option value="auto">Formato: automático</option>
                    <option value="avulso">Formato: avulso</option>
                    <option value="review-60">Formato: Review em 60 s</option>
                    <option value="top5">Formato: Top 5</option>
                  </select>
                  <Button name="intent" value="video" disabled={busy}>
                    Fazer vídeo desta matéria
                  </Button>
                  {["artigos", "guias", "reviews"].includes(post.section) && (
                    <Button name="intent" value="carrossel" disabled={busy}>
                      Fazer carrossel do Instagram
                    </Button>
                  )}
                  {MARCA.video.quente.ligado && (
                    <Button
                      name="intent"
                      value="quente"
                      disabled={busy}
                      onClick={(e) => {
                        if (!confirm("Notícia quente: o vídeo vertical com o trailer da Steam sai SEM a sua revisão (o sistema confere números e rumor e aprova sozinho). Continuar?")) e.preventDefault();
                      }}
                    >
                      Notícia quente (sai sem revisão)
                    </Button>
                  )}
                </>
              )}
              <Button name="intent" value="destaque" disabled={busy}>
                {post.featured ? "Tirar destaque da home" : "Destacar na home"}
              </Button>
              {post.fromRobot && (
                <Button
                  name="intent"
                  value="refazer"
                  disabled={busy}
                  onClick={(e) => {
                    if (!confirm("Reescrever a matéria com o robô? O texto atual (e suas edições) será substituído.")) e.preventDefault();
                  }}
                >
                  Refazer com o robô
                </Button>
              )}
              {post.status !== "published" && (
                <Button
                  tone="danger"
                  name="intent"
                  value="excluir"
                  disabled={busy}
                  onClick={(e) => {
                    if (!confirm("Excluir de vez? Não dá para desfazer.")) e.preventDefault();
                  }}
                >
                  Excluir de vez
                </Button>
              )}
              {post.status !== "archived" && (
                <Button
                  tone="danger"
                  name="intent"
                  value="arquivar"
                  disabled={busy}
                  onClick={(e) => {
                    if (!confirm("Arquivar? A matéria sai do ar (dá para publicar de novo depois).")) e.preventDefault();
                  }}
                >
                  Arquivar
                </Button>
              )}
            </Form>
          </Card>
        </aside>
      </div>
    </>
  );
}

/** Botão que envia uma imagem do computador para /admin/upload e devolve o endereço gravado. */
function UploadButton({ label, name, onDone }: { label: string; name: string; onDone: (img: { src: string; width: number; height: number }) => void }) {
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] font-bold text-acc underline">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
        className="sr-only"
        disabled={state.busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setState({ busy: true });
          const body = new FormData();
          body.append("file", file);
          body.append("name", name);
          try {
            const res = await fetch("/admin/upload", { method: "POST", body });
            const json = (await res.json()) as { src?: string; width?: number; height?: number; error?: string };
            if (!res.ok || !json.src) throw new Error(json.error ?? `erro ${res.status}`);
            onDone({ src: json.src, width: json.width ?? 0, height: json.height ?? 0 });
            setState({ busy: false });
          } catch (err) {
            setState({ busy: false, error: err instanceof Error ? err.message : "falhou" });
          }
        }}
      />
      {state.busy ? "Enviando..." : label}
      {state.error && <span className="text-warn no-underline">({state.error})</span>}
    </label>
  );
}
