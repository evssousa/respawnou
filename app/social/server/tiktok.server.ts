// Cliente da API do TikTok (Content Posting API + Login Kit), docs/tiktok.md (TT5). Genérico: copia igual para outro site.
// Nunca loga token, refresh token nem o segredo do app. Bases trocáveis por ambiente para o teste local com a API simulada:
//   TIKTOK_API_BASE (padrão https://open.tiktokapis.com) e TIKTOK_AUTH_URL (padrão https://www.tiktok.com/v2/auth/authorize/).
// Credenciais do app: TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET. Redirect: TIKTOK_REDIRECT_URI ou {baseUrl}/admin/tiktok/callback.
import { open } from "node:fs/promises";
import { TIKTOK } from "../config";
import { partesDoArquivo } from "../core/tiktok";

const api = () => (process.env.TIKTOK_API_BASE ?? "https://open.tiktokapis.com").replace(/\/$/, "");
const authUrl = () => process.env.TIKTOK_AUTH_URL ?? "https://www.tiktok.com/v2/auth/authorize/";
export const redirectUri = () => process.env.TIKTOK_REDIRECT_URI ?? `${TIKTOK.baseUrl}/admin/tiktok/callback`;
export const ESCOPOS = ["user.info.basic", "video.upload", "video.publish"];

function credenciais() {
  const key = process.env.TIKTOK_CLIENT_KEY;
  const secret = process.env.TIKTOK_CLIENT_SECRET;
  if (!key || !secret) throw new ErroTikTok("TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET não estão configurados", "sem_credenciais", 0);
  return { key, secret };
}
export const temCredenciais = () => !!(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);

export class ErroTikTok extends Error {
  constructor(
    message: string,
    public codigo: string,
    public http: number,
    public logId?: string,
  ) {
    super(message);
  }
}

type RespostaApi<T> = { data?: T; error?: { code?: string; message?: string; log_id?: string } };

/** POST JSON autenticado na Content Posting API. `error.code === "ok"` é sucesso. */
async function chamar<T>(caminho: string, token: string, corpo?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${api()}${caminho}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    console.warn(`[tiktok] ${caminho} rede: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
    throw new ErroTikTok(`sem resposta do TikTok: ${String((err as Error)?.message ?? err).slice(0, 200)}`, "rede", 0);
  }
  const texto = await res.text();
  let json: RespostaApi<T> = {};
  try {
    json = JSON.parse(texto);
  } catch {
    /* resposta sem JSON */
  }
  const code = json.error?.code ?? (res.ok ? "ok" : "");
  if (!res.ok || code !== "ok") {
    const logId = json.error?.log_id;
    console.warn(`[tiktok] ${caminho} ${res.status} ${code || "-"} log_id=${logId ?? "-"}`);
    throw new ErroTikTok((json.error?.message || texto.slice(0, 200) || `HTTP ${res.status}`).slice(0, 300), code || (res.status >= 500 ? "internal_error" : "desconhecido"), res.status, logId);
  }
  return (json.data ?? {}) as T;
}

// ─── OAuth (form-urlencoded) ───────────────────────────────────────────────────────────────────────────────────────

/** Endereço do "Conectar com o TikTok". `codeChallenge` só se o Login Kit exigir PKCE (S256). */
export function urlAutorizacao(state: string, codeChallenge?: string): string {
  const { key } = credenciais();
  const q = new URLSearchParams({ client_key: key, scope: ESCOPOS.join(","), response_type: "code", redirect_uri: redirectUri(), state });
  if (codeChallenge) {
    q.set("code_challenge", codeChallenge);
    q.set("code_challenge_method", "S256");
  }
  return `${authUrl()}?${q}`;
}

export interface Tokens {
  accessToken: string;
  /** Segundos até expirar (~24 h). */
  expiraEmSeg: number;
  refreshToken: string;
  /** Segundos até o refresh expirar (~365 dias). */
  refreshExpiraEmSeg: number;
  openId: string;
  escopos: string;
}

async function oauth(params: Record<string, string>): Promise<Tokens> {
  let res: Response;
  try {
    res = await fetch(`${api()}/v2/oauth/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw new ErroTikTok(`sem resposta do TikTok: ${String((err as Error)?.message ?? err).slice(0, 200)}`, "rede", 0);
  }
  const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || j.error || !j.access_token) {
    const code = typeof j.error === "string" ? j.error : (j.error as { code?: string })?.code ?? "oauth";
    console.warn(`[tiktok] oauth ${params.grant_type} ${res.status} ${code} log_id=${(j.log_id as string) ?? "-"}`);
    throw new ErroTikTok(String(j.error_description ?? (j.error as { message?: string })?.message ?? `HTTP ${res.status}`).slice(0, 300), code === "invalid_grant" ? "access_token_invalid" : code, res.status, j.log_id as string | undefined);
  }
  return {
    accessToken: String(j.access_token),
    expiraEmSeg: Number(j.expires_in ?? 86400),
    refreshToken: String(j.refresh_token ?? ""),
    refreshExpiraEmSeg: Number(j.refresh_expires_in ?? 365 * 86400),
    openId: String(j.open_id ?? ""),
    escopos: String(j.scope ?? ""),
  };
}

