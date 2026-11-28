// Pré-checagem com regras fixas (etapa 1). O resultado é só para o dono; o cliente só é barrado no que o pacote não
// permite (validarEnvio). Etapa 2 acrescenta a checagem com o Gemini (docs/patrocinado.md, PT18).
import { ENCURTADORES, LISTA_RECUSA, PACOTES } from "./config";
import { contarPalavras } from "./precos";
import type { ItemChecagem, LinkPedido, Pacote } from "./tipos";

export interface Conteudo {
  pacote: Pacote;
  titulo: string;
  texto: string;
  links: LinkPedido[];
  imagens: number;
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Termos da lista de recusa encontrados no texto (palavra inteira; "x*" = começa com x). */
export function termosRecusados(texto: string): string[] {
  const t = ` ${norm(texto)} `;
  return LISTA_RECUSA.filter((termo) => {
    const prefixo = termo.endsWith("*");
    const base = escapar(prefixo ? termo.slice(0, -1) : termo);
    return new RegExp(`(^|[^a-z0-9])${base}${prefixo ? "" : "(?![a-z0-9])"}`).test(t);
  }).map((x) => x.replace(/\*$/, ""));
}

function dominio(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

/** Erros que o cliente vê (o que o pacote não permite). Vazio = pode enviar. */
export function validarEnvio(c: Conteudo): string[] {
  const p = PACOTES[c.pacote];
  const erros: string[] = [];
  const n = contarPalavras(c.texto);
  if (c.titulo.trim().length < 10) erros.push("O título precisa de pelo menos 10 caracteres.");
  if (c.titulo.trim().length > 90) erros.push("O título pode ter até 90 caracteres.");
  if (n < p.minPalavras) erros.push(`O texto tem ${n} palavras; o mínimo da ${p.nome.toLowerCase()} é ${p.minPalavras}.`);
  if (n > p.maxPalavras) erros.push(`O texto tem ${n} palavras; o limite da ${p.nome.toLowerCase()} é ${p.maxPalavras}.`);
  if (c.links.length > p.maxLinks) erros.push(`A ${p.nome.toLowerCase()} aceita até ${p.maxLinks} link(s).`);
  for (const l of c.links) if (!/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(l.url)) erros.push(`O link "${l.url}" precisa começar com https://.`);
  if (c.imagens < p.minImagens) erros.push(`Envie pelo menos ${p.minImagens} imagem (a 1ª vira a capa).`);
  if (c.imagens > p.maxImagens) erros.push(`A ${p.nome.toLowerCase()} aceita até ${p.maxImagens} imagem(ns).`);
  if (/<[a-z][^>]*>/i.test(c.texto)) erros.push("Não cole HTML no texto: só o texto, com parágrafos separados por uma linha em branco.");
  return erros;
}

/** Checagem completa, só para o dono. */
export function checar(c: Conteudo): ItemChecagem[] {
  const p = PACOTES[c.pacote];
  const itens: ItemChecagem[] = [];
  const n = contarPalavras(c.texto);
  const tudo = `${c.titulo}\n${c.texto}\n${c.links.map((l) => `${l.label} ${l.url}`).join("\n")}`;

  if (n < p.minPalavras || n > p.maxPalavras) itens.push({ level: "bloqueio", code: "palavras", msg: `${n} palavras (pacote: ${p.minPalavras} a ${p.maxPalavras}).` });
  if (c.links.length > p.maxLinks) itens.push({ level: "bloqueio", code: "links", msg: `${c.links.length} links (pacote: até ${p.maxLinks}).` });
  if (c.imagens < p.minImagens || c.imagens > p.maxImagens) itens.push({ level: "bloqueio", code: "imagens", msg: `${c.imagens} imagem(ns) (pacote: ${p.minImagens} a ${p.maxImagens}).` });
  for (const l of c.links) if (!l.url.toLowerCase().startsWith("https://")) itens.push({ level: "bloqueio", code: "https", msg: `Link sem https: ${l.url}` });

  const recusados = termosRecusados(tudo);
  if (recusados.length) itens.push({ level: "bloqueio", code: "lista", msg: `Lista de recusa: ${recusados.join(", ")}.` });

  const porDominio = new Map<string, number>();
  for (const l of c.links) {
    const d = dominio(l.url);
    porDominio.set(d, (porDominio.get(d) ?? 0) + 1);
    if (ENCURTADORES.includes(d)) itens.push({ level: "alerta", code: "encurtador", msg: `Link encurtado: ${l.url}` });
    const rd = termosRecusados(d.replace(/[.-]/g, " "));
    if (rd.length) itens.push({ level: "alerta", code: "dominio", msg: `Domínio com termo da lista (${rd.join(", ")}): ${d}` });
  }
  for (const [d, k] of porDominio) if (d && k > 2) itens.push({ level: "bloqueio", code: "dominio_repetido", msg: `${k} links para ${d}.` });

  const letras = c.titulo.replace(/[^\p{L}]/gu, "");
  if (letras.length >= 6 && letras.replace(/[^\p{Lu}]/gu, "").length / letras.length > 0.5) itens.push({ level: "alerta", code: "caixa_alta", msg: "Título com muita letra maiúscula." });
  if ((c.texto.match(/!/g) ?? []).length > 3) itens.push({ level: "alerta", code: "exclamacao", msg: "Muitos pontos de exclamação." });
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(c.texto)) itens.push({ level: "alerta", code: "email", msg: "O texto tem um e-mail." });
  if (/(\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}/.test(c.texto.replace(/\b(19|20)\d{2}\b/g, ""))) itens.push({ level: "alerta", code: "telefone", msg: "O texto parece ter um telefone." });

  if (!itens.some((i) => i.level === "bloqueio")) itens.unshift({ level: "ok", code: "pacote", msg: "Dentro do pacote." });
  return itens;
}
