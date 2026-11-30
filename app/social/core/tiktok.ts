// Núcleo puro do TikTok (docs/tiktok.md, TT4): legenda, partes do upload, leitura dos erros da API, rótulos. Sem banco e sem rede.
// Genérico: copia igual para outro site (o que muda está em app/marca.ts → TIKTOK).
import { SOCIAL, TIKTOK } from "../config";
import type { EntradaSocial, Modelo } from "../tipos";
import { frasesInteiras, igual, limparLinks, sobreposicao } from "./texto";
import { hashtags } from "./legenda";

/** Limite duro da legenda (campo `title` do post de vídeo). */
export const MAX_LEGENDA = 2200;
const PROIBIDAS = ["fyp", "foryou", "foryoupage", "viral", "parati"];

/** Hashtags do TikTok: as do Instagram + as extras do site, sem repetir (sem caixa/acento), sem as genéricas de "viralizar", no máximo `TIKTOK.maxHashtags`. */
export function hashtagsTikTok(e: EntradaSocial, m: Modelo): string[] {
  const lista: string[] = [];
  for (const h of [...hashtags(e, m), ...TIKTOK.hashtagsExtras]) {
    const t = h.replace(/^#/, "").trim();
    if (!t || PROIBIDAS.some((p) => igual(p, t)) || lista.some((x) => igual(x, t))) continue;
    if (lista.length >= TIKTOK.maxHashtags) break;
    lista.push(t);
  }
  return lista.map((h) => `#${h}`.toLocaleLowerCase("pt-BR"));
}

function perguntaPadrao(e: EntradaSocial, m: Modelo): string | null {
  const p = SOCIAL.perguntas as Record<string, string[]>;
  const lista = m === "S" ? p.semana : m === "C-artigo" ? p.artigo : p.noticia;
  return lista?.length ? lista[e.postId % lista.length] : null;
}

/**
 * Legenda do TikTok: gancho, contexto curto, pergunta (opcional), CTA e hashtags, separados por linha em branco.
 * Sem emoji, sem link e sem "Siga @". Estourou 2.200: corta o contexto primeiro, depois a pergunta; as hashtags ficam.
 */
export function legendaTikTok(e: EntradaSocial, m: Modelo, roteiro?: { gancho: string; pergunta?: string | null }): string {
  let gancho = limparLinks((roteiro?.gancho || e.titulo).trim());
  const rumor = /rumor|vazamento/i.test(`${e.titulo} ${e.tags.join(" ")}`);
  if (rumor && !/^rumor/i.test(gancho)) gancho = `RUMOR: ${gancho}`;
  const base = sobreposicao(e.excerpt, e.titulo) >= 0.7 && e.metaDescription ? e.metaDescription : e.excerpt || e.metaDescription || "";
  let contexto = frasesInteiras(limparLinks(base), 150);
  if (contexto && sobreposicao(contexto, gancho) >= 0.7) contexto = "";
  const pergunta = rumor ? null : roteiro?.pergunta || perguntaPadrao(e, m);
  const tags = hashtagsTikTok(e, m).join(" ");

  const juntar = (blocos: (string | null | undefined)[]) => blocos.filter(Boolean).join("\n\n");
  const cabe = (t: string) => t.length <= MAX_LEGENDA;
  let texto = juntar([gancho, contexto, pergunta, TIKTOK.cta, tags]);
  if (cabe(texto)) return texto;
  texto = juntar([gancho, pergunta, TIKTOK.cta, tags]);
  if (cabe(texto)) return texto;
  texto = juntar([gancho, TIKTOK.cta, tags]);
  if (cabe(texto)) return texto;
  // Gancho absurdo de grande: corta o gancho e mantém CTA e hashtags.
  const resto = `\n\n${TIKTOK.cta}\n\n${tags}`;
  return `${gancho.slice(0, Math.max(0, MAX_LEGENDA - resto.length - 1)).trimEnd()}…${resto}`;
}

const MB = 1024 * 1024;
/** Até este tamanho o vídeo vai numa parte só. */
export const PARTE_UNICA_MAX = 64 * MB;
/** Tamanho de cada parte acima de 64 MB (a última absorve o resto). */
export const PARTE = 10 * MB;

/** Partes do envio por FILE_UPLOAD: `chunk` e `total` vão no init; `intervalos` ([ini, fim] inclusivos) viram o Content-Range de cada PUT. */
export function partesDoArquivo(tamanho: number): { chunk: number; total: number; intervalos: [number, number][] } {
  if (!Number.isFinite(tamanho) || tamanho <= 0) throw new Error("tamanho do vídeo inválido");
  if (tamanho <= PARTE_UNICA_MAX) return { chunk: tamanho, total: 1, intervalos: [[0, tamanho - 1]] };
  const total = Math.floor(tamanho / PARTE);
  const intervalos: [number, number][] = [];
  for (let i = 0; i < total; i++) intervalos.push([i * PARTE, i === total - 1 ? tamanho - 1 : (i + 1) * PARTE - 1]);
  return { chunk: PARTE, total, intervalos };
}

export type AcaoTikTok = "renovar" | "token" | "limite" | "pausa" | "bloqueio" | "falhar" | "tentar";
export interface ClassificacaoTikTok {
  acao: AcaoTikTok;
  /** Minutos até a próxima tentativa (limite/pausa/bloqueio). "dia" = até o próximo início do dia de Brasília. */
  atrasoMin?: number | "dia";
  /** Aviso para o painel. */
  aviso?: string;
}

const ERROS_DO_PEDIDO = ["invalid_params", "file_format_check_failed", "duration_check_failed", "frame_rate_check_failed", "picture_size_check_failed"];

/** O que a fila faz com um erro da API (código em texto do `error.code`, status HTTP). */
export function classificarTikTok(codigo: string | null | undefined, http: number): ClassificacaoTikTok {
  const c = (codigo ?? "").trim();
  switch (c) {
    case "access_token_invalid":
      return { acao: "renovar" };
    case "scope_not_authorized":
      return { acao: "token", aviso: "Permissão faltando: reconecte o TikTok marcando todas as permissões." };
    case "rate_limit_exceeded":
      return { acao: "limite", atrasoMin: 10 };
    case "spam_risk_too_many_posts":
      return { acao: "pausa", atrasoMin: "dia", aviso: "Limite de posts do dia no TikTok: volto amanhã." };
    case "spam_risk_too_many_pending_share":
      return { acao: "pausa", atrasoMin: 24 * 60, aviso: "Muitos rascunhos esperando: finalize os rascunhos no app do TikTok." };
    case "spam_risk_user_banned_from_posting":
      return { acao: "bloqueio", atrasoMin: 24 * 60, aviso: "O TikTok bloqueou as publicações desta conta por enquanto." };
    case "reached_active_user_cap":
      return { acao: "pausa", atrasoMin: 24 * 60, aviso: "Limite de usuários do app não auditado no TikTok." };
    case "unaudited_client_can_only_post_to_private_accounts":
    case "privacy_level_option_mismatch":
      return { acao: "falhar", aviso: "Sem auditoria, só dá para publicar como \"Só eu\" (ou use o modo rascunho)." };
    case "url_ownership_unverified":
      return { acao: "falhar", aviso: "Domínio não verificado no painel do TikTok." };
  }
  if (ERROS_DO_PEDIDO.includes(c)) return { acao: "falhar", aviso: `O TikTok recusou o vídeo ou o pedido (${c}).` };
  return { acao: "tentar" };
}

/** Atraso das novas tentativas de erro passageiro (5xx, tempo esgotado): +15, +60, +240 min; depois `failed`. */
export const atrasoTentativa = (tentativa: number): number | null => [15, 60, 240][tentativa - 1] ?? null;

const PRIVACIDADE: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Todos",
  MUTUAL_FOLLOW_FRIENDS: "Amigos",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Só eu",
};
export const rotuloPrivacidade = (v: string) => PRIVACIDADE[v] ?? v;