/** Troca o `code` do callback pelos tokens. */
export function trocarCodigo(code: string, codeVerifier?: string): Promise<Tokens> {
  const { key, secret } = credenciais();
  return oauth({ client_key: key, client_secret: secret, code, grant_type: "authorization_code", redirect_uri: redirectUri(), ...(codeVerifier ? { code_verifier: codeVerifier } : {}) });
}

/** Renova o token de acesso. Pode vir um refresh token novo: guardar sempre o que vier. */
export function renovarToken(refresh: string): Promise<Tokens> {
  const { key, secret } = credenciais();
  return oauth({ client_key: key, client_secret: secret, grant_type: "refresh_token", refresh_token: refresh });
}

/** Desconecta (revoga o token). Erros são ignorados: a conta é limpa no banco de qualquer jeito. */
export async function revogar(token: string): Promise<void> {
  const { key, secret } = credenciais();
  await fetch(`${api()}/v2/oauth/revoke/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: key, client_secret: secret, token }),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => undefined);
}

// ─── Conta e publicação ────────────────────────────────────────────────────────────────────────────────────────────

/** Nome e foto do perfil (escopo user.info.basic). */
export async function usuario(token: string): Promise<{ openId: string; nome: string; avatar: string | null; username: string | null }> {
  let res: Response;
  try {
    res = await fetch(`${api()}/v2/user/info/?fields=open_id,display_name,avatar_url,username`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) });
  } catch (err) {
    throw new ErroTikTok(`sem resposta do TikTok: ${String((err as Error)?.message ?? err).slice(0, 200)}`, "rede", 0);
  }
  const j = (await res.json().catch(() => ({}))) as RespostaApi<{ user?: { open_id?: string; display_name?: string; avatar_url?: string; username?: string } }>;
  if (!res.ok || (j.error?.code && j.error.code !== "ok")) throw new ErroTikTok(j.error?.message ?? `HTTP ${res.status}`, j.error?.code ?? "desconhecido", res.status, j.error?.log_id);
  const u = j.data?.user ?? {};
  return { openId: u.open_id ?? "", nome: u.display_name ?? "", avatar: u.avatar_url ?? null, username: u.username ?? null };
}

export interface CreatorInfo {
  creator_avatar_url?: string;
  creator_username?: string;
  creator_nickname?: string;
  privacy_level_options: string[];
  comment_disabled: boolean;
  duet_disabled: boolean;
  stitch_disabled: boolean;
  max_video_post_duration_sec: number;
}

/** Obrigatório antes de cada publicação direta: privacidades permitidas, chaves travadas e duração máxima. */
export async function creatorInfo(token: string): Promise<CreatorInfo> {
  const d = await chamar<Partial<CreatorInfo>>("/v2/post/publish/creator_info/query/", token);
  return {
    ...d,
    privacy_level_options: d.privacy_level_options ?? [],
    comment_disabled: !!d.comment_disabled,
    duet_disabled: !!d.duet_disabled,
    stitch_disabled: !!d.stitch_disabled,
    max_video_post_duration_sec: Number(d.max_video_post_duration_sec ?? 600),
  };
}

export interface PostInfo {
  title: string;
  privacy_level: string;
  disable_comment: boolean;
  disable_duet: boolean;
  disable_stitch: boolean;
  video_cover_timestamp_ms?: number;
  brand_content_toggle?: boolean;
  brand_organic_toggle?: boolean;
  is_aigc?: boolean;
}

/**
 * Inicia o envio por FILE_UPLOAD. "rascunho" = caixa de entrada do app (sem legenda; o dono publica no celular);
 * "direto" = publica com `postInfo`. Devolve o `publish_id` (gravar ANTES de mandar os bytes) e o endereço do upload.
 */
export async function iniciarVideo(token: string, opts: { modo: "direto" | "rascunho"; tamanho: number; postInfo?: PostInfo }): Promise<{ publishId: string; uploadUrl: string }> {
  const p = partesDoArquivo(opts.tamanho);
  const source_info = { source: "FILE_UPLOAD", video_size: opts.tamanho, chunk_size: p.chunk, total_chunk_count: p.total };
  let d: { publish_id?: string; upload_url?: string };
  if (opts.modo === "direto") {
    if (!opts.postInfo) throw new ErroTikTok("publicação direta sem post_info", "invalid_params", 0);
    d = await chamar("/v2/post/publish/video/init/", token, { post_info: opts.postInfo, source_info });
  } else {
    d = await chamar("/v2/post/publish/inbox/video/init/", token, { source_info });
  }
  if (!d.publish_id || !d.upload_url) throw new ErroTikTok("o TikTok não devolveu publish_id/upload_url", "internal_error", 200);
  console.log(`[tiktok] init ${opts.modo}: publish_id=${d.publish_id} (${p.total} parte(s), ${opts.tamanho} bytes)`);
  return { publishId: d.publish_id, uploadUrl: d.upload_url };
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Manda o MP4 em partes (PUT com Content-Range). Cada parte: timeout de 120 s e 2 novas tentativas em erro de rede ou 5xx. */
export async function enviarArquivo(uploadUrl: string, caminhoLocal: string, tamanho: number): Promise<void> {
  const { intervalos } = partesDoArquivo(tamanho);
  const fh = await open(caminhoLocal, "r");
  try {
    for (const [i, [ini, fim]] of intervalos.entries()) {
      const buf = Buffer.alloc(fim - ini + 1);
      const { bytesRead } = await fh.read(buf, 0, buf.length, ini);
      if (bytesRead !== buf.length) throw new ErroTikTok(`arquivo menor que o esperado (parte ${i + 1})`, "file_format_check_failed", 0);
      for (let tentativa = 0; ; tentativa++) {
        try {
          const res = await fetch(uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": "video/mp4", "Content-Length": String(buf.length), "Content-Range": `bytes ${ini}-${fim}/${tamanho}` },
            body: buf,
            signal: AbortSignal.timeout(120_000),
          });
          if (res.ok) break;
          const passageiro = res.status >= 500;
          console.warn(`[tiktok] upload parte ${i + 1}/${intervalos.length}: HTTP ${res.status}`);
          if (!passageiro || tentativa >= 2) throw new ErroTikTok(`upload recusado na parte ${i + 1} (HTTP ${res.status})`, passageiro ? "internal_error" : "invalid_params", res.status);
        } catch (err) {
          if (err instanceof ErroTikTok) throw err;
          console.warn(`[tiktok] upload parte ${i + 1}/${intervalos.length}: rede (${String((err as Error)?.message ?? err).slice(0, 120)})`);
          if (tentativa >= 2) throw new ErroTikTok(`upload sem resposta na parte ${i + 1}`, "rede", 0);
        }
        await dormir(2000 * (tentativa + 1));
      }
    }
  } finally {
    await fh.close();
  }
  console.log(`[tiktok] upload concluído (${intervalos.length} parte(s))`);
}

export type StatusTikTok = "PROCESSING_UPLOAD" | "PROCESSING_DOWNLOAD" | "SEND_TO_USER_INBOX" | "PUBLISH_COMPLETE" | "FAILED";

/** Onde está o envio. `postId` = id público do vídeo (só quando publicado e público). */
export async function statusPublicacao(token: string, publishId: string): Promise<{ status: StatusTikTok | string; motivo: string | null; postId: string | null }> {
  const d = await chamar<{ status?: string; fail_reason?: string; publicaly_available_post_id?: (string | number)[] }>("/v2/post/publish/status/fetch/", token, { publish_id: publishId });
  const id = d.publicaly_available_post_id?.[0];
  return { status: d.status ?? "", motivo: d.fail_reason ?? null, postId: id !== undefined && id !== null ? String(id) : null };
}
