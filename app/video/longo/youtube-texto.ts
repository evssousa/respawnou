// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Texto do YouTube do vídeo longo (docs/video-horizontal.md): títulos, descrição com capítulos, links das matérias, créditos e
// hashtags em minúsculas. Puro.
import type { RoteiroLongo } from "./roteiro-longo";

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

export function textoYoutube(r: RoteiroLongo, caps: { t: number; rotulo: string }[], o: { avisoVoz?: string; hashtags?: string[]; campanha?: string } = {}): { titulos: string[]; descricao: string } {
  const utm = `utm_source=youtube&utm_medium=video&utm_campaign=${o.campanha ?? `${r.tipo}-${r.edicao}`}`;
  const links = r.blocos.filter((b) => b.url).map((b) => `${r.tipo === "resumo" ? `#${b.posicao} ` : ""}${b.titulo_curto}: ${b.url}${b.url!.includes("?") ? "&" : "?"}${utm}`);
  const creditos = [...new Set(r.blocos.map((b) => b.materiais?.credito).filter(Boolean))];
  const linhas = [
    r.youtube.resumo,
    "",
    ...caps.map((c) => `${mmss(c.t)} ${c.rotulo}`),
    "",
    "Matérias citadas:",
    ...links,
    "",
    creditos.length ? `${creditos.join(" · ")} (material de divulgação, Steam).` : "",
    o.avisoVoz ?? "",
    (o.hashtags ?? []).map((h) => `#${h.replace(/^#/, "")}`.toLocaleLowerCase("pt-BR")).join(" "),
  ];
  return { titulos: r.youtube.titulos.map((t) => t.slice(0, 100)), descricao: linhas.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n").trim() };
}
