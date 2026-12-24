// Pedido pelo próprio site (/anuncie/pedir): o cliente informa nome e e-mail e recebe o link pessoal. Abrir o link é a
// confirmação do e-mail. Antispam sem chave externa: campo isca, carimbo de tempo assinado, limites por IP / e-mail /
// total do dia e chave liga/desliga no painel. Núcleo, igual nos 4 sites. Plano: docs/patrocinado-v2.md (D1–D5, P2-14).
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { adminConfig, clientIp, sameOrigin } from "~/lib/admin/auth.server";
import { mailConfigured, sendMail } from "~/lib/mail.server";
import { absoluteUrl } from "~/lib/site";
import { avisarCliente, avisarNovoPedidoSite } from "./avisos.server";
import { AUTO, ROTA_INICIO } from "./config";
import { exec, json, query } from "./db";
import { criarPedido, evento } from "./pedidos.server";
import type { LeadPedido, Pedido } from "./tipos";

const CHAVE_LIGA = "sponsored_selfservice";

export const TIPOS_LEAD = ["jogo", "loja", "evento", "outro"] as const;

// ---------------------------------------------------------------- liga/desliga e contadores

export async function selfserviceLigado(): Promise<boolean> {
  try {
    const [r] = await query<{ value: unknown }>("SELECT value FROM settings WHERE name = ?", [CHAVE_LIGA]);
    return r ? json<unknown>(r.value, true) !== false : true; // sem registro = ligado
  } catch {
    return false;
  }
}

export async function definirSelfservice(ligado: boolean) {
  await exec("INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [CHAVE_LIGA, JSON.stringify(ligado)]);
}

/** A página de pedido está aberta? (chave ligada, SMTP configurado e segredo para assinar o carimbo). */
export async function autoatendimentoAberto(): Promise<boolean> {
  return mailConfigured() && Boolean(adminConfig().secret) && (await selfserviceLigado());
}

const contadores = { desde: new Date().toISOString(), criados: 0, barrados: 0 };
let avisoGlobalEm = "";

/** Contadores desde o último início do app (o painel mostra "desde DD/MM HH:MM"). */
export const contadoresSite = () => ({ ...contadores });

// ---------------------------------------------------------------- carimbo e hash

const segredo = () => adminConfig().secret ?? "";
const assinar = (ts: string) => createHmac("sha256", segredo()).update(`carimbo:${ts}`).digest("hex").slice(0, 32);

/** "<ms>.<assinatura>": vai num campo escondido do formulário. */
export function carimbo(): string {
  const ts = String(Date.now());
  return `${ts}.${assinar(ts)}`;
}

/** Assinatura certa, formulário aberto há mais de AUTO.minSegundos e menos de AUTO.maxIdadeHoras. */
export function carimboValido(t: unknown): boolean {
  const [ts, sig] = String(t ?? "").split(".");
  if (!ts || !sig || !/^\d{10,15}$/.test(ts) || !segredo()) return false;
  const esperado = Buffer.from(assinar(ts));
  const recebido = Buffer.from(sig);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return false;
  const idade = Date.now() - Number(ts);
  return idade >= AUTO.minSegundos * 1000 && idade <= AUTO.maxIdadeHoras * 3600_000;
}

export const ipHash = (request: Request) => createHash("sha256").update(`${clientIp(request)}|${segredo()}`).digest("hex");

// ---------------------------------------------------------------- validação

/** Nome sem cara de spam: sem endereço, @, ".com"/".br" nem número comprido. */
export function nomeValido(nome: string): boolean {
  const n = nome.trim();
  if (n.length < 2 || n.length > 60) return false;
  if (/https?:|www\.|@|\.com|\.br|\.net|\.org/i.test(n)) return false;
  if ((n.match(/\d/g) ?? []).length > 4) return false;
  return true;
}

export type ResultadoPedido = { ok: true } | { erros: string[] } | { erro: "limite" };

const barrar = (): ResultadoPedido => {
  contadores.barrados++;
  return { ok: true }; // mesma resposta de sempre: não revela nada ao robô
};

/** Processa o formulário de /anuncie/pedir. */
export async function pedirPeloSite(request: Request, f: FormData): Promise<ResultadoPedido> {
  // 1. Desligado ou sem como mandar e-mail: a tela mostra o caminho por e-mail.
  if (!(await autoatendimentoAberto())) return { erros: ["No momento, os pedidos são feitos por e-mail."] };
  // 2. Origem, isca e carimbo: barra em silêncio.
  if (!sameOrigin(request)) return barrar();
  if (String(f.get("empresa") ?? "").trim() || !carimboValido(f.get("t"))) return barrar();

  // 3. Validação.
  const nome = String(f.get("nome") ?? "").replace(/\s+/g, " ").trim();
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const tipo = String(f.get("tipo") ?? "") as LeadPedido["tipo"];
  const link = String(f.get("link") ?? "").trim();
  const erros: string[] = [];
  if (!nomeValido(nome)) erros.push("Informe seu nome (sem endereço de site, @ nem números).");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) erros.push("Informe um e-mail válido.");
  if (!TIPOS_LEAD.includes(tipo)) erros.push("Escolha o que você quer divulgar.");
  if (link && (!/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(link) || link.length > 300)) erros.push("O link precisa começar com https://.");
  if (f.get("termos") !== "1") erros.push("Confirme que leu o que não aceitamos.");
  if (erros.length) return { erros };

  // 4. Limites (contagem no banco: vale mesmo se o app reiniciar).
  const hash = ipHash(request);
  const [lim] = await query<{ hora: number; dia: number; total: number }>(
    `SELECT SUM(ip_hash = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR) AS hora,
            SUM(ip_hash = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 24 HOUR) AS dia,
            COUNT(*) AS total
       FROM sponsored_orders WHERE origin = 'site' AND created_at > UTC_TIMESTAMP() - INTERVAL 24 HOUR`,
    [hash, hash],
  );
  if (Number(lim?.hora ?? 0) >= AUTO.porIpHora || Number(lim?.dia ?? 0) >= AUTO.porIpDia || Number(lim?.total ?? 0) >= AUTO.globalDia) {
    contadores.barrados++;
    if (Number(lim?.total ?? 0) >= AUTO.globalDia) await avisarLimiteGlobal();
    return { erro: "limite" };
  }

  // 5. Já existe pedido aberto para o e-mail: reenvia o mesmo link (com limite) em vez de criar outro.
  const [aberto] = await query<{ id: number }>(
    `SELECT id FROM sponsored_orders WHERE contact_email = ? AND status IN ('aguardando_envio','ajuste') AND link_expires_at > UTC_TIMESTAMP() ORDER BY id DESC LIMIT 1`,
    [email],
  );
  if (aberto) {
    const [r] = await query<{ n: number; ultimo: string | null; minutos: number | null }>(
      `SELECT COUNT(*) AS n, MAX(created_at) AS ultimo, TIMESTAMPDIFF(MINUTE, MAX(created_at), UTC_TIMESTAMP()) AS minutos
         FROM sponsored_events WHERE order_id = ? AND kind = 'reenviado' AND created_at > UTC_TIMESTAMP() - INTERVAL 24 HOUR`,
      [aberto.id],
    );
    if (Number(r?.n ?? 0) < AUTO.reenviosPorEmailDia && (r?.minutos == null || Number(r.minutos) >= 10)) {
      await evento(aberto.id, "reenviado");
      await avisarCliente(aberto.id);
    }
    return { ok: true };
  }

  // 6. Pedido novo.
  const lead: LeadPedido = { tipo, ...(link ? { link } : {}) };
  const { id } = await criarPedido({
    contactEmail: email,
    contactName: nome,
    adminNote: `Pelo site: ${tipo}${link ? ` · ${link}` : ""}`,
    origin: "site",
    ipHash: hash,
    lead,
  });
  contadores.criados++;
  await avisarCliente(id);
  return { ok: true };
}