export const linkDoPost = (username: string, id: string) => `https://www.tiktok.com/@${username.replace(/^@/, "")}/video/${id}`;

/** A caixa de entrada do app recusa a partir de ~5 envios pendentes em 24 h. */
export const podeMandarRascunho = (pendentes: number, max = TIKTOK.maxRascunhosPendentes) => pendentes < max;

// ─── Decisões da fila (puras; a fila em tiktok-fila.server.ts só aplica no banco) ──────────────────────────────────

/** O que fazer com a linha depois de consultar o status de um publish_id. */
export type DecisaoStatus =
  | { estado: "published"; postId: string | null }
  | { estado: "inbox" }
  | { estado: "processando" }
  | { estado: "falhou"; motivo: string | null }
  | { estado: "desconhecido"; status: string };

export function decidirStatus(status: string, opts: { postId?: string | null; motivo?: string | null } = {}): DecisaoStatus {
  switch (status) {
    case "PUBLISH_COMPLETE":
      return { estado: "published", postId: opts.postId ?? null };
    case "SEND_TO_USER_INBOX":
      return { estado: "inbox" };
    case "PROCESSING_UPLOAD":
    case "PROCESSING_DOWNLOAD":
      return { estado: "processando" };
    case "FAILED":
      return { estado: "falhou", motivo: opts.motivo ?? null };
    default:
      return { estado: "desconhecido", status };
  }
}

