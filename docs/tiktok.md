# TikTok automático (Content Posting API, dentro do módulo `app/social`)

Status: ✅ fase A no ar (2026-11-29): rascunho no app funcionando em produção, público, sem auditoria. Fase B (publicar direto) opcional. TT1 a TT5 feitos, TT6 parte 1 (mock + teste do cliente); TT7 a TT13 no código (sem teste com banco); próximo: TT14 (produção em modo de teste, depende do TT0 do dono). **Decisão do dono (2026-11-29): no TikTok vão SÓ os vídeos; as matérias
em imagem (carrossel de fotos) não são enviadas. A fase C (TT19) foi cancelada e o domínio não precisa ser verificado.**
Executor: seguir TT1 a TT18 e TT20 na ordem, sem pular o "Pronto quando" de
cada passo. Base obrigatória: `docs/instagram.md` (módulo `app/social`), `docs/modulo-video.md` (vídeos prontos) e as
entradas de 2026-11-26 e 2026-11-29 de `docs/decisoes.md` (posts duplicados e limite da Meta).

## Objetivo

Levar ao TikTok, sem trabalho manual de upload, os **vídeos verticais que o módulo de vídeo já gera** (só vídeo: as matérias
em imagem não vão para o TikTok), com fila, janela, limite diário, legenda própria e proteção contra post repetido, como
no Instagram. O código fica no módulo social copiável (genérico × do site) para o animeprofile, o vibecoin e o criasite.

## Contexto

### O que existe hoje
- **Vídeos prontos** em `video_jobs` (`app/video/fila.server.ts`): MP4 1080×1920 H.264/AAC em `MEDIA_DIR/video/AAAA/MM/`
  (servido em `/media/...`), capa JPEG, `duration_s`, `captions.tiktok` já montada por `app/video/legendas.ts` (gancho +
  pergunta + "Matéria completa no link do perfil. Siga @…" + hashtags + `#gamesbr`). Hoje o dono baixa o MP4 e posta no
  TikTok à mão (fase 4 "manual" de `instagram-stories-videos.md`).
- **Reels** saem por um botão em `/admin/videos` (`publicarReel`, colunas `ig_*` em `video_jobs`, migration 016), com a
  conferência do contêiner antes de tentar de novo.
- **Fila do Instagram** em `social_posts` (`UNIQUE (post_id, network, kind)`, `kind` = `feed|story|reel`), `tick()` com
  `GET_LOCK`, `podeEnviar()` puro em `app/social/core/agenda.ts`, token criptografado em `social_accounts.token_enc`
  (AES-256-GCM, `SOCIAL_KEY`, `app/social/server/cripto.server.ts`). A migration 015 **já criou a linha
  `social_accounts.network = 'tiktok'`** (vazia).
- O `tick` roda no fim de cada `collect()` (tarefa `coletar` do Coolify, a cada 30 min, `rodarFilaSocial()` em
  `app/lib/robot/robot.server.ts`) e em `/api/cron/social`.
- Site na VPS (Coolify, `deploy-vps.md`): sem limite de processos, upload de 40 MB para fora é tranquilo.
- `conta.server.ts` e as consultas da fila do Instagram estão **amarradas a `network = 'instagram'`** — com duas
  exceções que vão quebrar quando houver linhas do TikTok (ver TT1).

### Por que muda
O TikTok é a rede de vídeo curto do público do Respawnou e o vídeo já está pronto; falta só o envio. A API oficial é
grátis, mas tem três travas que definem a ordem do plano:
1. **App não auditado publica só como privado (`SELF_ONLY`)** e com limite de usuários. Para postar público direto é
   preciso a auditoria do TikTok (exige as diretrizes de UX no painel e um vídeo de demonstração).
2. **Envio para a caixa de entrada do app (escopo `video.upload`)** não publica: o vídeo aparece como rascunho no
   celular do dono, que põe um som em alta (ajuda o alcance) e publica público. Isso funciona **antes** da auditoria.
3. ~~Fotos (carrossel)~~: fora do escopo por decisão do dono (só vídeos).

Por isso: **fase A = rascunho automático no app** (rende já, sem auditoria) → **fase B = publicação direta** (privada
até a auditoria, depois pública e automática). Sem fase C (fotos).

## Premissas da API (conferir no painel e na documentação ao implementar; anotar aqui o que mudar)

| # | Premissa | Onde conferir |
|---|---|---|
| P1 | App em developers.tiktok.com, produto **Login Kit** (web) + **Content Posting API** com as opções "Upload" (`video.upload`) e "Direct Post" (`video.publish`); escopo `user.info.basic` | Painel do app → Products / Scopes |
| P2 | OAuth 2.0: autorização em `https://www.tiktok.com/v2/auth/authorize/` (`client_key`, `scope` separado por vírgula, `response_type=code`, `redirect_uri`, `state`); troca em `POST https://open.tiktokapis.com/v2/oauth/token/` (form: `client_key`, `client_secret`, `code`, `grant_type=authorization_code`, `redirect_uri`). Resposta: `access_token` (~24 h, `expires_in`), `refresh_token` (~365 dias, `refresh_expires_in`), `open_id`, `scope`. Renovação: mesmo endpoint com `grant_type=refresh_token` (pode devolver refresh token novo: guardar sempre o que vier). Revogar: `POST /v2/oauth/revoke/`. PKCE: conferir se o Login Kit web exige; se exigir, `code_verifier` no mesmo cookie do `state` | Login Kit for Web |
| P3 | Redirect URI cadastrado **exato**, https, sem query: `https://respawnou.com.br/admin/tiktok/callback` | Login Kit → Redirect URI |
| P4 | `POST /v2/post/publish/creator_info/query/` antes de cada publicação direta: `creator_avatar_url`, `creator_username`, `creator_nickname`, `privacy_level_options`, `comment_disabled`, `duet_disabled`, `stitch_disabled`, `max_video_post_duration_sec` | Content Posting → Direct Post |
| P5 | Vídeo direto: `POST /v2/post/publish/video/init/` com `post_info` (`title` = legenda até 2.200, `privacy_level`, `disable_comment`, `disable_duet`, `disable_stitch`, `video_cover_timestamp_ms`, `brand_content_toggle`, `brand_organic_toggle`, `is_aigc`) e `source_info` (`source: FILE_UPLOAD`, `video_size`, `chunk_size`, `total_chunk_count`) → `publish_id` + `upload_url` | idem |
| P6 | Vídeo para a caixa de entrada: `POST /v2/post/publish/inbox/video/init/` só com `source_info` (sem legenda: o dono escreve/cola no app) | Content Posting → Upload |
| P7 | Envio do arquivo: `PUT upload_url` com `Content-Type: video/mp4`, `Content-Length`, `Content-Range: bytes INI-FIM/TOTAL`. Até 64 MB vai numa parte só; acima, partes de 10 MB (a última absorve o resto, até 128 MB) | Media Transfer Guide |
| P8 | (fora do escopo: só vídeos) Fotos: `POST /v2/post/publish/content/init/` com `media_type: PHOTO`, `post_mode: DIRECT_POST` ou `MEDIA_UPLOAD` (caixa de entrada), `post_info` (`title` até 90, `description` até 4.000, `privacy_level`, `disable_comment`, `auto_add_music`, `brand_*`), `source_info` (`source: PULL_FROM_URL`, `photo_images` até 35 URLs, `photo_cover_index`). JPEG ou WebP. URL precisa estar num domínio/prefixo verificado | Content Posting → Photo |
| P9 | Status: `POST /v2/post/publish/status/fetch/` com `publish_id` → `PROCESSING_UPLOAD`, `PROCESSING_DOWNLOAD`, `SEND_TO_USER_INBOX`, `PUBLISH_COMPLETE`, `FAILED` (+ `fail_reason`, `publicaly_available_post_id` — grafia da API) | Get Post Status |
| P10 | App não auditado: posts diretos só `SELF_ONLY`; pode exigir que a conta esteja privada (erro `unaudited_client_can_only_post_to_private_accounts`); limite de usuários do app em 24 h | Content Sharing Guidelines / auditoria |
| P11 | Limites: `init` ~6 pedidos/min por token; `status/fetch` ~30/min; publicações diretas por criador por dia com teto (erro `spam_risk_too_many_posts`); caixa de entrada com no máximo ~5 envios pendentes em 24 h (`spam_risk_too_many_pending_share`) | Rate limits |
| P12 | Diretrizes de UX exigidas na auditoria: mostrar avatar e nome do criador; privacidade escolhida pelo usuário **sem valor padrão**, só entre as opções do `creator_info`; chaves de comentário/dueto/costura (desligadas e travadas se o `creator_info` disser); divulgação de conteúdo comercial; frase de consentimento ("Ao publicar, você concorda com a Confirmação de Uso de Música do TikTok"); prévia do conteúdo; aviso de que o processamento leva alguns minutos | UX Guidelines |
| P13 | Vídeo aceito: MP4/H.264, 3 s até `max_video_post_duration_sec`, 23–60 fps, lado entre 360 e 4096 px. Os nossos (1080×1920, 30 fps, 25–120 s) cabem | Video restrictions |
| P14 | Link clicável na bio: conta **Business** pode pôr site logo; conta pessoal só com 1.000 seguidores. Conta Business usa só a Biblioteca de Música Comercial | Central de ajuda do TikTok |