async function avisarLimiteGlobal() {
  const hoje = new Date().toISOString().slice(0, 10);
  if (avisoGlobalEm === hoje) return;
  avisoGlobalEm = hoje;
  await sendMail({
    subject: "[Patrocinado] Limite diário de pedidos pelo site atingido",
    text: `Hoje já chegaram ${AUTO.globalDia} pedidos pelo formulário ${absoluteUrl(ROTA_INICIO)}. Os próximos ficam barrados até amanhã.
Se for spam, desligue a chave "Aceitar pedidos pelo site" em ${absoluteUrl("/admin/anuncios/ajustes")}.`,
  });
}

// ---------------------------------------------------------------- abertura do link

/** Primeira abertura do link de um pedido do site: confirma o e-mail e avisa o dono. Idempotente. */
export async function confirmarAbertura(p: Pedido): Promise<void> {
  if (p.origin !== "site" || p.emailConfirmedAt) return;
  const r = await exec("UPDATE sponsored_orders SET email_confirmed_at = UTC_TIMESTAMP() WHERE id = ? AND email_confirmed_at IS NULL", [p.id]);
  if (!r.affected) return;
  await evento(p.id, "confirmado");
  await avisarNovoPedidoSite(p.id);
}

/** Pedidos do site criados hoje (horário de Brasília) e quantos já tiveram o link aberto. */
export async function contagemSiteHoje(): Promise<{ pedidos: number; abertos: number }> {
  const [r] = await query<{ pedidos: number; abertos: number | null }>(
    `SELECT COUNT(*) AS pedidos, SUM(email_confirmed_at IS NOT NULL) AS abertos FROM sponsored_orders
      WHERE origin = 'site' AND DATE(CONVERT_TZ(created_at, '+00:00', '-03:00')) = DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '-03:00'))`,
  );
  return { pedidos: Number(r?.pedidos ?? 0), abertos: Number(r?.abertos ?? 0) };
}