/**
 * O que fazer com a linha depois de um erro (já classificado). `tentativas` = as que a linha já tinha.
 * - "linha": novo estado da linha; "conta": efeito na conta (pausa, token inválido, renovar).
 */
export type DecisaoErro = {
  linha: { status: "pending" | "failed"; tentativas: number; esperaMin: number | null };
  conta: { acao: "nada" | "renovar" | "token" | "pausar"; pausa?: number | "dia"; aviso?: string };
};

export function decidirErro(c: ClassificacaoTikTok, tentativas: number): DecisaoErro {
  const nada = { acao: "nada" as const };
  switch (c.acao) {
    case "renovar":
      return { linha: { status: "pending", tentativas, esperaMin: null }, conta: { acao: "renovar" } };
    case "token":
      return { linha: { status: "pending", tentativas, esperaMin: null }, conta: { acao: "token", aviso: c.aviso } };
    case "limite":
      return { linha: { status: "failed", tentativas, esperaMin: typeof c.atrasoMin === "number" ? c.atrasoMin : 60 }, conta: nada };
    case "pausa":
    case "bloqueio":
      return { linha: { status: "pending", tentativas, esperaMin: null }, conta: { acao: "pausar", pausa: c.atrasoMin ?? 24 * 60, aviso: c.aviso } };
    case "falhar":
      return { linha: { status: "failed", tentativas: 3, esperaMin: null }, conta: nada };
    default: {
      const t = tentativas + 1;
      const espera = atrasoTentativa(t);
      return { linha: { status: "failed", tentativas: espera === null ? 3 : t, esperaMin: espera }, conta: nada };
    }
  }
}

/** Validade da linha na fila: notícia conta 48 h desde a publicação da matéria; P1 termina 6 h antes do fim da oferta. */
export function validadeDaLinha(modelo: Modelo, agora: Date, opts: { publicadaEm?: Date | null; ofertaAte?: Date | null } = {}): Date {
  const regra = TIKTOK.fila[modelo] ?? { validadeH: 72 };
  const base = modelo === "N" && opts.publicadaEm ? opts.publicadaEm : agora;
  let fim = new Date(base.getTime() + regra.validadeH * 3600_000);
  if (modelo === "P1" && opts.ofertaAte) {
    const antes = new Date(opts.ofertaAte.getTime() - 6 * 3600_000);
    if (antes < fim) fim = antes;
  }
  return fim;
}

/** Link colado pelo dono ("Já postei no app") só vale se for do tiktok.com. */
export function linkTikTokValido(link: string | null | undefined): string | null {
  if (!link) return null;
  try {
    const u = new URL(link.trim());
    return u.protocol === "https:" && /(^|\.)tiktok\.com$/.test(u.hostname) ? u.toString().slice(0, 300) : null;
  } catch {
    return null;
  }
}
