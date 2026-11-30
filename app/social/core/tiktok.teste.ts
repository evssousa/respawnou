// Teste puro do núcleo do TikTok: npx tsx --tsconfig tsconfig.json app/social/core/tiktok.teste.ts (termina com "ok").
// Rodar de C:\ com letra maiúscula.
import assert from "node:assert";
import { TIKTOK } from "../config";
import type { EntradaSocial } from "../tipos";
import { atrasoTentativa, classificarTikTok, hashtagsTikTok, legendaTikTok, linkDoPost, MAX_LEGENDA, partesDoArquivo, podeMandarRascunho, rotuloPrivacidade } from "./tiktok";

const base: EntradaSocial = {
  postId: 7,
  section: "noticias",
  slug: "x",
  titulo: "GTA 6 ganha novo trailer com Lucia e Jason",
  excerpt: "A Rockstar mostrou o terceiro trailer do jogo. O vídeo traz cenas inéditas de Vice City e da campanha. Tem muito mais.",
  metaDescription: null,
  focusKeyword: "GTA 6",
  tags: ["GTA 6", "Rockstar"],
  plataformas: ["playstation", "xbox"],
  tag: null,
  capa: null,
  corpo: [],
  jogoNome: "GTA 6",
};

// Legenda comum: gancho, contexto, pergunta, CTA e hashtags; sem link, sem "Siga @", sem #fyp
const l = legendaTikTok(base, "N");
const blocos = l.split("\n\n");
assert.equal(blocos[0], base.titulo);
assert.ok(blocos.includes(TIKTOK.cta), "tem o CTA");
assert.ok(blocos.at(-1)!.startsWith("#"), "hashtags no fim");
assert.ok(!/siga @|https?:\/\/|#fyp|#foryou|#viral/i.test(l), "sem Siga @, link ou #fyp");
assert.ok(l.length <= MAX_LEGENDA);

// Roteiro manda no gancho e na pergunta
const lr = legendaTikTok(base, "N", { gancho: "O trailer que parou a internet", pergunta: "Vai jogar no lançamento?" });
assert.ok(lr.startsWith("O trailer que parou a internet\n\n"));
assert.ok(lr.includes("Vai jogar no lançamento?"));

// Rumor: prefixo e sem pergunta
const rumor = { ...base, titulo: "Vazamento indica remake de Bully", tags: ["rumor"] };
const lrm = legendaTikTok(rumor, "N");
assert.ok(lrm.startsWith("RUMOR: Vazamento indica remake de Bully"));
assert.ok(!/\?/.test(lrm), "rumor sem pergunta");
assert.ok(legendaTikTok({ ...rumor, titulo: "Rumor: Bully 2 existe" }, "N").startsWith("Rumor: Bully 2 existe"), "não duplica o RUMOR");

// Contexto que repete o gancho some
const repetido = { ...base, excerpt: base.titulo + "." };
assert.equal(legendaTikTok(repetido, "N").split("\n\n")[1] !== base.titulo + ".", true);

// Estourou 2.200: corta contexto (e pergunta), mantém CTA e hashtags
const enorme = { ...base, titulo: "Título ".repeat(5) + "x", excerpt: "Frase longa de contexto. ".repeat(200) };
const le = legendaTikTok(enorme, "N", { gancho: "G".repeat(2100), pergunta: "Pergunta?" });
assert.ok(le.length <= MAX_LEGENDA, `legenda com ${le.length}`);
assert.ok(le.endsWith(hashtagsTikTok(enorme, "N").join(" ")), "hashtags ficam");
assert.ok(le.includes(TIKTOK.cta), "CTA fica");
const le2 = legendaTikTok(enorme, "N", { gancho: "G".repeat(5000) });
assert.ok(le2.length <= MAX_LEGENDA && le2.includes("…") && le2.endsWith(hashtagsTikTok(enorme, "N").join(" ")));

// Hashtags: sem repetir em caixa/acento diferente, sem as proibidas, no máximo 5
const tags = hashtagsTikTok(base, "N");
assert.ok(tags.length <= 5 && tags.length >= 2);
assert.equal(new Set(tags.map((t) => t.toLowerCase())).size, tags.length);
assert.ok(tags.includes("#gamesbr"));
assert.ok(!tags.some((t) => /fyp|foryou|viral/i.test(t)));

// partesDoArquivo: soma dos intervalos = tamanho, sem buraco nem sobreposição
const MB = 1024 * 1024;
for (const tam of [3 * MB, 40 * MB, 64 * MB, 64 * MB + 1, 150 * MB, 127 * MB + 5]) {
  const p = partesDoArquivo(tam);
  assert.equal(p.intervalos.length, p.total);
  assert.equal(p.intervalos[0][0], 0);
  assert.equal(p.intervalos.at(-1)![1], tam - 1);
  let soma = 0;
  p.intervalos.forEach(([a, b], i) => {
    if (i) assert.equal(a, p.intervalos[i - 1][1] + 1, "sem buraco/sobreposição");
    soma += b - a + 1;
  });
  assert.equal(soma, tam);
  if (tam <= 64 * MB) assert.deepEqual([p.total, p.chunk], [1, tam]);
  else assert.equal(p.chunk, 10 * MB);
}
assert.equal(partesDoArquivo(150 * MB).total, 15);
assert.equal(partesDoArquivo(64 * MB + 1).total, 6); // a última absorve o resto (14 MB + 1 byte)
assert.throws(() => partesDoArquivo(0));

// classificarTikTok: cada código da tabela
const cl = (c: string, h = 400) => classificarTikTok(c, h);
assert.equal(cl("access_token_invalid", 401).acao, "renovar");
assert.equal(cl("scope_not_authorized").acao, "token");
assert.deepEqual([cl("rate_limit_exceeded", 429).acao, cl("rate_limit_exceeded", 429).atrasoMin], ["limite", 10]);
assert.deepEqual([cl("spam_risk_too_many_posts").acao, cl("spam_risk_too_many_posts").atrasoMin], ["pausa", "dia"]);
assert.deepEqual([cl("spam_risk_too_many_pending_share").acao, cl("spam_risk_too_many_pending_share").atrasoMin], ["pausa", 1440]);
assert.deepEqual([cl("spam_risk_user_banned_from_posting").acao, cl("spam_risk_user_banned_from_posting").atrasoMin], ["bloqueio", 1440]);
assert.equal(cl("reached_active_user_cap").acao, "pausa");
assert.equal(cl("unaudited_client_can_only_post_to_private_accounts").acao, "falhar");
assert.equal(cl("privacy_level_option_mismatch").acao, "falhar");
assert.equal(cl("url_ownership_unverified").acao, "falhar");
for (const c of ["invalid_params", "file_format_check_failed", "duration_check_failed", "frame_rate_check_failed", "picture_size_check_failed"]) assert.equal(cl(c).acao, "falhar", c);
assert.equal(classificarTikTok("internal_error", 500).acao, "tentar");
assert.equal(classificarTikTok(null, 503).acao, "tentar");
assert.equal(classificarTikTok(undefined, 0).acao, "tentar"); // tempo esgotado
assert.ok(cl("spam_risk_too_many_pending_share").aviso);
assert.deepEqual([1, 2, 3, 4].map(atrasoTentativa), [15, 60, 240, null]);

// Rótulos, link e limite de rascunhos
assert.equal(rotuloPrivacidade("SELF_ONLY"), "Só eu");
assert.equal(rotuloPrivacidade("PUBLIC_TO_EVERYONE"), "Todos");
assert.equal(rotuloPrivacidade("OUTRO"), "OUTRO");
assert.equal(linkDoPost("@respawnou", "123"), "https://www.tiktok.com/@respawnou/video/123");
assert.equal(podeMandarRascunho(3, 4), true);
assert.equal(podeMandarRascunho(4, 4), false);
assert.equal(podeMandarRascunho(0), true);

console.log("ok");
