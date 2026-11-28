// Modelo dos e-mails do patrocinado (HTML com estilos na linha, em tabelas, para funcionar no Gmail, Outlook e celular)
// + versão em texto simples. ESPECÍFICO DO SITE: cores e nome vêm daqui (ao copiar, troque MARCA).
import { REDE, ROTA_TERMOS, SITE_NOME } from "./config";

const MARCA = { nome: SITE_NOME, fundo: "#060807", destaque: "#c8ff2e", texto: "#1d2420", apoio: "#5f6b5c", linha: "#e3e8df", url: "https://respawnou.com.br" };

export interface Email {
  assunto: string;
  /** Texto curto que aparece ao lado do assunto na caixa de entrada. */
  resumo: string;
  titulo: string;
  saudacao: string;
  paragrafos: string[];
  /** Lista com marcador (motivos do ajuste/recusa). */
  lista?: string[];
  /** Valor em destaque (ex.: "R$ 49,90"). */
  destaque?: string;
  botao?: { rotulo: string; url: string };
  detalhes?: [string, string][];
  rodape?: string[];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** **texto** vira negrito (só nos textos fixos do modelo; o que vem do cliente já chega escapado). */
const rico = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

export function html(e: Email): string {
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${MARCA.texto}">${rico(t)}</p>`;
  const detalhes = e.detalhes?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border:1px solid ${MARCA.linha};border-radius:8px;border-collapse:separate">
${e.detalhes
  .map(
    ([k, v], i) =>
      `<tr><td style="padding:10px 14px;font-size:13px;color:${MARCA.apoio};${i ? `border-top:1px solid ${MARCA.linha};` : ""}width:40%">${esc(k)}</td><td style="padding:10px 14px;font-size:14px;color:${MARCA.texto};font-weight:600;${i ? `border-top:1px solid ${MARCA.linha};` : ""}">${esc(v)}</td></tr>`,
  )
  .join("\n")}
</table>`
    : "";
  const lista = e.lista?.length
    ? `<ul style="margin:0 0 16px;padding-left:20px">${e.lista.map((t) => `<li style="margin:0 0 6px;font-size:15px;line-height:1.5;color:${MARCA.texto}">${esc(t)}</li>`).join("")}</ul>`
    : "";
  const destaque = e.destaque ? `<p style="margin:0 0 20px;font-size:36px;font-weight:800;color:${MARCA.texto};letter-spacing:-0.5px">${esc(e.destaque)}</p>` : "";
  const botao = e.botao
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:6px;background:${MARCA.destaque}">
<a href="${esc(e.botao.url)}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:${MARCA.fundo};text-decoration:none;border-radius:6px">${esc(e.botao.rotulo)} &rarr;</a>
</td></tr></table>
<p style="margin:0 0 20px;font-size:12px;line-height:1.5;color:${MARCA.apoio}">Se o botão não abrir, copie este endereço: <a href="${esc(e.botao.url)}" style="color:${MARCA.apoio};word-break:break-all">${esc(e.botao.url)}</a></p>`
    : "";
  const rodape = [
    ...(e.rodape ?? []),
    "Dúvidas? É só responder este e-mail.",
    `<a href="${MARCA.url}${ROTA_TERMOS}" style="color:${MARCA.apoio}">Regras do conteúdo patrocinado</a> · ${esc(SITE_NOME)} faz parte da ${esc(REDE.replace("REDE ", "Rede ").replace("KEST", "Kest"))}.`,
  ];
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(e.assunto)}</title></head>
<body style="margin:0;padding:0;background:#f2f4ef;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(e.resumo)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4ef"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="background:${MARCA.fundo};padding:22px 28px">
<a href="${MARCA.url}" style="text-decoration:none;font-size:24px;font-weight:900;letter-spacing:1px;color:#eef3ea;text-transform:uppercase">${esc(MARCA.nome)}<span style="color:${MARCA.destaque}">.</span></a>
<div style="margin-top:4px;font-family:'Courier New',monospace;font-size:11px;font-weight:700;color:${MARCA.destaque};letter-spacing:1px">&gt; PUBLICIDADE</div>
</td></tr>
<tr><td style="padding:32px 28px 8px">
<h1 style="margin:0 0 20px;font-size:24px;line-height:1.25;color:${MARCA.texto}">${esc(e.titulo)}</h1>
${p(e.saudacao)}
${e.paragrafos.map(p).join("\n")}
${lista}${destaque}${botao}${detalhes}
</td></tr>
<tr><td style="padding:18px 28px 26px;border-top:1px solid ${MARCA.linha}">
${rodape.map((t) => `<p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:${MARCA.apoio}">${t.startsWith("<a ") ? t : rico(t)}</p>`).join("\n")}
</td></tr>
</table>
<p style="margin:16px 0 0;font-size:11px;color:#8a9787">${esc(SITE_NOME)} · ${esc(MARCA.url.replace("https://", ""))}</p>
</td></tr></table>
</body></html>`;
}

export function texto(e: Email): string {
  const linhas = [
    e.titulo.toUpperCase(),
    "",
    e.saudacao,
    "",
    ...e.paragrafos.flatMap((t) => [t.replace(/\*\*/g, ""), ""]),
    ...(e.lista?.length ? [...e.lista.map((t) => `- ${t}`), ""] : []),
    ...(e.destaque ? [e.destaque, ""] : []),
    ...(e.botao ? [`${e.botao.rotulo}: ${e.botao.url}`, ""] : []),
    ...(e.detalhes?.length ? [...e.detalhes.map(([k, v]) => `${k}: ${v}`), ""] : []),
    ...(e.rodape ?? []).map((t) => t.replace(/\*\*/g, "")),
    "Dúvidas? É só responder este e-mail.",
    `— ${SITE_NOME}`,
  ];
  return linhas.join("\n");
}