Códigos de erro: a API devolve `error.code` em texto (`ok`, `access_token_invalid`, `scope_not_authorized`,
`rate_limit_exceeded`, `spam_risk_*`, `invalid_params`, `url_ownership_unverified`, `privacy_level_option_mismatch`
etc.). A tabela de TT5 usa esses nomes; conferir a lista atual ao implementar.

## Decisões deste plano (recomendações; valem até o dono dizer outra coisa)

1. **O que vai:** os vídeos prontos de `/admin/videos` (todos já passaram pela revisão do roteiro). **Só vídeos**: as matérias em
   imagem (artes do feed) não vão para o TikTok (decisão do dono, 2026-11-29).
2. **Modo padrão: "Rascunho no app"** (escopo `video.upload`): automático, sem auditoria, e o dono publica público no
   celular com um som em alta. "Publicar direto" (`video.publish`) fica disponível, privado até a auditoria.
3. **Fila em `social_posts`** com `network = 'tiktok'`: `kind = 'reel'` (só vídeo; sem mudar o enum de `kind`). `payload = {"videoJobId": N}`. Estado
   novo **`inbox`** ("no app, esperando o dono"). `container_id` guarda o `publish_id`. Mesmas regras de anti-duplicado
   do Instagram: o `publish_id` é gravado **antes** do upload e conferido antes de qualquer nova tentativa.
4. **Conta em `social_accounts` (linha `tiktok`)** com colunas novas para o refresh token (criptografado com a mesma
   `SOCIAL_KEY`), escopos, avatar e um JSON `options` (modo, privacidade padrão, chaves, IA). Nada de tabela nova.
5. **Código separado do Instagram** (`tiktok.server.ts`, `tiktok-conta.server.ts`, `tiktok-fila.server.ts`): a API, os
   estados e os limites são diferentes; misturar no `fila.server.ts` arriscaria o Instagram, que está estável. Reusa
   `podeEnviar()`, `horaBR()`, `cifrar/decifrar`, `db.ts`.
6. **Painel próprio `/admin/tiktok`** (item "TikTok" no menu, depois de "Vídeos") e um bloco "TikTok" no card do vídeo
   pronto em `/admin/videos`. Aba no `/admin/instagram` foi descartada: aquela página já tem 3 cards e 2 abas.
7. **Padrões da fila:** até **2 por dia**, intervalo de **240 min**, janela **11h–22h** de Brasília; no modo rascunho, no
   máximo **3 por dia** e nunca com 4 ou mais rascunhos esperando no app nas últimas 24 h. Nasce **desligado e em modo de
   teste**.
8. **Legenda própria do TikTok** (TT4): sem "Siga @", sem `#fyp`/`#foryou`, até 5 hashtags, contexto curto com a
   palavra-chave (a busca do TikTok lê a legenda).
9. **`is_aigc: true`** por padrão (narração por voz sintética), com chave no painel.
10. **Vídeo por `FILE_UPLOAD`** (o servidor manda os bytes): não depende de domínio verificado nem de o robô do TikTok
    baixar da CDN.

> **2026-11-29:** o TikTok recebe a versão **sem a música de fundo** (`*-tiktok.mp4`, só voz e efeitos), para o som em alta do app ser a única música. Ver `decisoes.md`.

## Arquivos afetados

### Genéricos (G, copiar igual para outro site) e do site (E)

| Arquivo | Tipo | O quê |
|---|---|---|
| `db/migrations/023_tiktok.sql` | E | novo (SQL abaixo). Número: **023**, porque a 022 está reservada para o patrocinado v2 (`patrocinado-v2.md`); se na hora já existir 023, usar o próximo livre |
| `app/social/sql/social.sql` | G | estado final das duas tabelas (colunas novas, estado `inbox`, linha `tiktok`) |
| `app/marca.ts` | E | bloco `tiktok` (handle, textos, hashtags extras, padrões, prioridade/validade por modelo) |
| `app/social/config.ts` | G | `export const TIKTOK = { ...MARCA.tiktok, baseUrl: MARCA.baseUrl }` |
| `app/social/core/tiktok.ts` | G | puro: `legendaTikTok`, `partesDoArquivo`, `classificarTikTok`, `rotuloPrivacidade`, `linkDoPost`, `podeMandarRascunho` |
| `app/social/core/tiktok.teste.ts` | G | testes puros (padrão `npx tsx --tsconfig tsconfig.json <arquivo>`, terminam com "ok") |
| `app/social/server/tiktok.server.ts` | G | cliente da API (OAuth, creator_info, init de vídeo direto/rascunho, upload em partes, status, revogar). Base trocável por `TIKTOK_API_BASE` (teste local) |
| `app/social/server/tiktok-conta.server.ts` | G | conta e opções; token válido com renovação automática; conectar/desconectar |
| `app/social/server/tiktok-fila.server.ts` | G | `enfileirarVideo`, `tickTikTok`, `postarAgoraTikTok`, `publicarDireto`, `pularTikTok`, `marcarPostadoNoApp`, `conferirTikTok`, `listarTikTok`, `resumoTikTok` |
| `app/social/server/fila.server.ts` | G | isolar o Instagram (TT1) |
| `app/routes/links.tsx` | E | filtro `network = 'instagram'` (TT1) |
| `app/video/legendas.ts` | G | usar `legendaTikTok` no campo `tiktok` |
| `app/video/fila.server.ts` | G | `concluir()` enfileira no TikTok; `reabrir()` limpa a linha do TikTok ainda não enviada |
| `app/lib/robot/robot.server.ts` | E | `rodarFilaSocial()` também chama `tickTikTok()` (try/catch próprio) |
| `app/routes/cron.ts` | E | job `tiktok` (`/api/cron/tiktok?token=...`) |
| `app/routes/admin/tiktok.tsx` | G | painel |
| `app/routes/admin/tiktok-conectar.ts` | G | `GET` gera `state`, grava cookie e redireciona ao TikTok |
| `app/routes/admin/tiktok-callback.ts` | G | `GET` confere `state`, troca o código, grava a conta, volta ao painel |
| `app/routes.ts` | E | `tiktok`, `tiktok/conectar`, `tiktok/callback` dentro do bloco do `/admin` |
| `app/components/admin-ui.tsx` | G | item "TikTok" no `NAV`; `Pill` com o estado `inbox` ("NO APP") |
| `app/routes/admin/videos.tsx` | G | bloco "TikTok" no vídeo pronto |
| `app/routes/privacy.tsx`, `app/routes/terms.tsx` | E | parágrafo sobre a integração com o TikTok (exigido no pedido do app) |
| `scripts/tiktok/mock-api.ts` | G | servidor local que imita a API (cenários de erro) |
| `scripts/tiktok/teste-fluxo.ts` | G | teste de ponta a ponta com banco local + mock |
| `docs/tiktok.md`, `README.md`, `decisoes.md`, `banco-de-dados.md`, `admin.md`, `modulo-video.md`, `arquitetura.md` | — | atualizados pelo executor (TT20) |

Variáveis novas (Coolify, só Runtime): `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`. Só local: `TIKTOK_API_BASE`,
`TIKTOK_AUTH_URL` (apontam para o mock). `SOCIAL_KEY` já existe. Nunca no código nem no chat (repositório público).

## Migration 023 (o `server.js` aplica no deploy; o executor aplica e confere sozinho, como as outras)

