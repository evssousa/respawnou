// Vitrine (pacote para quem divulga o próprio jogo): ficha, rótulo do botão da loja e vídeo do YouTube. Puro, sem banco.
// Núcleo, igual nos 4 sites que tiverem Vitrine. Plano: docs/patrocinado-v2.md (P2-4).
import { PLATAFORMAS_VITRINE } from "./config";
import type { FichaJogo } from "./tipos";

export const SITUACOES: Record<FichaJogo["situacao"], string> = {
  lancado: "Já lançado",
  antecipado: "Em acesso antecipado",
  demo: "Demo disponível",
  embreve: "Em breve",
};
export const PRECOS: Record<FichaJogo["preco"], string> = { gratis: "Grátis", gratis_compras: "Grátis com compras no jogo", pago: "Pago" };

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
const termina = (h: string, d: string) => h === d || h.endsWith(`.${d}`);

/** Texto do botão da loja, pelo endereço. */
export function rotuloLoja(url: string): string {
  const h = host(url);
  if (termina(h, "steampowered.com") || termina(h, "steamcommunity.com")) return "VER NA STEAM";
  if (termina(h, "itch.io")) return "JOGAR NO ITCH.IO";
  if (termina(h, "roblox.com")) return "JOGAR NO ROBLOX";
  if (termina(h, "play.google.com")) return "BAIXAR NO GOOGLE PLAY";
  if (termina(h, "apps.apple.com")) return "BAIXAR NA APP STORE";
  if (termina(h, "epicgames.com")) return "VER NA EPIC";
  if (termina(h, "gog.com")) return "VER NA GOG";
  if (termina(h, "nintendo.com") || termina(h, "playstation.com") || termina(h, "xbox.com")) return "VER NA LOJA";
  return "CONHECER O JOGO";
}

/** Id de 11 caracteres de um link do YouTube (watch, youtu.be, shorts, embed); senão null. */
export function youtubeId(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const h = u.hostname.replace(/^www\.|^m\./, "").toLowerCase();
  let id: string | null = null;
  if (h === "youtu.be") id = u.pathname.split("/")[1] ?? null;
  else if (h === "youtube.com" || h === "youtube-nocookie.com") {
    const [, a, b] = u.pathname.split("/");
    if (a === "watch") id = u.searchParams.get("v");
    else if (a === "shorts" || a === "embed" || a === "live") id = b ?? null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

const https = (v: string) => /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(v);

/** Erros da ficha para o cliente (lista vazia = ok). */
export function validarFicha(f: Partial<FichaJogo> | null | undefined): string[] {
  if (!f) return ["Preencha a ficha do jogo."];
  const e: string[] = [];
  const len = (v: string | undefined, min: number, max: number) => (v ?? "").trim().length >= min && (v ?? "").trim().length <= max;
  if (!len(f.nome, 2, 60)) e.push("Informe o nome do jogo (2 a 60 caracteres).");
  if (!len(f.dev, 2, 60)) e.push("Informe o desenvolvedor ou estúdio (2 a 60 caracteres).");
  if (!len(f.genero, 2, 40)) e.push("Informe o gênero do jogo (até 40 caracteres).");
  if (!f.situacao || !(f.situacao in SITUACOES)) e.push("Escolha a situação do jogo.");
  if (f.situacao === "embreve" && f.lancamento && !/^\d{4}-\d{2}-\d{2}$/.test(f.lancamento)) e.push("A data de lançamento está inválida.");
  if (!f.preco || !(f.preco in PRECOS)) e.push("Escolha o preço do jogo.");
  if (f.preco === "pago" && !len(f.valor, 1, 20)) e.push("Informe o valor do jogo (ex.: R$ 19,99).");
  const validas = new Set(PLATAFORMAS_VITRINE.map((p) => p.id));
  if (!f.plataformas?.length || f.plataformas.some((p) => !validas.has(p))) e.push("Marque pelo menos uma plataforma.");
  if (!f.loja || !https(f.loja) || f.loja.length > 300) e.push("Informe o link da loja começando com https://.");
  return e;
}

/** Limpa o que veio do formulário (sem confiar no tipo). */
export function lerFicha(v: Record<string, unknown>): FichaJogo {
  const t = (k: string, max: number) => String(v[k] ?? "").trim().slice(0, max);
  const situacao = t("situacao", 12) as FichaJogo["situacao"];
  const preco = t("preco", 16) as FichaJogo["preco"];
  const validas = new Set(PLATAFORMAS_VITRINE.map((p) => p.id));
  const plat = (Array.isArray(v.plataformas) ? v.plataformas : []).map(String).filter((p) => validas.has(p));
  return {
    nome: t("nome", 60),
    dev: t("dev", 60),
    genero: t("genero", 40),
    situacao,
    ...(situacao === "embreve" && t("lancamento", 10) ? { lancamento: t("lancamento", 10) } : {}),
    preco,
    ...(preco === "pago" && t("valor", 20) ? { valor: t("valor", 20) } : {}),
    plataformas: [...new Set(plat)],
    loja: t("loja", 300),
  };
}
