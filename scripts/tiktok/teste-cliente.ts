// Teste do cliente do TikTok contra a API simulada (docs/tiktok.md, TT6). Sem banco e sem conta real.
// Uso (de C:\ com letra maiúscula): npx tsx --tsconfig tsconfig.json scripts/tiktok/teste-cliente.ts  → termina com "ok".
// O teste da fila com o banco (cenários na tabela social_posts) entra no TT9, com este mesmo mock.
import assert from "node:assert";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classificarTikTok } from "../../app/social/core/tiktok";
import { creatorInfo, enviarArquivo, ErroTikTok, iniciarVideo, renovarToken, revogar, statusPublicacao, trocarCodigo, urlAutorizacao, usuario } from "../../app/social/server/tiktok.server";
import { cookieApagar, cookieState, estadoConfere, lerCookieState, novoState, voltar } from "../../app/social/server/tiktok-oauth.server";
import { iniciarMock } from "./mock-api";

const mock = await iniciarMock(0); // porta livre
process.env.TIKTOK_API_BASE = mock.base;
process.env.TIKTOK_AUTH_URL = `${mock.base}/auth`;
process.env.TIKTOK_CLIENT_KEY = "chave-teste";
process.env.TIKTOK_CLIENT_SECRET = "segredo-teste";
process.env.TIKTOK_REDIRECT_URI = "https://exemplo.test/admin/tiktok/callback";

const pasta = await mkdtemp(join(tmpdir(), "tiktok-teste-"));
const erroDe = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    assert.ok(e instanceof ErroTikTok, `esperava ErroTikTok, veio ${e}`);
    return e;
  }
  assert.fail("deveria ter dado erro");
};