```sql
-- 023: TikTok (docs/tiktok.md). Conta na linha social_accounts 'tiktok' (criada na 015); fila em social_posts network='tiktok'.
SET NAMES utf8mb4;

ALTER TABLE social_accounts
  MODIFY account_id VARCHAR(80) NULL,                                -- open_id do TikTok é maior que o id do Instagram
  ADD COLUMN avatar_url         VARCHAR(600) NULL AFTER username,
  ADD COLUMN refresh_enc        TEXT         NULL AFTER token_enc,   -- refresh token criptografado (SOCIAL_KEY)
  ADD COLUMN refresh_expires_at DATETIME     NULL AFTER refresh_enc, -- UTC
  ADD COLUMN scopes             VARCHAR(200) NULL AFTER refresh_expires_at,
  ADD COLUMN options            JSON         NULL AFTER models;      -- {"modo":"rascunho","privacidade":null,...}

-- publish_id do TikTok é longo; "inbox" = enviado à caixa de entrada do app, esperando o dono publicar.
ALTER TABLE social_posts
  MODIFY container_id VARCHAR(120) NULL,
  MODIFY media_id     VARCHAR(80)  NULL,
  MODIFY status ENUM('pending','preview','sending','inbox','published','failed','skipped','expired') NOT NULL DEFAULT 'pending';

INSERT IGNORE INTO social_accounts (network) VALUES ('tiktok');
UPDATE social_accounts
   SET enabled = 0, test_mode = 1, daily_limit = 2, min_gap_minutes = 240, start_hour = 11, end_hour = 22,
       options = JSON_OBJECT('modo','rascunho','privacidade',NULL,'comentarios',TRUE,'dueto',FALSE,'costura',FALSE,'ia',TRUE,'capaMs',500,'auditado',FALSE)
 WHERE network = 'tiktok' AND token_enc IS NULL;

INSERT INTO schema_migrations (version) VALUES ('023_tiktok');
```

Cuidados: `MODIFY status` reescreve o enum inteiro (copiar a lista exata acima; nenhum valor antigo some). DDL do
MariaDB não volta atrás: se falhar no meio, conferir com `DESCRIBE social_accounts` / `SHOW CREATE TABLE social_posts`
antes de rodar de novo.

## Regras da fila do TikTok

| Origem | Entra como | Prioridade | Validade | Sai sozinho? |
|---|---|---|---|---|
| Vídeo pronto de série `gratis-semana` ou matéria P1 | `reel` | 50 | 72 h ou até 6 h antes do fim da oferta | sim |
| Vídeo de `lancamentos-semana` / modelo S | `reel` | 40 | 72 h | sim |
| Vídeo de review / `review-60` | `reel` | 30 | 7 dias | sim |
| Vídeo de artigo, guia, `top5` | `reel` | 20 | 7 dias | sim |
| Vídeo de notícia (N) | `reel` | 10 | 48 h **desde a publicação da matéria** (igual ao feed) | sim |

- Modelo da linha: `escolherModelo(lerEntrada(post_id))` (`app/social/site.server.ts`), como o vídeo já faz.
- Só entra se `conta tiktok` estiver `enabled` ou em `test_mode` (igual aos Stories). `INSERT IGNORE` pelo índice único.
- `caption` é gravada na entrada (editável no painel até o envio).
- Envio: 1 por `tick`, `podeEnviar()` com os limites da linha `tiktok`. No modo rascunho, além disso,
  `podeMandarRascunho(nInboxUltimas24h)` = `n < 4`.
- "Enviar agora" ignora janela, limite e intervalo, mas não token inválido, pausa da API nem o teto de rascunhos.
- Expira: o mesmo `UPDATE ... 'expired'` por `expires_at` (o do Instagram já é genérico e vale para as duas redes).
- Modo de teste: nenhuma chamada de envio; a linha vira `preview` com a legenda e a nota "seria enviada como
  <modo>/<privacidade>". "Testar conexão" chama só o `creator_info`.

### Anti-duplicado (lição de 2026-11-26)
1. Antes do upload: `init` → grava `container_id = publish_id` → só então manda os bytes.
2. Nova tentativa (ou linha presa em `sending` há mais de 20 min): **antes** de qualquer `init` novo, `status/fetch` do
   `publish_id` antigo:
   - `PUBLISH_COMPLETE` → `published` (com `media_id`/`permalink` se vier o id público); nunca manda de novo.
   - `SEND_TO_USER_INBOX` → `inbox`.
   - `PROCESSING_UPLOAD`/`PROCESSING_DOWNLOAD` → continua `sending`, confere de novo no próximo `tick`.
   - `FAILED` → pode tentar de novo (novo `init`), contando tentativa.
   - Não deu para conferir (limite, rede) → `failed` com `next_try_at` + 30 min e a nota "não deu para conferir se a
     tentativa anterior foi publicada". **Nunca** manda de novo sem conferir.
3. Erro depois do `init` (no upload ou depois): conferir na hora com `status/fetch` antes de marcar falha.
4. Logs `[tiktok]` em cada `init`, upload, status e erro, com id da linha, matéria e `publish_id` (nunca token).

## Passos

Cada passo termina com `npm run typecheck`; antes de qualquer push, `npm run build`.

### Etapa do dono (pode correr em paralelo com TT1–TT10)

**TT0 (dono, ~40 min num dia de 3 h) Contas e app.** **Tutorial detalhado (2026-11-29): [tiktok-chaves.md](tiktok-chaves.md)**, conferido na documentação atual do TikTok. Mudanças em relação ao resumo abaixo: a **verificação do domínio é obrigatória** (termos, privacidade e site; vale também no Sandbox para o Content Posting API), então o item 6 voltou a valer (TXT no DNS ou arquivo de assinatura); o Sandbox exige cadastrar a conta do Respawnou em "Target users"; ícone 1024 pronto em `docs/tiktok/icone-app-1024.png`. Resumo antigo:
1. No celular, criar a conta do TikTok do Respawnou (pergunta 1: Business recomendado; @ igual ao do Instagram se
   estiver livre). Foto = logo, bio curta, site `https://respawnou.com.br/links` (Business permite já).
2. Em `developers.tiktok.com`, entrar com essa conta → Manage apps → **Connect an app** (tipo Web). Nome "Respawnou",
   ícone 1024×1024 (`public/logo-512.png` ampliado pelo Claude se precisar), categoria "News"/"Entertainment",
   descrição (o Claude redige), site `https://respawnou.com.br`, termos `https://respawnou.com.br/termos`, privacidade
   `https://respawnou.com.br/privacidade`.
3. Products: **Login Kit** (Web; Redirect URI `https://respawnou.com.br/admin/tiktok/callback`) e **Content Posting API**
   (ligar "Upload" e "Direct Post"). Scopes: `user.info.basic`, `video.upload`, `video.publish`.
4. Copiar `Client key` e `Client secret` para o Coolify (app respawnou → Environment Variables, só Runtime):
   `TIKTOK_CLIENT_KEY` e `TIKTOK_CLIENT_SECRET`. Avisar no chat só os nomes.
5. Enviar o app para a **revisão do app** (App review), se o painel exigir para sair do Sandbox; até lá, usar o
   **Sandbox** com a conta do Respawnou como usuário-alvo. Anotar neste arquivo o que o painel pediu.
6. ~~(Só fase C) URL properties~~ (cancelado: sem fotos, não precisa) → verificar o domínio `respawnou.com.br` por registro TXT no DNS da Hostinger (o Claude
   pode cadastrar pela API da Hostinger, como em 2026-11-25) ou o prefixo `https://respawnou.com.br/media/`.

### Fase A — base e rascunho automático no app (sem auditoria)

✅ **FEITO (2026-11-29).** **TT1 (P) Isolar o Instagram das linhas do TikTok.** Em `app/social/server/fila.server.ts`: `recuperarPresas` passa a
filtrar `network = 'instagram'` (hoje pega `sending` de qualquer rede e chamaria a API da Meta para um `publish_id` do
TikTok); `contar()` de `enfileirarRecentes` com `network = 'instagram'`. Em `app/routes/links.tsx`, `AND s.network =
'instagram'` (a `/links` lista só o feed do Instagram). Pronto quando:
`grep -n "FROM social_posts" app/social/server/fila.server.ts app/routes/links.tsx` mostra `network` em todas as linhas,
exceto o `UPDATE ... 'expired'` (genérico de propósito).

✅ **FEITO (2026-11-29)**, com `ADD COLUMN IF NOT EXISTS` para poder rodar de novo; aplicada pelo `server-app.js` no deploy (sem `.env` local). **TT2 (P) Migration 023.** Criar `db/migrations/023_tiktok.sql` (SQL acima) e atualizar `app/social/sql/social.sql`.
Aplicar local (`npm run db:migrate`). Pronto quando: `DESCRIBE social_accounts` mostra `avatar_url`, `refresh_enc`,
`refresh_expires_at`, `scopes`, `options`; `SHOW COLUMNS FROM social_posts LIKE 'status'` inclui `inbox`; a linha
`tiktok` tem `test_mode = 1`, `daily_limit = 2` e `options` preenchido; o painel do Instagram continua igual.

