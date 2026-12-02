// Rascunho automático da matéria a cada envio do cliente (docs/patrocinado.md, PT6). O dono pode editar no editor que
// já existe (/admin/materias/:id) e ver a prévia; quem publica é o pagamento (publicar.server.ts).
import { freeSlug } from "~/lib/admin/data.server";
import type { Block } from "~/lib/types";
import { urlAdmin } from "./arquivos.server";
import { AUTOR, EDITORIAS, PLATAFORMAS_VITRINE, ROTA_TERMOS, SECAO_DESTINO, SECAO_VITRINE, TAG } from "./config";
import { exec, query } from "./db";
import { idDaImagem, textoParaBlocos } from "./formato";
import { contarPalavras } from "./precos";
import type { Pedido } from "./tipos";
import { youtubeId } from "./vitrine";

/** Vitrine só para o pacote "vitrine" (e ele só vai para lá); os outros usam a editoria escolhida. */
export const secaoDo = (p: Pedido) => (p.package === "vitrine" ? SECAO_VITRINE : EDITORIAS.some((e) => e.slug === p.section) ? p.section! : SECAO_DESTINO);

/** Plataformas do site (posts.platforms) a partir da ficha; navegador e Roblox não têm plataforma no site. */
const plataformasDoSite = (p: Pedido) => [
  ...new Set((p.game?.plataformas ?? []).map((id) => PLATAFORMAS_VITRINE.find((x) => x.id === id)?.postPlataforma).filter((x): x is string => !!x)),
];

/** Põe [texto](url) na 1ª ocorrência do texto do link (parágrafo, lista ou citação). Devolve se achou. */
function ligar(corpo: Block[], label: string, url: string): boolean {
  for (const b of corpo) {
    if ((b.type === "p" || b.type === "quote") && b.text.includes(label)) {
      b.text = b.text.replace(label, `[${label}](${url})`);
      return true;
    }
    if (b.type === "ul") {
      const i = b.items.findIndex((t) => t.includes(label));
      if (i >= 0) {
        b.items[i] = b.items[i].replace(label, `[${label}](${url})`);
        return true;
      }
    }
  }
  return false;
}

/** Texto do cliente → blocos do corpo (formatação, imagens no lugar marcado, links e aviso de publicidade). */
export function montarCorpo(p: Pedido, src: (file: string) => string): Block[] {
  const imagem = (id: string): Block | null => {
    const x = p.images.find((i) => idDaImagem(i.file) === id);
    return x ? { type: "img", src: src(x.file), alt: p.title ?? "", width: x.w, height: x.h, credit: x.credit || undefined } : null;
  };
  const corpo = textoParaBlocos(p.bodyText ?? "", p.images.map((i) => idDaImagem(i.file)), imagem);

  const sobra: string[] = [];
  for (const l of p.links) {
    const label = l.label.trim();
    if (!(label && ligar(corpo, label, l.url))) sobra.push(`[${label || new URL(l.url).hostname.replace(/^www\./, "")}](${l.url})`);
  }
  if (sobra.length) corpo.push({ type: "p", text: `Saiba mais: ${sobra.join(" · ")}` });
  // Vídeo do YouTube (trailer ou gameplay): entra depois do 1º parágrafo.
  const yt = p.videoUrl ? youtubeId(p.videoUrl) : null;
  if (yt) {
    const i = corpo.findIndex((b) => b.type === "p");
    corpo.splice(i >= 0 ? i + 1 : 0, 0, { type: "video", youtubeId: yt, title: p.title ?? p.game?.nome ?? "Vídeo" });
  }
  corpo.push({ type: "p", text: `Este conteúdo é publicidade de ${p.advertiser ?? "um parceiro"}. [Saiba como funciona](${ROTA_TERMOS}).` });
  return corpo;
}

const resumo = (texto: string) => {
  const t = texto
    .split(/\n\s*\n/)
    .map((c) => c.trim())
    .find((c) => c && !/^(#|>|-|\*\s|\[imagem)/i.test(c))
    ?.replace(/\*+/g, "")
    .replace(/\s+/g, " ") ?? "";
  const frase = t.match(/^.{40,}?[.!?](\s|$)/)?.[0]?.trim() ?? t;
  return frase.length > 160 ? `${frase.slice(0, 157).replace(/\s+\S*$/, "")}…` : frase;
};

/** Cria (1º envio) ou atualiza (ajustes) o rascunho. Só mexe em post que ainda não foi publicado. */
export async function montarRascunho(p: Pedido) {
  if (!p.title || !p.bodyText) return;
  const secao = secaoDo(p);
  const corpo = montarCorpo(p, (f) => urlAdmin(p.id, f));
  const capa = p.images[0];
  const resumido = resumo(p.bodyText);
  // Na Vitrine o resumo começa pelo nome do jogo se o 1º parágrafo não o citar.
  const excerpt = p.game && !resumido.toLowerCase().includes(p.game.nome.toLowerCase()) ? `${p.game.nome}: ${resumido}`.slice(0, 200) : resumido;
  const meta = p.game ? JSON.stringify({ jogo: p.game }) : null;
  const plataformas = JSON.stringify(plataformasDoSite(p));
  const minutos = Math.max(1, Math.round(contarPalavras(p.bodyText) / 200));
  const capaUrl = capa ? urlAdmin(p.id, capa.file) : null;

  if (p.postId) {
    const [post] = await query<{ published_at: string | null }>("SELECT published_at FROM posts WHERE id = ?", [p.postId]);
    if (post && !post.published_at) {
      const slug = await freeSlug(secao, p.title, p.postId);
      await exec(
        `UPDATE posts SET section = ?, slug = ?, title = ?, excerpt = ?, meta_description = ?, body = ?, image_url = ?, image_alt = ?, image_credit = ?,
           read_minutes = ?, sponsor_name = ?, platforms = ?, sponsor_meta = ? WHERE id = ? AND published_at IS NULL`,
        [secao, slug, p.title, excerpt, excerpt, JSON.stringify(corpo), capaUrl, p.title, capa?.credit || null, minutos, p.advertiser, plataformas, meta, p.postId],
      );
      return;
    }
    if (post) return; // já publicado: não mexe
  }

  const slug = await freeSlug(secao, p.title);
  const { insertId } = await exec(
    `INSERT INTO posts (section, slug, status, origin, title, excerpt, meta_description, tags, platforms, author, read_minutes, art, body,
       image_url, image_alt, image_credit, tag, sponsor_order_id, sponsor_name, sponsor_meta)
     VALUES (?, ?, 'draft', 'manual', ?, ?, ?, '[]', ?, ?, ?, 'a', ?, ?, ?, ?, ?, ?, ?, ?)`,
    [secao, slug, p.title, excerpt, excerpt, plataformas, AUTOR, minutos, JSON.stringify(corpo), capaUrl, p.title, capa?.credit || null, TAG, p.id, p.advertiser, meta],
  );
  await exec("UPDATE sponsored_orders SET post_id = ? WHERE id = ?", [insertId, p.id]);
}

/** Recusa/cancelamento: apaga o rascunho (nunca uma matéria que já foi ao ar). */
export async function apagarRascunho(p: Pedido) {
  if (p.postId) await exec("DELETE FROM posts WHERE id = ? AND sponsor_order_id = ? AND published_at IS NULL", [p.postId, p.id]);
}