try {
  // 1) OAuth: link, troca do código, renovação, revogação
  const link = new URL(urlAutorizacao("estado-1", "desafio"));
  assert.equal(link.searchParams.get("client_key"), "chave-teste");
  assert.equal(link.searchParams.get("scope"), "user.info.basic,video.upload,video.publish");
  assert.equal(link.searchParams.get("redirect_uri"), "https://exemplo.test/admin/tiktok/callback");
  assert.equal(link.searchParams.get("state"), "estado-1");
  assert.equal(link.searchParams.get("code_challenge_method"), "S256");
  // A "tela de login" do mock volta ao redirect_uri com code e o mesmo state (o callback confere com o cookie).
  const volta = await fetch(urlAutorizacao("estado-2"), { redirect: "manual" });
  const destino = new URL(volta.headers.get("location") ?? "");
  assert.equal(`${destino.origin}${destino.pathname}`, "https://exemplo.test/admin/tiktok/callback");
  assert.deepEqual([destino.searchParams.get("code"), destino.searchParams.get("state")], ["codigo-bom", "estado-2"]);
  const st = novoState();
  assert.match(st, /^[0-9a-f]{64}$/);
  const ck = cookieState(st);
  assert.ok(/HttpOnly/.test(ck) && /Secure/.test(ck) && /SameSite=Lax/.test(ck) && /Path=\/admin\/tiktok/.test(ck) && /Max-Age=600/.test(ck));
  assert.equal(lerCookieState(`outro=1; ${ck.split(";")[0]}; x=2`), st);
  assert.equal(estadoConfere(st, st), true);
  assert.equal(estadoConfere("estado-2", st), false, "state errado é recusado");
  assert.equal(estadoConfere(null, st), false);
  assert.equal(estadoConfere(st, null), false);
  assert.ok(/Max-Age=0/.test(cookieApagar()));
  assert.equal(voltar("erro", "estado"), "/admin/tiktok?erro=estado");
  const t = await trocarCodigo("codigo-bom");
  assert.deepEqual([t.accessToken, t.refreshToken, t.openId], ["tok-1", "ref-1", "open-123"]);
  assert.ok(t.expiraEmSeg > 0 && t.refreshExpiraEmSeg > t.expiraEmSeg);
  assert.equal((await erroDe(trocarCodigo("codigo-ruim"))).codigo, "access_token_invalid"); // invalid_grant
  const r = await renovarToken("ref-1");
  assert.deepEqual([r.accessToken, r.refreshToken], ["tok-2", "ref-2"], "guarda o refresh novo");
  await revogar("tok-2"); // não lança
  const tok = "tok-2";

  // 2) Perfil e creator_info
  const u = await usuario(tok);
  assert.deepEqual([u.openId, u.username, u.nome], ["open-123", "respawnou", "Respawnou"]);
  const ci = await creatorInfo(tok);
  assert.deepEqual(ci.privacy_level_options, ["SELF_ONLY"]);
  assert.equal(ci.duet_disabled, true);
  assert.equal(ci.max_video_post_duration_sec, 600);

  // 3) Token inválido → código que a fila trata como "renovar"
  const e401 = await erroDe(creatorInfo("tok-errado"));
  assert.equal(e401.codigo, "access_token_invalid");
  assert.equal(classificarTikTok(e401.codigo, e401.http).acao, "renovar");

  // 4) Rascunho com arquivo pequeno (1 parte): init → upload → status (PROCESSING → SEND_TO_USER_INBOX)
  const pequeno = join(pasta, "pequeno.mp4");
  await writeFile(pequeno, randomBytes(300_000));
  const a = await iniciarVideo(tok, { modo: "rascunho", tamanho: 300_000 });
  assert.match(a.publishId, /^v_pub_mock_/);
  assert.equal((await statusPublicacao(tok, a.publishId)).status, "PROCESSING_UPLOAD");
  await enviarArquivo(a.uploadUrl, pequeno, 300_000);
  assert.deepEqual(mock.envios.get(a.publishId)!.partes, ["0-299999"]);
  assert.equal((await statusPublicacao(tok, a.publishId)).status, "PROCESSING_UPLOAD"); // 1ª consulta com tudo enviado
  assert.equal((await statusPublicacao(tok, a.publishId)).status, "SEND_TO_USER_INBOX");

  // 5) Direto com arquivo grande (65 MB → 6 partes de 10 MB, a última com o resto) e privacidade pública
  const MB = 1024 * 1024;
  const grande = join(pasta, "grande.mp4");
  const tamGrande = 65 * MB + 123;
  await writeFile(grande, Buffer.alloc(tamGrande, 7));
  await erroDe(iniciarVideo(tok, { modo: "direto", tamanho: 10 })); // sem postInfo
  const postInfo = { title: "Legenda #games", privacy_level: "PUBLIC_TO_EVERYONE", disable_comment: false, disable_duet: true, disable_stitch: true, video_cover_timestamp_ms: 500, is_aigc: true };
  const b = await iniciarVideo(tok, { modo: "direto", tamanho: tamGrande, postInfo });
  await enviarArquivo(b.uploadUrl, grande, tamGrande);
  const eb = mock.envios.get(b.publishId)!;
  assert.equal(eb.partes.length, 6);
  assert.equal(eb.partes.at(-1), `${50 * MB}-${tamGrande - 1}`);
  assert.equal(eb.postInfo?.is_aigc, true);
  await statusPublicacao(tok, b.publishId);
  const sb = await statusPublicacao(tok, b.publishId);
  assert.equal(sb.status, "PUBLISH_COMPLETE");
  assert.ok(sb.postId && /^7\d{18}$/.test(sb.postId), "id público como texto (sem perder precisão)");

  // 6) Upload instável: 1 resposta 503 e a mesma parte vai de novo
  mock.cenario = "upload-instavel";
  const c = await iniciarVideo(tok, { modo: "rascunho", tamanho: 300_000 });
  await enviarArquivo(c.uploadUrl, pequeno, 300_000);
  assert.equal(mock.falhasUpload, 1);
  assert.equal(mock.envios.get(c.publishId)!.recebidos, 300_000);

  // 7) Erros do init → códigos que a fila classifica
  for (const [cen, modo, codigo, acao] of [
    ["limite", "rascunho", "rate_limit_exceeded", "limite"],
    ["spam", "direto", "spam_risk_too_many_posts", "pausa"],
    ["rascunhos-cheios", "rascunho", "spam_risk_too_many_pending_share", "pausa"],
  ] as const) {
    mock.cenario = cen;
    const e = await erroDe(iniciarVideo(tok, { modo, tamanho: 1000, postInfo }));
    assert.equal(e.codigo, codigo, cen);
    assert.equal(classificarTikTok(e.codigo, e.http).acao, acao, cen);
  }

  // 8) Publica-e-erra (o caso da Meta em 26/11): upload completo, a consulta de status dá 500, mas o vídeo saiu.
  //    O cliente devolve um erro passageiro; a fila confere de novo pelo publish_id e nunca faz um init novo sem conferir.
  mock.cenario = "publica-e-erra";
  const antes = mock.inits;
  const f = await iniciarVideo(tok, { modo: "direto", tamanho: 300_000, postInfo });
  await enviarArquivo(f.uploadUrl, pequeno, 300_000);
  const e500 = await erroDe(statusPublicacao(tok, f.publishId));
  assert.equal(e500.http, 500);
  assert.equal(classificarTikTok(e500.codigo, e500.http).acao, "tentar");
  assert.equal((await statusPublicacao(tok, f.publishId)).status, "PUBLISH_COMPLETE", "a conferência seguinte mostra que saiu");
  assert.equal(mock.inits, antes + 1, "um init só");

  // 9) Rede fora: erro "rede" (passageiro)
  process.env.TIKTOK_API_BASE = "http://127.0.0.1:1";
  const er = await erroDe(creatorInfo(tok));
  assert.equal(er.codigo, "rede");
  assert.equal(classificarTikTok(er.codigo, er.http).acao, "tentar");

  console.log("ok");
} finally {
  await mock.fechar();
  await rm(pasta, { recursive: true, force: true });
}
