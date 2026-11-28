import { gaIdValido } from "~/analytics/config";

// Anúncios (Google AdSense) e Google Analytics.
//
// Tudo fica desligado até existir a variável de ambiente ADSENSE_CLIENT (ex.: ca-pub-1234567890123456,
// dada pelo Google na inscrição). Com ela, sem novo build:
//   - o <head> carrega o Modo de Consentimento v2 (tudo negado por padrão) e o script do AdSense;
//   - /ads.txt passa a responder com o ID do editor;
//   - o banner de cookies aparece para quem ainda não escolheu.
// O Google Analytics segue a mesma regra com GA_MEASUREMENT_ID (ex.: G-XXXXXXXXXX).
// Lido em tempo de execução (process.env), por isso só no servidor; o loader da raiz repassa.

// O consentimento de cookies (Modo de Consentimento v2, escolha por categoria) fica em app/analytics/ (módulo copiado do
// animeprofile): consentBootstrap() vem de lá.

export function adsenseClient(): string | null {
  const id = process.env.ADSENSE_CLIENT?.trim();
  return id && /^ca-pub-\d{10,20}$/.test(id) ? id : null;
}

/** ID de medição do Google Analytics 4 (variável GA_MEASUREMENT_ID). Vazio ou inválido = GA desligado. */
export function gaMeasurementId(): string | null {
  return gaIdValido(process.env.GA_MEASUREMENT_ID?.trim());
}

// ───────────── Espaços de anúncio (docs/anuncios.md) ─────────────
// Só blocos manuais: o Google não desenha nada sozinho (anúncios automáticos ficam desligados no painel do AdSense).

export type AdKind = "meio" | "horizontal" | "billboard" | "lateral" | "multiplex";
/** Os 4 blocos criados no AdSense. */
export type AdUnit = "meio" | "faixa" | "lateral" | "multiplex";
export const KIND_UNIT: Record<AdKind, AdUnit> = { meio: "meio", horizontal: "faixa", billboard: "faixa", lateral: "lateral", multiplex: "multiplex" };
/** Chave do localStorage que liga o modo "ver espaços" (só no navegador do dono). */
export const AD_PREVIEW_KEY = "respawnou:ads-preview";

export type AdsConfig = { enabled: boolean; slots: Partial<Record<AdUnit, string>> };

const NO_ADS = /^\/(admin|busca|sobre|contato|privacidade|termos|cookies|politica-editorial|como-avaliamos|anuncie|conteudo-patrocinado|midia-kit|faq|acessibilidade|mapa-do-site)(\/|$)/;

/** A página pode ter anúncio? (cada página ainda aplica as próprias condições do plano) */
export function adsPathAllowed(pathname: string, search: string) {
  if (NO_ADS.test(pathname)) return false;
  if (/^\/arcade\/[^/]+/.test(pathname)) return false; // jogos: nunca
  if (new URLSearchParams(search).get("previa") === "1") return false;
  return true;
}

/** Garante o script do AdSense no documento (a página anterior pode ter sido um jogo, que não carrega o script). Só no navegador. */
export function ensureAdsScript(client: string) {
  if (typeof document === "undefined") return;
  if (document.querySelector('script[src*="adsbygoogle.js"]')) return;
  const s = document.createElement("script");
  s.async = true;
  s.crossOrigin = "anonymous";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
  document.head.appendChild(s);
}
