// Conta do TikTok e configurações da automação (linha 'tiktok' de social_accounts), docs/tiktok.md (TT7). Genérico.
// Tokens criptografados com a SOCIAL_KEY (cripto.server.ts). O token de acesso vale ~24 h: tokenTikTok() renova sozinho.
import { TIKTOK } from "../config";
import { horaBR } from "../core/agenda";
import { db, exec, query } from "../db";
import { chaveOk, cifrar, decifrar } from "./cripto.server";
import { creatorInfo, ErroTikTok, renovarToken, revogar, trocarCodigo, usuario, type Tokens } from "./tiktok.server";

export interface OpcoesTikTok {
  /** "rascunho" = caixa de entrada do app (o dono publica no celular); "direto" = publica pela API. */
  modo: "rascunho" | "direto";
  /** Privacidade padrão do automático no modo direto. Nunca tem valor inicial (diretrizes do TikTok). */
  privacidade: string | null;
  comentarios: boolean;
  dueto: boolean;
  costura: boolean;
  /** Rótulo de conteúdo gerado por IA (narração sintética). */
  ia: boolean;
  /** Quadro da capa, em milissegundos. */
  capaMs: number;
  /** App aprovado na auditoria do TikTok (libera as privacidades públicas). */
  auditado: boolean;
}

export const OPCOES_PADRAO: OpcoesTikTok = { modo: "rascunho", privacidade: null, comentarios: true, dueto: false, costura: false, ia: true, capaMs: 500, auditado: false };

export interface ContaTikTok {
  account_id: string | null;
  username: string | null;
  avatar_url: string | null;
  token_status: "none" | "ok" | "invalid";
  token_expires_at: string | null;
  token_refreshed_at: string | null;
  refresh_expires_at: string | null;
  scopes: string | null;
  enabled: boolean;
  test_mode: boolean;
  daily_limit: number;
  min_gap_minutes: number;
  start_hour: number;
  end_hour: number;
  paused_until: string | null;
  note: string | null;
  options: OpcoesTikTok;
  hasToken: boolean;
}

type Linha = Omit<ContaTikTok, "enabled" | "test_mode" | "options" | "hasToken"> & { enabled: number; test_mode: number; options: unknown; token_enc: string | null; refresh_enc: string | null };

const lerJson = (v: unknown): Record<string, unknown> => {
  try {
    return (typeof v === "string" ? JSON.parse(v) : v) ?? {};
  } catch {
    return {};
  }
};

/** Junta o que está gravado com os padrões (campo faltando = padrão; tipo errado = padrão). */
export function normalizarOpcoes(v: unknown): OpcoesTikTok {
  const o = lerJson(v);
  const bool = (k: keyof OpcoesTikTok) => (typeof o[k] === "boolean" ? (o[k] as boolean) : (OPCOES_PADRAO[k] as boolean));
  return {
    modo: o.modo === "direto" ? "direto" : "rascunho",
    privacidade: typeof o.privacidade === "string" && o.privacidade ? o.privacidade : null,
    comentarios: bool("comentarios"),
    dueto: bool("dueto"),
    costura: bool("costura"),
    ia: bool("ia"),
    capaMs: Number.isFinite(Number(o.capaMs)) ? Math.max(0, Math.round(Number(o.capaMs))) : OPCOES_PADRAO.capaMs,
    auditado: bool("auditado"),
  };
}

export async function getContaTikTok(): Promise<ContaTikTok> {
  const [r] = await query<Linha>(
    `SELECT account_id, username, avatar_url, token_status, token_expires_at, token_refreshed_at, refresh_expires_at, scopes, enabled, test_mode,
            daily_limit, min_gap_minutes, start_hour, end_hour, paused_until, note, options, token_enc, refresh_enc
       FROM social_accounts WHERE network = 'tiktok'`,
  );
  if (!r) throw new Error("conta do TikTok não existe (migration 023?)");
  const { token_enc, refresh_enc, ...resto } = r;
  return { ...resto, enabled: !!r.enabled, test_mode: !!r.test_mode, options: normalizarOpcoes(r.options), hasToken: !!token_enc && !!refresh_enc };
}

