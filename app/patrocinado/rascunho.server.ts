// Rascunho automático da matéria a cada envio do cliente (docs/patrocinado.md, PT6). O dono pode editar no editor que
// já existe (/admin/materias/:id) e ver a prévia; quem publica é o pagamento (publicar.server.ts).
import { freeSlug } from "~/lib/admin/data.server";
import type { Block } from "~/lib/types";
import { urlAdmin } from "./arquivos.server";
import { AUTOR, ROTA_TERMOS, SECAO_DESTINO, TAG } from "./config";
import { exec, query } from "./db";
import { contarPalavras } from "./precos";
import type { Pedido } from "./tipos";

/** Texto do cliente → parágrafos, links e imagens no formato do corpo das matérias. */
export function montarCorpo(p: Pedido, src: (file: string) => string): Block[] {
  const paragrafos = (p.bodyText ?? "")
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((t) => t.replace(/\s*\n\s*/g, " ").replace(/\[|\]/g, "").trim())
    .filter(Boolean);

  const sobra: string[] = [];
  for (const l of p.links) {
    const label = l.label.trim() || new URL(l.url).hostname.replace(/^www\./, "");
    const i = paragrafos.findIndex((t) => t.includes(label));
    if (i >= 0 && l.label.trim()) paragrafos[i] = paragrafos[i].replace(label, `[${label}](${l.url})`);
    else sobra.push(`[${label}](${l.url})`);
  }

  const extras = p.images.slice(1);
  const posicoes = [2, 4, 6];
  const corpo: Block[] = [];
  let usadas = 0;
  paragrafos.forEach((t, i) => {
    corpo.push({ type: "p", text: t });
    if (posicoes.includes(i + 1) && usadas < extras.length) corpo.push(img(p, extras[usadas++], src));
  });
  extras.slice(usadas).forEach((x) => corpo.push(img(p, x, src)));
  if (sobra.length) corpo.push({ type: "p", text: `Saiba mais: ${sobra.join(" · ")}` });
  corpo.push({ type: "p", text: `Este conteúdo é publicidade de ${p.advertiser ?? "um parceiro"}. [Saiba como funciona](${ROTA_TERMOS}).` });
  return corpo;
}

function img(p: Pedido, x: Pedido["images"][number], src: (file: string) => string): Block {
  return { type: "img", src: src(x.file), alt: p.title ?? "", width: x.w, height: x.h, credit: x.credit || undefined };
}

const resumo = (texto: string) => {
  const t = texto.replace(/\s+/g, " ").trim();
  const frase = t.match(/^.{40,}?[.!?](\s|$)/)?.[0]?.trim() ?? t;
  return frase.length > 160 ? `${frase.slice(0, 157).replace(/\s+\S*$/, "")}…` : frase;
};

/** Cria (1º envio) ou atualiza (ajustes) o rascunho. Só mexe em post que ainda não foi publicado. */
export async function montarRascunho(p: Pedido) {
  if (!p.title || !p.bodyText) return;
  const corpo = montarCorpo(p, (f) => urlAdmin(p.id, f));
  const capa = p.images[0];
  const excerpt = resumo(p.bodyText);
  const minutos = Math.max(1, Math.round(contarPalavras(p.bodyText) / 200));
  const valores = [
    p.title,
    excerpt,
    excerpt,
    JSON.stringify(corpo),
    capa ? urlAdmin(p.id, capa.file) : null,
    p.title,
    capa?.credit || null,
    minutos,
    p.advertiser,
  ];

  if (p.postId) {
    const [post] = await query<{ status: string; published_at: string | null }>("SELECT status, published_at FROM posts WHERE id = ?", [p.postId]);
    if (post && !post.published_at) {
      const slug = await freeSlug(SECAO_DESTINO, p.title, p.postId);
      await exec(
        `UPDATE posts SET title = ?, excerpt = ?, meta_description = ?, body = ?, image_url = ?, image_alt = ?, image_credit = ?, read_minutes = ?,
           sponsor_name = ?, slug = ? WHERE id = ? AND published_at IS NULL`,
        [...valores, slug, p.postId],
      );
      return;
    }
    if (post) return; // já publicado: não mexe
  }

  const slug = await freeSlug(SECAO_DESTINO, p.title);
  const { insertId } = await exec(
    `INSERT INTO posts (section, slug, status, origin, title, excerpt, meta_description, tags, platforms, author, read_minutes, art, body,
       image_url, image_alt, image_credit, tag, sponsor_order_id, sponsor_name)
     VALUES (?, ?, 'draft', 'manual', ?, ?, ?, '[]', '[]', ?, ?, 'a', ?, ?, ?, ?, ?, ?, ?)`,
    [SECAO_DESTINO, slug, p.title, excerpt, excerpt, AUTOR, minutos, JSON.stringify(corpo), valores[4], p.title, capa?.credit || null, TAG, p.id, p.advertiser],
  );
  await exec("UPDATE sponsored_orders SET post_id = ? WHERE id = ?", [insertId, p.id]);
}

/** Recusa/cancelamento: apaga o rascunho (nunca uma matéria que já foi ao ar). */
export async function apagarRascunho(p: Pedido) {
  if (p.postId) await exec("DELETE FROM posts WHERE id = ? AND sponsor_order_id = ? AND published_at IS NULL", [p.postId, p.id]);
}