✅ **FEITO (2026-11-29).** **TT3 (P) Marca e config.** Em `app/marca.ts`, bloco novo (depois de `social`):
```ts
tiktok: {
  handle: "respawnou.com.br",            // @ do TikTok (trocar quando a conta existir; pergunta 1)
  cta: "Matéria completa no link do perfil.",
  hashtagsExtras: ["gamesbr"],           // somadas às do Instagram; total máximo 5
  maxHashtags: 5,
  limites: { limiteDia: 2, intervaloMin: 240, inicioHora: 11, fimHora: 22 },
  maxRascunhosPendentes: 4,              // a API recusa a partir de ~5 em 24 h
  fila: {
    P1: { prioridade: 50, validadeH: 72 }, S: { prioridade: 40, validadeH: 72 }, P2: { prioridade: 35, validadeH: 72 },
    "C-review": { prioridade: 30, validadeH: 168 }, "C-guia": { prioridade: 20, validadeH: 168 },
    "C-artigo": { prioridade: 20, validadeH: 168 }, N: { prioridade: 10, validadeH: 48 },
  } as Record<Modelo, { prioridade: number; validadeH: number }>,
  consentimento: "Ao publicar, você concorda com a Confirmação de Uso de Música do TikTok.",
  consentimentoMarca: "Ao publicar, você concorda com a Política de Conteúdo de Marca e a Confirmação de Uso de Música do TikTok.",
  utm: "utm_source=tiktok&utm_medium=social",
},
```
E `export const TIKTOK = { ...MARCA.tiktok, baseUrl: MARCA.baseUrl }` em `app/social/config.ts`. Pronto quando: o
typecheck passa e nada mais muda.

✅ **FEITO (2026-11-29)**; além do plano: `hashtagsTikTok` (exportada) e `atrasoTentativa` (+15/+60/+240). **TT4 (M) Núcleo puro `app/social/core/tiktok.ts` + teste.**
- `legendaTikTok(e: EntradaSocial, modelo: Modelo, roteiro?: { gancho: string; pergunta?: string | null }): string`:
  ```
  {gancho do roteiro ou título da matéria}
  {frasesInteiras(excerpt || metaDescription, 150)}   ← pula se repetir ≥ 70% das palavras do gancho
  {pergunta (do roteiro; senão a de SOCIAL.perguntas por postId % n), opcional}
  {TIKTOK.cta}
  {hashtags(e, modelo) + TIKTOK.hashtagsExtras, sem repetir sem caixa, no máximo 5}
  ```
  Sem emoji, sem link, sem "Siga @", nunca `#fyp`/`#foryou`/`#viral`. Máximo duro 2.200 caracteres (cortar o contexto
  primeiro, nunca as hashtags). Rumor: gancho começa com "RUMOR: " se ainda não tiver.
- `partesDoArquivo(tamanho)`: `≤ 64 MB` → `{ chunk: tamanho, total: 1 }`; acima → `chunk = 10 MB`,
  `total = floor(tamanho / chunk)` (a última parte absorve o resto). Devolve também os intervalos `[ini, fim]`.
- `classificarTikTok(codigo: string, http: number)` → `{ acao, atrasoMin? }` pela tabela:

| Código | Ação |
|---|---|
| `access_token_invalid` | `renovar` (1 vez; se falhar → `token`) |
| `scope_not_authorized` | `token` (aviso: "reconecte marcando a permissão") |
| `rate_limit_exceeded` | `limite`, +10 min, não conta tentativa |
| `spam_risk_too_many_posts` | `pausa` até o próximo início do dia de Brasília |
| `spam_risk_too_many_pending_share` | `pausa` 24 h (aviso: "finalize os rascunhos no app") |
| `spam_risk_user_banned_from_posting` | `bloqueio` 24 h, aviso vermelho |
| `reached_active_user_cap` | `pausa` 24 h, aviso "limite de usuários do app não auditado" |
| `unaudited_client_can_only_post_to_private_accounts`, `privacy_level_option_mismatch` | `falhar` + aviso (usar `SELF_ONLY` ou o modo rascunho) |
| `url_ownership_unverified` | `falhar` + aviso "domínio não verificado no painel do TikTok" |
| `invalid_params`, `file_format_check_failed`, `duration_check_failed`, `frame_rate_check_failed`, `picture_size_check_failed` | `falhar` (erro do arquivo/pedido; ver no painel) |
| HTTP 5xx, `internal_error`, tempo esgotado | `tentar`: +15, +60, +240 min; depois `failed` |

- `rotuloPrivacidade`: `PUBLIC_TO_EVERYONE` → "Todos", `MUTUAL_FOLLOW_FRIENDS` → "Amigos", `FOLLOWER_OF_CREATOR` →
  "Seguidores", `SELF_ONLY` → "Só eu".
- `linkDoPost(username, id)` → `https://www.tiktok.com/@{username}/video/{id}`.
- `podeMandarRascunho(n, max)` → `n < max`.
- `app/social/core/tiktok.teste.ts`: legenda de notícia com rumor; legenda que estoura 2.200 (corta contexto, mantém
  hashtags); hashtags repetidas em caixas diferentes viram uma; nunca mais de 5; `partesDoArquivo` com 3 MB, 40 MB,
  64 MB, 64 MB + 1 e 150 MB (soma dos intervalos = tamanho, sem buraco nem sobreposição); cada código da tabela.
