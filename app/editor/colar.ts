// Colar no editor visual: limpa o HTML (Word, Google Docs, sites), converte Markdown colado e links do YouTube.
// O esquema do ProseMirror descarta o resto (cores, fontes, tabelas). Plano: docs/editor-visual.md (ED10).
import { DOMINIOS } from "./config";

/** Limpa o HTML colado. Devolve o HTML limpo e quantas imagens foram ignoradas. */
export function limparHtml(html: string): { html: string; imagens: number } {
  if (typeof DOMParser === "undefined") return { html, imagens: 0 };
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("style, script, meta, link, title, o\\:p").forEach((n) => n.remove());
  // comentários (<!--StartFragment-->, condicionais do Word)
  const it = doc.createNodeIterator(doc.body, NodeFilter.SHOW_COMMENT);
  const comentarios: Node[] = [];
  for (let n = it.nextNode(); n; n = it.nextNode()) comentarios.push(n);
  comentarios.forEach((n) => n.parentNode?.removeChild(n));
  // imagens de fora não entram (só pelo botão IMAGEM); as do próprio editor vêm em figure[data-ev-imagem]
  let imagens = 0;
  doc.querySelectorAll("img").forEach((img) => {
    if (img.closest("[data-ev-imagem],[data-ev-video]")) return;
    imagens++;
    img.remove();
  });
  // rótulo "> LEIA TAMBÉM" do próprio site
  doc.querySelectorAll(".read-also > span").forEach((s) => s.remove());
  // citação: um texto só, sem <p> dentro (a citação do editor guarda texto direto, como o quote do site)
  doc.querySelectorAll("blockquote").forEach((bq) => {
    const ps = bq.querySelectorAll("p");
    if (!ps.length) return;
    const partes: Node[] = [];
    ps.forEach((p, i) => {
      if (i) partes.push(doc.createTextNode(" "));
      partes.push(...Array.from(p.childNodes));
    });
    bq.replaceChildren(...partes);
  });
  // links do próprio site viram caminho interno
  doc.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href") ?? "";
    try {
      const u = new URL(href);
      if (DOMINIOS.includes(u.hostname)) a.setAttribute("href", `${u.pathname}${u.search}${u.hash}` || "/");
    } catch {
      /* relativo ou inválido: o esquema decide */
    }
  });
  return { html: doc.body.innerHTML, imagens };
}

/** Texto colado parece Markdown (do Gemini, do modo texto)? */
export function pareceMarkdown(t: string) {
  return /\*\*[^*\n]+\*\*|\]\([^)\s]+\)|^#{2,3}\s|^[-*]\s|^>\s|^!\[|^@video\(/m.test(t);
}

/** Normaliza o endereço de um link: domínio do site vira caminho; http vira https. Devolve null se for perigoso. */
export function normalizarHref(entrada: string): { href: string; aviso?: string } | null {
  let h = entrada.trim();
  if (!h) return null;
  if (/^(javascript|data|vbscript|file):/i.test(h)) return null;
  if (h.startsWith("/")) return { href: h.replace(/ /g, "%20").replace(/\)/g, "%29") };
  let aviso: string | undefined;
  if (/^http:\/\//i.test(h)) {
    h = h.replace(/^http:/i, "https:");
    aviso = "Troquei http por https.";
  } else if (!/^https:\/\//i.test(h)) h = `https://${h}`;
  try {
    const u = new URL(h);
    if (DOMINIOS.includes(u.hostname)) return { href: `${u.pathname}${u.search}${u.hash}` || "/", aviso };
  } catch {
    return null;
  }
  return { href: h.replace(/ /g, "%20").replace(/\)/g, "%29"), aviso };
}
