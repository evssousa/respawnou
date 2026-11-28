// E-mail de saída por SMTP (Zoho Mail: uma conta, admin@animeprofile.com.br, com o apelido contato@ de cada site).
// Sem as variáveis, não envia nada e o site segue normal. Variáveis (Coolify, só Runtime): SMTP_HOST (smtppro.zoho.com),
// SMTP_PORT (465), SMTP_USER (admin@animeprofile.com.br), SMTP_PASSWORD (senha de aplicativo do Zoho), MAIL_FROM
// ("Respawnou <contato@respawnou.com.br>"). Copiado do animeprofile, com destinatário.
import nodemailer from "nodemailer";
import { SITE } from "~/lib/site";

export function mailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

type Mail = { to?: string; replyTo?: string; subject: string; text: string; html?: string };

/** Envia um e-mail (sem "to", vai para a caixa do site). Nunca lança: falha vira linha no log e devolve false. */
export async function sendMail({ to, replyTo, subject, text, html }: Mail): Promise<boolean> {
  if (!mailConfigured()) return false;
  try {
    const port = Number(process.env.SMTP_PORT) || 465;
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM || `${SITE.name} <${process.env.SMTP_USER}>`,
      to: to || process.env.MAIL_TO || SITE.email,
      replyTo: replyTo || SITE.email,
      subject,
      text,
      ...(html ? { html } : {}),
    });
    return true;
  } catch (err) {
    console.error("[mail] não enviou:", (err as Error).message);
    return false;
  }
}
