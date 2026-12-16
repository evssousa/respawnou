// Extras pagos (destaque na home, Log, lateral, botão): regras puras, sem banco. Núcleo, igual nos 4 sites.
// Plano: docs/patrocinado-v2.md (P2-3). A parte com banco fica em extras.server.ts.
import { EXTRAS } from "./config";
import { somarExtras, type TabelaPrecos } from "./precos";
import type { ExtraCodigo, ExtraPedido, Pacote } from "./tipos";

export { somarExtras };

export const ehExtraCodigo = (v: unknown): v is ExtraCodigo => typeof v === "string" && v in EXTRAS;

/** Ordem de reserva = ordem das chaves de EXTRAS: home_principal antes de home_log (o do mesmo pedido espera o fim dele). */
export const ORDEM_EXTRAS = Object.keys(EXTRAS) as ExtraCodigo[];

const httpsOk = (v: string) => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(v);

/** Extras aceitos: descarta código/opção desconhecidos, desligados no painel, "botão" na Vitrine, repetidos e botão sem endereço. */
export function extrasValidos(extras: ExtraPedido[] | null | undefined, pacote: Pacote | null, t: TabelaPrecos): ExtraPedido[] {
  const vistos = new Set<ExtraCodigo>();
  const out: ExtraPedido[] = [];
  for (const e of extras ?? []) {
    if (!e || !ehExtraCodigo(e.codigo) || vistos.has(e.codigo)) continue;
    const cfg = EXTRAS[e.codigo];
    if (!t.extrasAtivos[e.codigo] || !(e.opcao in cfg.opcoes) || !(e.opcao in (t.extras[e.codigo] ?? {}))) continue;
    if (cfg.soNaoVitrine && pacote === "vitrine") continue;
    if (e.codigo === "botao") {
      const url = (e.url ?? "").trim();
      const label = (e.label ?? "").trim();
      if (!httpsOk(url) || url.length > 300 || label.length < 2 || label.length > 30) continue;
      out.push({ codigo: e.codigo, opcao: e.opcao, url, label });
    } else out.push({ codigo: e.codigo, opcao: e.opcao });
    vistos.add(e.codigo);
  }
  return out.sort((a, b) => ORDEM_EXTRAS.indexOf(a.codigo) - ORDEM_EXTRAS.indexOf(b.codigo));
}

/** Erros do botão que o cliente marcou (para a tela mostrar o que faltou). */
export function errosDoBotao(e: Pick<ExtraPedido, "url" | "label"> | undefined): string[] {
  if (!e) return [];
  const erros: string[] = [];
  if (!httpsOk((e.url ?? "").trim())) erros.push("O botão de ação precisa de um endereço começando com https://.");
  const l = (e.label ?? "").trim();
  if (l.length < 2 || l.length > 30) erros.push("O texto do botão precisa ter de 2 a 30 caracteres.");
  return erros;
}

export const horasDaOpcao = (codigo: ExtraCodigo, opcao: string) => EXTRAS[codigo].opcoes[opcao]?.horas ?? null;

export interface Reserva {
  inicio: number;
  fim: number;
}

/**
 * Primeiro instante (ms) a partir de `desde` em que cabe um extra de `duracaoMs`.
 * Cada reserva ocupa de (inicio − intervalo) até (fim + intervalo); cabe quando, em todo o período novo, menos de
 * `capacidade` reservas se sobrepõem. Os candidatos são `desde` e o fim de cada reserva + intervalo.
 */
export function proximaVaga(reservas: Reserva[], cfg: { capacidade: number | null; intervaloMs: number }, desde: number, duracaoMs: number): number {
  if (cfg.capacidade == null) return desde;
  const ocupa = reservas.map((r) => ({ a: r.inicio - cfg.intervaloMs, b: r.fim + cfg.intervaloMs }));
  const candidatos = [desde, ...reservas.map((r) => r.fim + cfg.intervaloMs).filter((c) => c >= desde)].sort((x, y) => x - y);
  for (const c of candidatos) {
    const fim = c + duracaoMs;
    const sobrepostas = ocupa.filter((o) => o.a < fim && o.b > c).length;
    if (sobrepostas < cfg.capacidade) return c;
  }
  // Nunca chega aqui (o último candidato é depois de todas as reservas), mas garante uma resposta.
  return Math.max(desde, ...reservas.map((r) => r.fim + cfg.intervaloMs));
}

/** "24 H", "7 DIAS", "ENQUANTO ESTIVER NO AR" — rótulo curto da opção para mostrar ao cliente. */
export const rotuloOpcao = (codigo: ExtraCodigo, opcao: string) => EXTRAS[codigo].opcoes[opcao]?.rotulo ?? opcao;

/** Resumo do que foi escolhido, para títulos de cobrança e e-mails: "Destaque principal 24 h, Lateral 7 dias". */
export const descreverExtras = (extras: Pick<ExtraPedido, "codigo" | "opcao">[]) =>
  extras.map((e) => `${EXTRAS[e.codigo].nome}${EXTRAS[e.codigo].opcoes[e.opcao] && e.codigo !== "botao" ? ` ${rotuloOpcao(e.codigo, e.opcao)}` : ""}`).join(", ");