Pronto quando: `npx tsx --tsconfig tsconfig.json app/social/core/tiktok.teste.ts` termina com "ok" (rodar de `C:\` com
letra maiúscula).

✅ **FEITO (2026-11-29)** (typecheck ok; exercitado no TT6). Além do plano: `usuario(token)` (nome/foto, `/v2/user/info/`), `temCredenciais()`, `redirectUri()` (`TIKTOK_REDIRECT_URI` opcional) e PKCE opcional em `urlAutorizacao`/`trocarCodigo`. **TT5 (M) Cliente `app/social/server/tiktok.server.ts`.** `const API = process.env.TIKTOK_API_BASE ??
"https://open.tiktokapis.com"`; `const AUTH = process.env.TIKTOK_AUTH_URL ?? "https://www.tiktok.com/v2/auth/authorize/"`.
`class ErroTikTok extends Error { codigo: string; http: number; logId?: string }`. Função `chamar(caminho, token, corpo)`:
`POST` JSON com `Authorization: Bearer`, timeout 30 s, lê `error.code` (`"ok"` = sucesso), lança `ErroTikTok`; loga
`[tiktok] <caminho> <http> <code> log_id=<...>` em erro (nunca o token nem o corpo com token). Exporta:
`urlAutorizacao(state)`, `trocarCodigo(code)`, `renovarToken(refresh)`, `revogar(token)` (form-urlencoded, como pede o
OAuth), `creatorInfo(token)`, `iniciarVideo(token, { modo: "direto" | "rascunho", tamanho, postInfo? })` (escolhe o
endpoint de P5/P6), `enviarArquivo(uploadUrl, caminhoLocal, tamanho)` (lê o arquivo por partes com `fs.open`/`read`, um
`PUT` por parte com `Content-Range`, timeout 120 s por parte; 2 novas tentativas por parte em erro de rede),
`statusPublicacao(token, publishId)`.
Pronto quando: typecheck passa e o TT6 exercita todas as funções.

✅ **PARTE 1 FEITA (2026-11-29):** `scripts/tiktok/mock-api.ts` (todos os cenários + `upload-instavel`; `iniciarMock(porta, cenario)` para usar dentro dos testes, porta 0 = livre) e `scripts/tiktok/teste-cliente.ts` (exercita todas as funções do TT5 sem banco: OAuth, perfil, creator_info, rascunho de 1 parte, direto de 65 MB em 6 partes, nova tentativa de upload, limite/spam/rascunhos cheios, publica-e-erra, rede fora; termina com "ok"). **Parte 2 (fila com o banco) vai junto do TT9**, porque precisa do `tickTikTok` e de um MySQL local (não há `.env` local nesta máquina). **TT6 (M) API simulada + teste de fluxo.** `scripts/tiktok/mock-api.ts`: `node:http` na porta 4790 com as rotas de P2,
P4–P9 e o `PUT /upload/:id`; guarda os `publish_id` em memória; o `status/fetch` devolve `PROCESSING_UPLOAD` na 1ª
consulta e o final na 2ª. Cenários por `MOCK_CENARIO`: `ok`, `limite` (`rate_limit_exceeded` no `init`), `publica-e-erra`
(o `init` responde 500 **mas** o `publish_id` existe e o status vira `PUBLISH_COMPLETE`, o caso da Meta de 26/11),
`spam` (`spam_risk_too_many_posts`), `token` (`access_token_invalid` e o refresh devolve token novo), `rascunhos-cheios`.
`scripts/tiktok/teste-fluxo.ts`: com o MySQL local e `TIKTOK_API_BASE=http://127.0.0.1:4790`, cria uma conta `tiktok`
falsa (token cifrado com uma `SOCIAL_KEY` de teste), um `video_job` pronto com um MP4 pequeno (gerar 3 s com o
`ffmpeg-static` já instalado), roda `tickTikTok()` em cada cenário e confere o estado da linha. Pronto quando: em `ok`
a linha termina `inbox` (modo rascunho) e `published` (modo direto); em `publica-e-erra` sai **um** post só (1 `init`
no log do mock na nova tentativa = 0); em `limite` fica `failed` sem gastar tentativa; em `token` renova e envia; em
`rascunhos-cheios` pausa 24 h. Apagar os dados de teste no fim do script.

✅ **FEITO NO CÓDIGO (2026-11-29).** Diferenças do plano: `conectarComCodigo` busca nome/@/foto por `usuario()` (escopo `user.info.basic`) e só cai no `creatorInfo` se falhar; `tokenTikTok({ forcar: true })` para depois de um `access_token_invalid`; partes puras exportadas (`normalizarOpcoes`, `validarConfigTikTok`) com teste em `scripts/tiktok/teste-conta.ts`; `pausarTikTok` aceita horas fracionadas (grava em minutos). A renovação com o banco é conferida no teste da fila (TT9). **TT7 (M) Conta `app/social/server/tiktok-conta.server.ts`.** Tudo com `WHERE network = 'tiktok'`.
- `getContaTikTok()`: igual a `getConta()` do Instagram + `avatar_url`, `scopes`, `refresh_expires_at`,
  `options` (com padrões de `TIKTOK` quando faltar campo), `hasToken`.
- `tokenTikTok()`: decifra; se `token_expires_at` faltar menos de 2 h, renova com o refresh (grava access e refresh novos,
  as duas datas, `token_refreshed_at`); refresh recusado → `token_status = 'invalid'` + nota "Reconecte o TikTok em
  /admin/tiktok". Uma renovação por vez (`GET_LOCK('tiktok_token', 5)`).
- `conectarComCodigo(code)`: exige `chaveOk()`; troca o código; `creatorInfo` para nome/@/avatar; grava `account_id =
  open_id`, `username`, `avatar_url`, `token_enc`, `refresh_enc`, datas, `scopes`, `token_status = 'ok'`,
  `paused_until = NULL`, `note = NULL`.
- `desconectarTikTok()`: `revogar` (erro ignorado), limpa tokens, `enabled = 0`.
- `salvarConfigTikTok({ enabled, test_mode, daily_limit, min_gap_minutes, start_hour, end_hour, options })` com
  validação (por dia 1–5, e no máximo 3 se `modo = 'rascunho'`; intervalo 60–720; horas 0–23, início < fim).
- `pausarTikTok(horas | "amanha", nota)`, `marcarTikTokInvalido(nota)`.
Pronto quando: o TT6 passa usando estas funções (renovação incluída).

✅ **FEITO NO CÓDIGO (2026-11-29).** Rotas `admin/tiktok/conectar` e `admin/tiktok/callback` registradas; cookie/state/mensagens em `app/social/server/tiktok-oauth.server.ts`; o mock ganhou a tela `/auth` (aprova e volta com `code` e `state`; `?negar=1` = cancelar) e o `teste-cliente.ts` confere a volta, o cookie e o state errado recusado. Sem PKCE (o Login Kit web não exige; o cliente aceita se precisar). Até o TT11 o `/admin/tiktok` (destino da volta) ainda não existe. O teste de ponta a ponta (conta gravada e @ no painel) fica para o TT11 com banco. **TT8 (M) OAuth no painel.** `app/routes/admin/tiktok-conectar.ts` (`loader`, só admin com `requireAdmin`): sem
`TIKTOK_CLIENT_KEY`/`SECRET` ou sem `SOCIAL_KEY` → volta para `/admin/tiktok?erro=...`; senão gera `state` (32 bytes hex),
grava cookie `tt_state` (`HttpOnly; Secure; SameSite=Lax; Path=/admin/tiktok; Max-Age=600`) e redireciona para
`urlAutorizacao(state)` com `scope=user.info.basic,video.upload,video.publish`.
`app/routes/admin/tiktok-callback.ts` (`loader`, só admin): `error` na query → volta com a mensagem; `state` diferente do
cookie (comparar com `timingSafeEqual`) → `erro=estado`; senão `conectarComCodigo(code)`, apaga o cookie e redireciona
para `/admin/tiktok?ok=conectado-<@>`. Registrar as rotas em `app/routes.ts` dentro do `/admin`. Lembrar: rotas com
`loader` recebem o sufixo `.data` em navegação interna; o botão "Conectar" é `<a href>` comum (navegação de documento),
não `<Link>`. Pronto quando: com o mock (`TIKTOK_AUTH_URL` apontando para uma página do mock que redireciona de volta com
`code` e o `state`), conectar grava a conta e o painel mostra o @; `state` errado é recusado.

✅ **FEITO NO CÓDIGO (2026-11-29), SEM O TESTE COM BANCO.** As decisões ficaram puras em `core/tiktok.ts` (`decidirStatus`, `decidirErro`, `validadeDaLinha`, `linkTikTokValido`) com teste em `tiktok.teste.ts`; a fila só aplica no banco. Ajustes: (1) erro **antes** de o upload terminar limpa o `publish_id` e tenta de novo sem conferir (com FILE_UPLOAD o TikTok só publica com todos os bytes; sem isso a linha ficaria presa em "processando"); (2) o cenário `publica-e-erra` do mock agora erra na **consulta de status depois do upload completo** (o caso real; no `init` não há como ter saído); (3) `inbox` grava `published_at` (conta no limite do dia e no intervalo); (4) o `UPDATE ... 'expired'` do TikTok roda no próprio `tickTikTok`. **Falta:** o teste de fluxo com banco (TT6 parte 2): esta máquina não tem MySQL/MariaDB nem Docker. Opções: instalar o MariaDB local, ou conferir na VPS no modo de teste (TT14). **TT9 (G) Fila `app/social/server/tiktok-fila.server.ts`.**
- `enfileirarVideo(jobId, origem = "auto")`: lê o job (`pronto`, com `video`) e a entrada da matéria; conta `tiktok`
  `enabled` ou `test_mode`, senão sai; modelo, prioridade e validade de `TIKTOK.fila` (notícia: 48 h desde
  `posts.published_at`, como o feed; P1 com `free_games.ends_at`: no máximo até 6 h antes do fim); `INSERT IGNORE` com
  `network = 'tiktok'`, `kind = 'reel'`, `payload = {"videoJobId": jobId}`, `caption = legendaTikTok(...)`. try/catch:
  nunca derruba quem chamou.
- `tickTikTok()`: `GET_LOCK('tiktok_tick', 0)`; `recuperarPresasTikTok()` (regra do anti-duplicado); se desligado e sem
  teste → sai; modo de teste → até 2 `pending` viram `preview`; senão `podeEnviar()` com os limites da linha `tiktok` e
  os contadores de `network='tiktok' AND status IN ('published','inbox')` do dia; modo rascunho também confere
  `podeMandarRascunho`; pega 1 linha (`origin='auto'`, `pending` ou `failed` vencido com `attempts < 3`), trava em
  `sending` e chama `enviarLinha`.
- `enviarLinha(l, conta, token)`: confere `publish_id` antigo; lê o job pelo `payload.videoJobId` (arquivo ainda
  existe? senão `skipped` "vídeo apagado"); confere `duration_s ≤ max_video_post_duration_sec` (do `creatorInfo`, só no
  modo direto); `init` → grava `container_id` → `enviarArquivo` → espera o status a cada 10 s até 3 min (rascunho:
  `SEND_TO_USER_INBOX` → `inbox`; direto: `PUBLISH_COMPLETE` → `published` + `permalink` se houver id público); ainda
  processando → fica `sending` (o próximo `tick` confere); erro → conferir e `classificarTikTok`.
- Modo direto automático (fase B): `post_info` vem de `options` (privacidade salva, chaves, `is_aigc`,
  `video_cover_timestamp_ms = capaMs`, `brand_* = false`); **sem privacidade salva, não envia** (nota "escolha a
  privacidade no painel"); não auditado → só `SELF_ONLY`.
- Ações do painel: `postarAgoraTikTok(id)` (ignora janela/limite; mesma conferência), `publicarDireto(id, escolhas)`
  (fase B, valida as escolhas contra o `creatorInfo` na hora), `pularTikTok(id)`, `marcarPostadoNoApp(id, link?)`
  (`inbox` → `published`, `published_at = UTC_TIMESTAMP()`, `permalink` se o dono colar um link `tiktok.com`),
  `conferirTikTok(id)` (status agora), `salvarLegendaTikTok(id, texto)` (só antes do envio; até 2.200),
  `listarTikTok(aba)`, `resumoTikTok()`.
Pronto quando: o TT6 passa inteiro e `grep -n "network = 'instagram'" app/social/server/tiktok-*.ts` não acha nada.

✅ **FEITO NO CÓDIGO (2026-11-29).** No robô, o `tickTikTok` roda **sem await** (envio + espera podem levar minutos e não devem segurar a coleta); em `concluir()`, enfileira e já roda o ciclo. `VIDEO.hashtagTikTokExtra` deixou de ser usado (a legenda vem de `TIKTOK.hashtagsExtras`). A conferência (linha criada com a conta em teste, `/api/cron/tiktok`) fica para a VPS (TT14), sem banco local. **TT10 (P) Ganchos.** `app/video/fila.server.ts`: no fim de `concluir()`, `void import("~/social/server/tiktok-fila.server")
.then((m) => m.enfileirarVideo(id)).catch(() => undefined)`; em `reabrir()`, apagar a linha `tiktok/reel` da matéria se
estiver `pending`/`preview`/`failed`/`skipped` (o vídeo novo entra de novo ao ficar pronto). `app/video/legendas.ts`:
`tiktok: legendaTikTok(e, modelo, { gancho: roteiro.gancho, pergunta: perguntaDoFechamento(roteiro) })`.
`app/lib/robot/robot.server.ts`: em `rodarFilaSocial()`, depois do `tickSocial()`, um `try/catch` próprio com
`tickTikTok()` e log `[tiktok] ...` quando enviar. `app/routes/cron.ts`: `if (params.job === "tiktok") return
Response.json(await tickTikTok(), { headers })`. Pronto quando: um vídeo pronto local cria a linha (com conta em modo de
teste) e `/api/cron/tiktok?token=...` devolve a ação.

✅ **FEITO NO CÓDIGO (2026-11-29).** `app/routes/admin/tiktok.tsx` + item no menu + rótulos `inbox` ("NO APP"), `pending`, `preview`, `sending`, `expired` no `Pill`. Sem banco local, o visual foi conferido com `scripts/tiktok/previa-painel.tsx` (desenha o painel com dados de mentira em 3 cenários e grava HTML; capturas em 1440 e 375 px — o Edge sem janela não desce de 492 px, então os 375 px vão num iframe). A fila (aba Vídeos) mostra também os que estão no app, com "Já postei". Desvios: o "Precisa de você" conta todos os `inbox` e o número grande mostra os das últimas 24 h; "failed" aparece como "erro". Falta conferir com a conta real (TT14). **TT11 (G) Painel `/admin/tiktok`** — ver "Direção visual" abaixo. Ações (`intent`): `salvar`, `testar`, `desconectar`,
`postar`, `direto` (fase B), `pular`, `postei`, `conferir`, `legenda`, `rodar` (com a corrida de 25 s do Instagram).
Item "TikTok" no `NAV` de `admin-ui.tsx` depois de "Vídeos"; `PILL`/`PILL_LABEL` ganham `inbox` → "NO APP" (fundo
`acc`, texto `ink`). Pronto quando: os critérios de pronto da direção visual batem em 1440 e 375 px.

✅ **FEITO NO CÓDIGO (2026-11-29).** `BlocoTikTok` no card do vídeo pronto (abaixo dos botões): estado da linha (`estadoDosVideos` na fila, ligado pelo `videoJobId`), "ver no TikTok ↗" quando há link, "abrir no painel do TikTok →" (âncora `#v{id}` nos itens do painel), "Pôr na fila do TikTok" com a conta conectada e "conectar o TikTok →" sem conta. Falha do TikTok (ex.: migration ausente) não derruba a tela. Os 4 estados com dados reais ficam para o TT14. **TT12 (P) Bloco "TikTok" no `/admin/videos`.** No card do vídeo `pronto`, logo abaixo do botão de Reels: linha
`font-mono text-xs uppercase` "TIKTOK:" + `Pill` do estado da linha (`NA FILA`, `NO APP`, `PUBLICADO`, `FALHOU`, ou
"FORA DA FILA" `text-muted`) + link "abrir no painel do TikTok →" (`/admin/tiktok#v{id}`); se não houver linha e a conta
estiver conectada, `Button` "Pôr na fila do TikTok" (`intent=tiktok_fila`, chama `enfileirarVideo(id, "manual")`). A
`Copiavel` "Legenda do TikTok" continua. Pronto quando: os 4 estados aparecem com dados do mock.

✅ **FEITO (2026-11-29).** Seção "Integração com o TikTok" (`#tiktok`) na `/privacidade` e frase no "O serviço" dos `/termos`; datas das duas páginas em 2026-11-29. URLs para o pedido do TikTok: `https://respawnou.com.br/privacidade#tiktok` e `https://respawnou.com.br/termos`. **TT13 (P) Textos legais.** `app/routes/privacy.tsx`: parágrafo "Integração com o TikTok": o site usa a API oficial só
para publicar na conta do próprio Respawnou; guarda, criptografados, o token de acesso, o identificador, o nome e a foto
dessa conta; não coleta dados de visitantes pelo TikTok; o dono pode revogar em TikTok → Configurações → Segurança →
Apps. `app/routes/terms.tsx`: uma frase de que vídeos do site também são publicados no TikTok e seguem os termos do
TikTok. Pronto quando: as duas páginas mostram o texto (o TikTok confere isso no pedido).

🚧 **EM ANDAMENTO (2026-11-29):** TT0 feito pelo dono (conta pessoal, app individual, domínio verificado por TXT no DNS da Hostinger cadastrado pelo Claude, Sandbox, chaves do Sandbox no Coolify). Conectado: `@respawnou` aparece no painel, o que confirma a migration 023, as chaves e o login. Observação do TT0: o "Save" do Production exige o vídeo de demonstração do App review, então tudo foi feito no Sandbox; o Production fica em rascunho até a auditoria (TT17). Falta: prévias no modo de teste e aprovação das legendas. **TT14 (P) Produção em modo de teste.** Deploy; dono faz o TT0 (variáveis no Coolify); conectar pelo painel; deixar o
modo de teste ligado 1 dia e conferir as prévias (legendas, ordem, validade). Pronto quando: o dono aprova as legendas
de 3 vídeos na fila.

✅ **FEITO (2026-11-29).** TT14 ok (3 vídeos na fila, prévias certas; hashtags passaram a ser minúsculas por pedido do dono). 1º envio real para a caixa de entrada funcionou e o dono publicou **público ("Todos") com o app ainda no Sandbox, sem auditoria**: o modo "Rascunho no app" funciona por completo sem a aprovação do TikTok; a auditoria (TT16–TT18) só é necessária para "Publicar direto". A legenda não vai pela API no rascunho (o init da caixa de entrada não tem campo de legenda): o dono cola com "Copiar legenda". Falta só ligar o automático (desmarcar o modo de teste; 2 por dia, 11h–22h). **TT15 (P) Primeiro rascunho real.** Modo "Rascunho no app", "Enviar agora" em 1 vídeo; dono abre o TikTok →
caixa de entrada → finaliza com som e legenda colada (botão "Copiar legenda" do painel) → publica → "Já postei". Depois
ligar o automático (2 por dia). Pronto quando: 1 vídeo público no perfil, linha `published` com o link colado, nenhum
envio repetido nos logs `[tiktok]`.

### Fase B — publicação direta (privada até a auditoria)

**TT16 (M) Formulário "Publicar direto" (UX da auditoria, P12).** Em cada item da fila, um `<details>` "PUBLICAR DIRETO"
(descrito na direção visual) que chama `creatorInfo` ao abrir (no `loader` com `?direto=<id>`; cache de 2 min) e manda
`intent=direto` com as escolhas. Sem auditoria (`options.auditado = false`), só `SELF_ONLY` habilitado e o aviso
"Sem a auditoria do TikTok, o post sai privado (só você vê). Depois mude para público no app." Pronto quando: em 1440 e
375 px o botão fica desabilitado até escolher a privacidade; com o mock, sai `published` com `SELF_ONLY`.

**TT17 (P) Vídeo de demonstração e pedido de auditoria (dono + Claude).** O Claude redige, em inglês, as respostas do
formulário (uso do app, quem publica, por que Direct Post, fluxo de consentimento) e o roteiro do vídeo (até 2 min):
login no `/admin`, `/admin/tiktok` → conectar (tela do TikTok) → avatar/@ no card → fila → abrir "Publicar direto" →
escolher privacidade (sem padrão) → chaves → consentimento → publicar → aviso de processamento → post no app. O dono
grava a tela e envia. Pronto quando: pedido enviado (anotar a data aqui e em "Pendências suas").

**TT18 (P) Depois da aprovação.** Marcar "App auditado" no painel (`options.auditado = true`): libera todas as opções
de privacidade do `creator_info`; o dono escolhe a privacidade padrão do automático e o modo "Publicar direto". Pronto
quando: 1 vídeo público sai sozinho na janela, com o link no painel.

### ~~Fase C — carrossel de fotos~~ (cancelada pelo dono em 2026-11-29: só vídeos no TikTok)

~~**TT19 (M) Fotos.**~~ Não executar. Pré-requisito: domínio verificado (TT0, item 6). `enfileirarFotos(postId)` é chamado quando uma
linha do feed do Instagram vira `published` (no `fila.server.ts`, depois do `UPDATE ... 'published'` de `enviar`, com
`void import(...)`, try/catch) se `options.fotos = true`; usa as `images` dessa linha (1080×1350 JPEG,
`https://respawnou.com.br/media/social/...`), `title = tituloFotos`, `description = legendaTikTok`, `auto_add_music:
true`, `photo_cover_index: 0`; regras da tabela da fila (carrossel só manual); limite próprio `options.fotosDia`
(padrão 1) contado à parte dos vídeos. Antes do primeiro envio real: `curl -sI https://respawnou.com.br/media/social/<arquivo>.jpg`
→ 200 `image/jpeg`. Aba "Fotos" no painel (miniatura 120×150 como o feed do Instagram). Pronto quando: com o mock, 1
carrossel sai (rascunho e direto); real: 1 carrossel de promoção no perfil.

**TT20 (P) Docs e guia de cópia.** Atualizar `README.md` (status, próximos passos, pendências), `decisoes.md`,
`banco-de-dados.md` (023), `admin.md` (`/admin/tiktok`), `arquitetura.md` (variáveis), `modulo-video.md` (linha do
TikTok no "O que o módulo faz" e no checklist) e a seção "Como copiar" abaixo com o que mudou na execução.

## Direção visual do painel `/admin/tiktok`

**Clima:** o mesmo "Central de Comando" do resto do `/admin` (preto, verde-limão, mono maiúsculo nos rótulos). Nada de
ciano/magenta do TikTok: a única marca do TikTok na tela é o avatar e o @ da conta conectada (exigência da auditoria).
**Evitar:** cards demais, texto de ajuda longo, botão primário duplicado na mesma linha.

**Hierarquia:** 1º o estado (chip do título) e "o que precisa de você" (rascunhos esperando no app, token para
reconectar); 2º a fila de vídeos com miniatura e o botão de enviar; 3º conta, automação e publicação direta.

### Tokens (os do site; só tema escuro; classes Tailwind de `app/app.css`)
`ink #060807` (fundo), `ink-2 #0c110c` (cards: `bg-ink-2`), `line #1c241a` (`border-line`), `line-soft #243022`
(`border-line-soft`), `paper #eef3ea` (`text-paper`), `body #b4bfb0` (`text-body`), `muted #8a9787` (`text-muted`),
`acc #c8ff2e` (`text-acc`, `border-acc`, `bg-acc`), `warn #ffb020` (`text-warn`, `border-warn`). Fontes do painel: as do
site (rótulos `font-mono text-xs font-bold uppercase`). Espaçamento: `gap-3`/`gap-4`, `p-4`. **Sem raio arredondado**
(nem no avatar) e sem sombra. Nenhuma classe nova no CSS.

### Estrutura (de cima para baixo)
1. `PageTitle` "TikTok" com chip à direita (`border border-line-soft px-3 py-1 font-mono text-xs font-bold`):
   "NÃO CONECTADO" `text-muted` · "MODO DE TESTE" `text-acc` · "RASCUNHO NO APP" `text-acc` · "DIRETO · PRIVADO"
   `text-warn` · "DIRETO · PÚBLICO" `text-acc` · "DESLIGADO" `text-muted` · "RECONECTAR" `text-warn`.
2. `Notice` de mensagens (`ok=`/`erro=`), `conta.note` e, sem as variáveis, `Notice tone="warn"`: "Falta
   TIKTOK_CLIENT_KEY/TIKTOK_CLIENT_SECRET no Coolify (passo TT0)."
3. **Faixa "Precisa de você"** (só se houver linhas `inbox`): `Card` com `border-l-4 border-acc`; título mono
   "PRECISA DE VOCÊ"; texto `text-sm text-paper`: "2 vídeos esperando na caixa de entrada do TikTok. No app: Caixa de
   entrada → aviso do Respawnou → ponha um som → cole a legenda → publique. Depois clique em Já postei." e, à direita
   (em `md`), o número grande `font-mono text-3xl text-acc` "2/4".
4. **Stats** `grid grid-cols-2 gap-3 md:grid-cols-4`: "Hoje" `1/2` · "No app" `2/4` (`tone="warn"` com 3 ou mais) ·
   "Na fila" `n` · "Conexão" `renova sozinho · 312 d` (dias até `refresh_expires_at`; `warn` abaixo de 30; "—" sem conta).
5. **Cards** `grid gap-4 lg:grid-cols-3`:
   - **Conta.** Conectada: linha com avatar `56×56` (`<img>` do `avatar_url`, `border border-line object-cover`; sem
     avatar, quadrado `bg-line` com a inicial em `font-mono text-acc`), ao lado o nome (`font-bold text-paper`) e
     `@username` (`font-mono text-xs text-acc`); embaixo, chips dos escopos (`border border-line-soft px-2 py-0.5
     font-mono text-[11px] text-muted`) e "Vídeo até 10 min" (do `creator_info`, quando testado). Botões: "Testar conexão"
     (contorno) e "Desconectar" (`tone="danger"`, `confirm("Desconectar o TikTok? A fila para até conectar de novo.")`).
     Não conectada: `text-sm text-body` "Nenhuma conta conectada." + `<a href="/admin/tiktok/conectar">` com o visual do
     `Button tone="primary"`: "Conectar com o TikTok" (desabilitado visualmente, `opacity-50 pointer-events-none`, sem as
     variáveis ou sem `SOCIAL_KEY`).
   - **Automação.** Checkbox "Ligado" e "Modo de teste (não envia; só mostra o que sairia)"; `select` "Como enviar":
     "Rascunho no app (você publica no celular)" / "Publicar direto"; campos `grid-cols-2`: "Por dia" (1–5; 1–3 no
     rascunho, com `hint`), "Intervalo (min)" (60–720), "Das" / "Até" (hora); checkbox "Marcar como conteúdo gerado por IA
     (narração sintética)"; `Button tone="primary"` "Salvar". Ajuda `text-xs text-muted`: "Só vídeos prontos em /admin/videos entram
     na fila. Notícia vale 48 h."
   - **Publicação direta (padrões do automático).** `select` "Quem pode ver" com a 1ª opção vazia "Escolha…" (nunca
     pré-selecionada; opções do `creator_info` com `rotuloPrivacidade`; sem auditoria só "Só eu"); checkboxes "Permitir
     comentários", "Permitir dueto", "Permitir costura" (desabilitados e desmarcados se o `creator_info` disser que estão
     desligados na conta); checkbox "Conteúdo comercial" (desligado; ligado mostra "Sua marca" e "Conteúdo de marca
     (parceria paga)"); a frase `TIKTOK.consentimento` (ou `consentimentoMarca`) em `text-xs text-muted`; checkbox "App
     auditado pelo TikTok" (TT18); "Salvar padrões". Com modo "Rascunho", o card mostra no topo `text-xs text-muted`:
     "Só vale quando o modo for Publicar direto."
6. **Abas** (estilo das do Instagram: `-mb-px border-b-2 px-1 py-2 font-mono text-xs font-bold uppercase`, ativa
   `border-acc text-paper`, inativa `border-transparent text-muted hover:text-paper`): "Vídeos (n)" · "Já enviados (n)". `?aba=enviados`.
7. **Item da fila** (`id="v{videoJobId}"`), `flex gap-4 border-b border-line py-4`:
   - Miniatura `108×192` (`video_jobs.cover`, `object-cover border border-line hover:border-acc`); clique abre um
     `<video controls playsInline preload="metadata" poster>` em tela cheia (reusar o `Visualizador` do Instagram se
     aceitar vídeo; senão um `<dialog>` simples com `max-h-[88vh]`).
   - Coluna: título (`font-bold text-paper line-clamp-2`); linha mono `text-[11px] uppercase text-muted`:
     "VÍDEO 0:42 · NOTÍCIAS · EXPIRA 30/11 18:00" (ou "ENVIADO 29/11 19:10"); `Pill` do estado; erro em `text-xs text-warn`
     (completo no `title`).
   - `<details>` "LEGENDA (312/2200)": `textarea` 6 linhas `inputCls` + "Salvar legenda" + "Copiar legenda" (vira
     "COPIADO" por 2 s). Depois do envio, só leitura (`<pre>`).
   - Botões (`flex flex-wrap gap-2`): primário "Mandar para o app" (rascunho) ou "Publicar agora" (direto, abre o
     formulário abaixo); "Pular"; "Conferir status" (se `sending`/`failed` com `publish_id`); "Já postei" (se `inbox`;
     abre um campo opcional "link do post"); link "Abrir no TikTok ↗" (se `permalink`).
   - **Formulário "Publicar direto"** (`<details>` por item, fase B): cabeçalho com avatar 32×32 + "Publicando como
     <nome> (@user)"; prévia: a miniatura e a legenda; `select` de privacidade com "Escolha…" vazio; as 3 chaves; conteúdo
     comercial; frase de consentimento; aviso `text-xs text-muted` "O TikTok leva alguns minutos para processar; o
     status aparece aqui."; botão "Publicar" **desabilitado até escolher a privacidade**.
   - Estados: vazio (`text-sm text-muted`: "Nenhum vídeo na fila. Cada vídeo pronto em /admin/videos entra aqui
     sozinho."); enviando (botões `disabled`, texto "Enviando…", e o painel recarrega a cada 15 s enquanto houver
     `sending`, como o `/admin/videos`); erro (`Notice tone="warn"` no topo + linha do item).
8. **Já enviados:** lista compacta (miniatura 54×96, título, "NO APP"/"PUBLICADO" + data, link). Sem ações além de
   "Tirar da lista" (com `confirm`).

**Celular (375 px):** tudo empilhado; a miniatura continua 108×192 à esquerda e o texto ao lado; botões quebram linha;
o `select` e os campos ocupam a largura toda.

**Reuso:** `app/components/admin-ui.tsx` (`PageTitle`, `Card`, `Stat`, `Pill`, `Button`, `Field`, `inputCls`, `Notice`,
`when`, `adminMeta`); o padrão de abas, `Visualizador`, recarga automática e corrida de 25 s de
`app/routes/admin/instagram.tsx` e `videos.tsx`; `Copiavel` de `videos.tsx` (mover para `app/components/` se precisar
usar nos dois).

**Critério de pronto (visual):** em 1440 px, os 3 cards lado a lado com a mesma altura de topo, stats em 4 colunas, a
faixa "Precisa de você" acima dos stats só quando há `inbox`; em 375 px, nada sai da tela na horizontal, miniatura sem
distorção (9:16), botão "Publicar" desabilitado sem privacidade; nenhum select de privacidade vem preenchido; avatar e
@ visíveis no card da conta e no formulário direto.

## Riscos e cuidados

- **Instagram intacto:** TT1 primeiro; o `tickTikTok` roda em `try/catch` separado; nenhum arquivo do Instagram muda além
  de TT1 e do gancho de TT19. Conferir o painel do Instagram depois do TT2.
- **Post duplicado:** regra do anti-duplicado acima; o teste `publica-e-erra` do TT6 é obrigatório antes do deploy.
- **Auditoria x automático:** as diretrizes pedem que o usuário escolha a privacidade e consinta a cada post. O modo
  "Publicar direto" automático usa padrões salvos pelo dono; isso pode ser questionado na auditoria. Por isso o vídeo de
  demonstração mostra o fluxo manual (TT16) e o automático direto só é ligado depois da aprovação (TT18). O modo
  rascunho não tem esse risco (quem publica é o dono, no app).
- **Conta privada no teste:** se o TikTok exigir conta privada para app não auditado (P10), não deixar o perfil privado:
  ficar no modo rascunho até a auditoria.
- **Tokens:** access de 24 h renovado sozinho; refresh de ~365 dias: o painel avisa com 30 dias; refresh rotativo, sempre
  gravar o novo; nunca logar token, `code` nem `client_secret`; cookie do `state` só em `/admin/tiktok`.
- **Limites:** 1 envio por `tick` (a cada 30 min) fica muito abaixo de 6 `init`/min; o teto de rascunhos pendentes é a
  trava real do modo rascunho.
- **Arquivo apagado:** a limpeza de vídeos apaga MP4 em 45 dias; a validade máxima da fila é 7 dias, então não colide; se
  colidir, a linha vira `skipped` "vídeo apagado".
- **Direito autoral:** mesmas regras dos Reels (material oficial, crédito na tela). Dueto e costura desligados por padrão
  (o vídeo leva imagens de terceiros).
- **React Router:** `tiktok-conectar.ts` e `tiktok-callback.ts` são rotas de recurso (só `loader`); o painel usa `Form`
  normal; componentes de cliente não importam `*.server.ts`. `npm run build` antes de todo push; commit + push ao fim de
  cada passo que estiver verde.
- **Migration:** o executor aplica (permissão do dono de 2026-11-28), confere com `DESCRIBE` e acompanha o deploy no
  log do Coolify.

## Como verificar

- `npm run typecheck` e `npm run build` em cada passo.
- `npx tsx --tsconfig tsconfig.json app/social/core/tiktok.teste.ts` → "ok".
- Mock: `npx tsx scripts/tiktok/mock-api.ts` num terminal; `TIKTOK_API_BASE=http://127.0.0.1:4790 npx tsx --tsconfig
  tsconfig.json scripts/tiktok/teste-fluxo.ts` no outro (PowerShell: `$env:TIKTOK_API_BASE="http://127.0.0.1:4790"; ...`),
  todos os cenários verdes.
- Banco: `SELECT id, post_id, kind, status, container_id, error FROM social_posts WHERE network = 'tiktok' ORDER BY id
  DESC LIMIT 10;` — nunca duas linhas da mesma matéria e `kind`.
- Produção: `docker logs --since 2h <container> | grep "\[tiktok\]"` (comandos em `deploy-vps.md`); nenhum `init`
  repetido para a mesma linha sem `FAILED` antes.
- Painel em 1440 e 375 px conforme o critério de pronto visual.
- `/admin/instagram` sem mudança visível; `/links` igual a antes.

## Como copiar para outro site

Genérico (copiar igual): `app/social/core/tiktok.ts` (+ teste), `app/social/server/tiktok*.server.ts`,
`app/routes/admin/tiktok*.ts(x)`, `scripts/tiktok/`. Do site: bloco `tiktok` no `app/marca.ts` (handle, hashtags,
limites, fila), migration equivalente à 023 (com o número livre do site; a linha `tiktok` em `social_accounts`), rotas
em `app/routes.ts`, item no menu, chamada `tickTikTok()` no robô, gancho no `concluir()` do vídeo, textos de privacidade
e termos, e **um app do TikTok por site** (redirect URI e domínio próprios; `TIKTOK_CLIENT_KEY`/`SECRET` por site).
Pré-requisito: o site já ter o módulo de vídeo funcionando (ordem de `modulo-video.md`).

## Perguntas em aberto (para o dono; cada uma tem recomendação, e sem resposta a execução segue a recomendação)

1. **RESPONDIDA (2026-11-29): conta pessoal** (sem CNPJ; usa todos os sons, link na bio só com 1.000 seguidores). **Tipo de conta e @:** Business (recomendado: link clicável na bio desde o 1º dia e estatísticas; as músicas ficam na
   Biblioteca Comercial, que é a opção segura para um site com anúncios) ou pessoal/Criador (todos os sons em alta, mas
   link na bio só com 1.000 seguidores)? Qual @ (recomendado: o mesmo do Instagram, `respawnou.com.br`, se o TikTok
   aceitar; senão `respawnou`)?
2. **Modo inicial:** "Rascunho no app" (recomendado: público já, sem auditoria, e você põe o som; ~1 min por vídeo no
   celular) ou "Publicar direto" privado enquanto a auditoria não sai?
3. **Volume:** 2 vídeos por dia, intervalo de 4 h, janela 11h–22h (recomendado) ou outro?
4. **Fotos:** RESPONDIDA (2026-11-29): não fazer. No TikTok vão só os vídeos.
5. **Rótulo de IA (`is_aigc`):** ligado (recomendado: a narração é voz sintética e o TikTok pede rótulo em áudio
   realista gerado por IA) ou desligado?
6. **Comentários, dueto e costura:** comentários ligados, dueto e costura desligados (recomendado) ou tudo ligado?
7. **Auditoria:** pedir assim que 5 rascunhos reais saírem bem (recomendado; o Claude escreve os textos em inglês e o
   roteiro do vídeo, você grava a tela) ou só se o modo rascunho cansar?
8. **Depois da auditoria:** publicar direto e automático (recomendado: o roteiro já passa pela sua aprovação) ou manter
   o rascunho para escolher o som?
9. **Legenda:** sem "Siga @" e sem `#fyp` (recomendado) ou manter a legenda atual de `legendas.ts`?
10. **Painel:** página própria `/admin/tiktok` (recomendado) ou aba dentro do `/admin/instagram`?