async function gravarTokens(t: Tokens) {
  await exec(
    `UPDATE social_accounts SET token_enc = ?, refresh_enc = ?, token_status = 'ok', token_refreshed_at = UTC_TIMESTAMP(),
       token_expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND), refresh_expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND),
       scopes = COALESCE(NULLIF(?, ''), scopes) WHERE network = 'tiktok'`,
    [cifrar(t.accessToken), cifrar(t.refreshToken), t.expiraEmSeg, t.refreshExpiraEmSeg, t.escopos],
  );
}

export async function marcarTikTokInvalido(nota: string) {
  await exec("UPDATE social_accounts SET token_status = 'invalid', note = ? WHERE network = 'tiktok'", [nota.slice(0, 480)]);
}

/** Início do próximo dia de Brasília, em UTC (formato do MySQL). */
function proximoDiaBR(agora = new Date()): string {
  const amanha = new Date(`${horaBR(agora).dia}T03:00:00Z`);
  amanha.setUTCDate(amanha.getUTCDate() + 1);
  return amanha.toISOString().slice(0, 19).replace("T", " ");
}

/** Pausa a automação por algumas horas, ou até o começo do próximo dia de Brasília. */
export async function pausarTikTok(quanto: number | "amanha", nota: string) {
  if (quanto === "amanha") await exec("UPDATE social_accounts SET paused_until = ?, note = ? WHERE network = 'tiktok'", [proximoDiaBR(), nota.slice(0, 480)]);
  else await exec("UPDATE social_accounts SET paused_until = DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE), note = ? WHERE network = 'tiktok'", [Math.round(quanto * 60), nota.slice(0, 480)]);
}

const REAUTORIZAR = "O acesso ao TikTok venceu ou foi revogado: reconecte em /admin/tiktok.";

/**
 * Token de acesso pronto para usar. Se faltar menos de 2 h para vencer (ou `forcar`, depois de um access_token_invalid),
 * renova com o refresh token, uma renovação por vez (GET_LOCK). Refresh recusado = conta inválida e nota no painel.
 */
export async function tokenTikTok(opts: { forcar?: boolean } = {}): Promise<string | null> {
  const ler = async () => {
    const [r] = await query<{ token_enc: string | null; refresh_enc: string | null; status: string; faltaMin: number | null }>(
      "SELECT token_enc, refresh_enc, token_status AS status, TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), token_expires_at) AS faltaMin FROM social_accounts WHERE network = 'tiktok'",
    );
    return r;
  };
  const r = await ler();
  if (!r?.token_enc || !r.refresh_enc || r.status === "invalid") return null;
  const precisa = (x: typeof r) => opts.forcar || x.faltaMin === null || Number(x.faltaMin) < 120;
  if (!precisa(r)) return decifrarOuNulo(r.token_enc);

  const conn = await db().getConnection();
  try {
    const [[lock]] = (await conn.query("SELECT GET_LOCK('tiktok_token', 5) AS ok")) as unknown as [[{ ok: number }]];
    if (!lock?.ok) return decifrarOuNulo(r.token_enc); // outra execução está renovando: usa o atual
    try {
      const atual = await ler(); // outra execução pode ter renovado enquanto esperava
      if (!atual?.refresh_enc) return null;
      if (!opts.forcar && !precisa(atual)) return decifrarOuNulo(atual.token_enc);
      if (opts.forcar && atual.token_enc !== r.token_enc) return decifrarOuNulo(atual.token_enc);
      const refresh = decifrarOuNulo(atual.refresh_enc);
      if (!refresh) {
        await marcarTikTokInvalido(REAUTORIZAR);
        return null;
      }
      try {
        const novo = await renovarToken(refresh);
        await gravarTokens(novo);
        console.log("[tiktok] token renovado");
        return novo.accessToken;
      } catch (e) {
        if (e instanceof ErroTikTok && (e.codigo === "access_token_invalid" || e.codigo === "invalid_grant" || (e.http >= 400 && e.http < 500))) {
          await marcarTikTokInvalido(REAUTORIZAR);
          return null;
        }
        // Rede ou erro do TikTok: usa o atual enquanto ainda vale; a próxima chamada tenta renovar de novo.
        console.warn(`[tiktok] renovação falhou (${(e as Error).message?.slice(0, 120)}); uso o token atual`);
        return atual.faltaMin !== null && Number(atual.faltaMin) > 0 ? decifrarOuNulo(atual.token_enc) : null;
      }
    } finally {
      await conn.query("SELECT RELEASE_LOCK('tiktok_token')");
    }
  } finally {
    conn.release();
  }
}

