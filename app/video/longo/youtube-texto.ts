// NÚCLEO (copiar igual para outro site; o que é do site fica em app/marca.ts)
// Pacote de texto do YouTube do vídeo longo (docs/video-horizontal.md, VH9): títulos, descrição com capítulos, links das
// matérias com UTM, créditos de cada trailer, aviso da voz, hashtags e tags. Puro.
import type { BlocoLongo, RoteiroLongo } from "./roteiro-longo";

export type Capitulo = { t: number; rotulo: string };

/** Regras do YouTube para os capítulos aparecerem: o 1º em 0:00, no mínimo 3 e cada um com pelo menos 10 s. */
export const REGRA_CAPITULOS = { minSegundos: 10, minQuantidade: 3, maxRotulo: 90 };

export const mmss = (t: number) => {
  const s = Math.max(0, Math.floor(t));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/**
 * Capítulos que o YouTube aceita (em segundos inteiros, como saem na descrição): ordena, põe o 1º em 0, junta no anterior
 * o capítulo com menos de 10 s (se o 1º for curto, ele engole o seguinte) e devolve [] quando não sobram 3.
 */
export function capitulosYoutube(caps: Capitulo[], total: number): Capitulo[] {
  const { minSegundos, minQuantidade, maxRotulo } = REGRA_CAPITULOS;
  const out: Capitulo[] = [];
  for (const c of [...caps].filter((c) => Number.isFinite(c.t) && c.t >= 0 && c.t < total).sort((a, b) => a.t - b.t)) {
    const t = out.length ? Math.floor(c.t) : 0;
    const rotulo = c.rotulo.replace(/\s+/g, " ").trim().slice(0, maxRotulo);
    if (!rotulo) continue;
    if (out.length && t <= out[out.length - 1].t) continue; // mesmo segundo: fica o 1º
    out.push({ t, rotulo });
  }
  const dur = (i: number) => (out[i + 1]?.t ?? Math.floor(total)) - out[i].t;
  for (let i = 0; i < out.length; ) {
    if (dur(i) >= minSegundos) {
      i++;
      continue;
    }
    if (i > 0) out.splice(i, 1); // curto: o tempo dele fica com o anterior
    else if (out.length > 1) out.splice(1, 1); // abertura curta: engole o 2º
    else break;
  }
  return out.length >= minQuantidade && out.every((_, i) => dur(i) >= minSegundos) ? out : [];
}

/** Título com a edição: "<título> | Resumo da semana #12" (≤ 70); se não couber, "<título> #12"; senão, o título como está. */
export function tituloYoutube(t: string, r: Pick<RoteiroLongo, "tipo" | "edicao">, max = 70): string {
  const base = t.replace(/\s+/g, " ").trim();
  if (r.tipo !== "resumo" || /#\s?\d+/.test(base) || /resumo da semana/i.test(base)) return base.slice(0, 100);
  for (const suf of [` | Resumo da semana #${r.edicao}`, ` #${r.edicao}`]) if (base.length + suf.length <= max) return base + suf;
  return base.slice(0, 100);
}

/** "Trailer: Team Cherry (Steam)" → "Team Cherry" (roteiros antigos sem `publishers`). */
const publisherDoCredito = (c?: string) => (c ?? "").replace(/^trailers?:\s*/i, "").replace(/\s*\(steam\)\s*$/i, "").replace(/^steam$/i, "").trim();

/** Uma linha por trailer usado: "Hollow Knight: Silksong (Team Cherry)". */
export function creditosTrailers(blocos: BlocoLongo[], origem?: "steam" | "materia"): string[] {
  const linhas = blocos
    .filter((b) => b.materiais?.trailer && (!origem || (b.materiais.origem ?? "steam") === origem))
    .map((b) => {
      const pub = (b.materiais?.publishers?.length ? b.materiais.publishers.slice(0, 2).join(", ") : publisherDoCredito(b.materiais?.credito)) || "";
      const jogo = b.jogo ?? b.titulo_curto;
      return pub && pub.toLocaleLowerCase("pt-BR") !== jogo.toLocaleLowerCase("pt-BR") ? `${jogo} (${pub})` : jogo;
    });
  return [...new Set(linhas)];
}

/** Link com UTM (mantém a query que já existir). */
export const comUtm = (url: string, campanha: string) => `${url}${url.includes("?") ? "&" : "?"}utm_source=youtube&utm_medium=video&utm_campaign=${encodeURIComponent(campanha)}`;

/** Tags do YouTube (campo "Tags" do Studio): jogos + as fixas do site, sem repetir, até 500 caracteres no total. */
export function tagsYoutube(r: RoteiroLongo, fixas: string[] = []): string[] {
  const todas = [...r.blocos.map((b) => b.jogo).filter((x): x is string => !!x), ...fixas].map((x) => x.replace(/[<>,]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
  const out: string[] = [];
  let soma = 0;
  for (const t of todas) {
    if (out.some((x) => x.toLocaleLowerCase("pt-BR") === t.toLocaleLowerCase("pt-BR"))) continue;
    if (soma + t.length + 1 > 500) break;
    out.push(t);
    soma += t.length + 1;
  }
  return out;
}

export interface TextoYoutube {
  titulos: string[];
  descricao: string;
  tags?: string[];
  capitulos?: Capitulo[];
  /** Estilo TV: caminho (/media/...) do .srt gerado junto com o vídeo. */
  srt?: string;
}

export function textoYoutube(
  r: RoteiroLongo,
  caps: Capitulo[],
  o: { total?: number; avisoVoz?: string; hashtags?: string[]; tags?: string[]; campanha?: string } = {},
): TextoYoutube {
  const total = o.total ?? (caps.length ? caps[caps.length - 1].t + 60 : 0);
  const capitulos = capitulosYoutube(caps, total);
  const campanha = o.campanha ?? `${r.tipo}-${r.edicao}`;
  // Na Lista todos os itens são da mesma matéria: um link só.
  const vistos = new Set<string>();
  const links: string[] = [];
  for (const b of r.blocos) {
    if (!b.url || vistos.has(b.url)) continue;
    vistos.add(b.url);
    links.push(r.tipo === "resumo" ? `#${b.posicao} ${b.titulo_curto}: ${comUtm(b.url, campanha)}` : comUtm(b.url, campanha));
  }
  const creditos = creditosTrailers(r.blocos, "steam");
  const creditosMateria = creditosTrailers(r.blocos, "materia");
  const linhas = [
    r.youtube.resumo,
    "",
    ...(capitulos.length ? [...capitulos.map((c) => `${mmss(c.t)} ${c.rotulo}`), ""] : []),
    ...(links.length ? [r.tipo === "resumo" ? "Matérias citadas:" : "Matéria completa:", ...links, ""] : []),
    ...(creditos.length ? [`Trailers: material de divulgação (Steam) de ${creditos.join(" · ")}.`] : []),
    ...(creditosMateria.length ? [`Vídeos de divulgação incorporados nas matérias (YouTube): ${creditosMateria.join(" · ")}.`] : []),
    o.avisoVoz ?? "",
    "",
    (o.hashtags ?? []).slice(0, 3).map((h) => `#${h.replace(/^#/, "").replace(/\s+/g, "")}`.toLocaleLowerCase("pt-BR")).join(" "),
  ];
  const descricao = linhas
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n")
    .replace(/[<>]/g, "") // o YouTube recusa < e > na descrição
    .trim()
    .slice(0, 5000);
  return {
    titulos: r.youtube.titulos.map((t) => tituloYoutube(t, r).replace(/[<>]/g, "")),
    descricao,
    tags: tagsYoutube(r, o.tags),
    capitulos,
  };
}