function decifrarOuNulo(v: string | null): string | null {
  if (!v) return null;
  try {
    return decifrar(v);
  } catch {
    return null;
  }
}

/** Callback do login: troca o código, busca nome/@/foto e guarda tudo criptografado. */
export async function conectarComCodigo(code: string, codeVerifier?: string): Promise<{ username: string | null; nome: string }> {
  if (!chaveOk()) throw new Error("SOCIAL_KEY ausente ou inválida: cadastre a variável no Coolify antes de conectar");
  const t = await trocarCodigo(code, codeVerifier);
  let nome = "";
  let username: string | null = null;
  let avatar: string | null = null;
  try {
    const u = await usuario(t.accessToken);
    [nome, username, avatar] = [u.nome, u.username, u.avatar];
  } catch {
    try {
      const ci = await creatorInfo(t.accessToken);
      [nome, username, avatar] = [ci.creator_nickname ?? "", ci.creator_username ?? null, ci.creator_avatar_url ?? null];
    } catch {
      /* sem perfil: conecta mesmo assim */
    }
  }
  await gravarTokens(t);
  await exec("UPDATE social_accounts SET account_id = ?, username = ?, avatar_url = ?, paused_until = NULL, note = NULL WHERE network = 'tiktok'", [t.openId || null, username, avatar]);
  return { username, nome };
}

/** Desconecta: revoga no TikTok (erro ignorado), limpa os tokens e desliga a automação. */
export async function desconectarTikTok() {
  const [r] = await query<{ token_enc: string | null }>("SELECT token_enc FROM social_accounts WHERE network = 'tiktok'");
  const token = decifrarOuNulo(r?.token_enc ?? null);
  if (token) await revogar(token).catch(() => undefined);
  await exec(
    `UPDATE social_accounts SET token_enc = NULL, refresh_enc = NULL, token_status = 'none', token_expires_at = NULL, refresh_expires_at = NULL,
       token_refreshed_at = NULL, scopes = NULL, account_id = NULL, username = NULL, avatar_url = NULL, enabled = 0 WHERE network = 'tiktok'`,
  );
}

export interface ConfigTikTok {
  enabled: boolean;
  test_mode: boolean;
  daily_limit: number;
  min_gap_minutes: number;
  start_hour: number;
  end_hour: number;
  options: OpcoesTikTok;
}

/** Confere os limites do painel. Devolve a mensagem do primeiro problema, ou null. */
export function validarConfigTikTok(c: ConfigTikTok): string | null {
  const int = (n: number) => Number.isInteger(n);
  if (!int(c.daily_limit) || c.daily_limit < 1 || c.daily_limit > 5) return "Por dia: de 1 a 5.";
  if (c.options.modo === "rascunho" && c.daily_limit > 3) return "No modo rascunho, no máximo 3 por dia (o TikTok recusa muitos rascunhos esperando).";
  if (!int(c.min_gap_minutes) || c.min_gap_minutes < 60 || c.min_gap_minutes > 720) return "Intervalo: de 60 a 720 minutos.";
  if (![c.start_hour, c.end_hour].every((h) => int(h) && h >= 0 && h <= 23)) return "Horas: de 0 a 23.";
  if (c.start_hour >= c.end_hour) return "O início da janela precisa ser antes do fim.";
  return null;
}

export async function salvarConfigTikTok(c: ConfigTikTok) {
  const erro = validarConfigTikTok(c);
  if (erro) throw new Error(erro);
  await exec(
    "UPDATE social_accounts SET enabled = ?, test_mode = ?, daily_limit = ?, min_gap_minutes = ?, start_hour = ?, end_hour = ?, options = ? WHERE network = 'tiktok'",
    [c.enabled ? 1 : 0, c.test_mode ? 1 : 0, c.daily_limit, c.min_gap_minutes, c.start_hour, c.end_hour, JSON.stringify(normalizarOpcoes(c.options))],
  );
}

/** Padrões da automação vindos de app/marca.ts (para o painel mostrar quando a linha ainda não tem valor). */
export const LIMITES_PADRAO = TIKTOK.limites;
