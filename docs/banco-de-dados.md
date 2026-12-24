# Banco de dados

MySQL 8 / MariaDB 10.6+ (Hostinger). Charset `utf8mb4`, collation `utf8mb4_unicode_ci`.
Datas em UTC.

## Migrations

| Arquivo | Conteúdo | Rodada na Hostinger? |
|---|---|---|
| `db/migrations/028_revisao_materias.sql` | `posts.noindex` (fica no site, fora do Google e do sitemap) e `posts.redirect_to` (matéria arquivada leva por 301 a outro caminho interno) | automática no deploy de 2026-12-24 |
| `db/migrations/027_agenda_tarefas.sql` | `video_agenda_tarefas`: tarefas do dono e ajustes das tarefas do calendário da agenda de vídeos (`origem` manual/auto, `chave`, `dia`, `minuto`, `feito_em`, `escondida`, `repete`/`repete_ate`); ver `agenda-videos-v2.md` | automática no deploy de 2026-12-19 (conferir no log) |
| `db/migrations/001_inicial.sql` | Estrutura inicial (tabelas abaixo) + configurações padrão | ✅ 2026-11-10 |
| `db/migrations/002_robo.sql` | 11 fontes RSS + configurações do robô (liga o robô) | ✅ 2026-11-10 |
| `db/migrations/003_seo_midia.sql` | `posts.meta_description`, `focus_keyword`, `tags`; `feed_items.media`; mínimo de 350 palavras | ✅ 2026-11-11 |
| `db/migrations/004_fontes.sql` | Desativa Polygon (bloqueia o servidor); + GamesRadar+, Game Informer, Kotaku, Destructoid, Siliconera | ✅ 2026-11-11 |
| `db/migrations/005_fontes_bloqueadas.sql` | Desativa Destructoid e Siliconera (403 ao servidor); tira ofertas de varejo da fila | ✅ 2026-11-11 |
| `db/migrations/006_ofertas.sql` | `free_games` preenchida pelo robô: `source`, `external_id` (único por origem), `image_url`, `worth`, `description`, `extra`, `post_id`/`post_status`/`post_note` (matéria sobre a oferta) | automática no deploy de 2026-11-11 |
| `db/migrations/007_consenso.sql` | Tabelas `critic_reviews` (nota de cada análise, lida do JSON-LD) e `critic_consensus` (um consenso por jogo, ligado ao post); feeds só de análises da IGN e da Game Informer | automática no deploy de 2026-11-11 |
| `db/migrations/008_igdb.sql` | `games` preenchida pelo IGDB: `igdb_id` (único), `igdb_url`, `hypes`, `release_label` (data imprecisa), `cover_url`, `screenshots`, `trailer`, `summary_en`, `synced_at` | automática no deploy de 2026-11-12 |
| `db/migrations/018_patrocinado.sql` | Matérias patrocinadas (`patrocinado.md`): `posts.sponsor_order_id`, `sponsor_name`, `sponsored_until` (vencimento: a condição de "publicada" exige NULL ou futuro); tabelas `sponsored_orders` (pedido: token do link, status, conteúdo enviado, checagem, decisão, Mercado Pago, pagamento, vencimento) e `sponsored_events` (histórico e avisos do Mercado Pago) | automática no deploy de 2026-11-28 |
| `db/migrations/019_patrocinado_editoria.sql` | `sponsored_orders.section`: editoria escolhida pelo cliente (noticias, artigos, guias, promocoes) | automática no deploy de 2026-11-28 |
| `db/migrations/022_patrocinado_v2.sql` | Patrocinado v2 (`patrocinado-v2.md`): `sponsored_orders` ganha `origin` (painel/site), `email_confirmed_at`, `ip_hash`, `lead`, `game` (ficha da Vitrine), `video_url`, `extras` e o pacote `vitrine`; `posts.sponsor_meta` (ficha e botão de ação); `sponsored_payments.kind` ganha `extra` e `itens`; tabela `sponsored_boosts` (um extra pago: tipo, opção, início, fim, estado) | automática no deploy (aplicada fora de ordem: a 022 ficou livre quando a 023 entrou antes) |
| `db/migrations/010_fichas.sql` | `games` ganha dados de ficha: `releases` (datas por plataforma), `critic_score`/`critic_count`, `modes`, `franchise`, `similar_igdb`, `steam_appid`, `pc_min`/`pc_rec` (requisitos da Steam), `price_brl`, `languages`, `steam_synced_at` e `index_from` (quando a ficha passou a ser indexável; nunca volta a NULL sozinho; índice `ix_games_index`) | automática no deploy |

Como aplicar:

- **Produção:** automático. O `server-app.js` aplica as migrations pendentes toda vez que o app
  inicia (o MySQL da Hostinger só aceita conexão local). Basta commitar o arquivo novo e dar push.
- **Local:** configurar `DB_*` no `.env` e rodar `npm run db:migrate` (aplica só as pendentes,
  registrando em `schema_migrations`).
- **Pelo phpMyAdmin:** colar o conteúdo de cada arquivo, em ordem.
- Toda migration nova é colada no chat quando criada (combinado com o dono do projeto).

Dados de exemplo para desenvolvimento: `npm run db:seed-dev` (apaga posts/jogos; bloqueado com
`NODE_ENV=production`).

## Tabelas

| Tabela | Para quê | Campos importantes |
|---|---|---|
| `games` | Fichas de jogos, calendário | `slug` único, `platforms` JSON, `release_date`, `rawg_id` |
| `posts` | Matérias | `section`+`slug` únicos, `status` (draft/published/archived), `origin` (auto/manual), `body` JSON em blocos, `review` JSON (consenso da crítica), `published_at` (UTC), `source_*`, `image_url`/`image_alt`/`image_credit` (capa), `meta_description`, `focus_keyword`, `tags` JSON |
| `feeds` | Fontes RSS do robô | `url` única, `weight`, `active`, `last_error` |
| `feed_items` | Fila de pautas | `guid_hash` (sha256) único, `status` (new/used/skipped/failed), `reason`, `post_id`, `media` JSON (imagens/vídeos/links do RSS) |
| `critic_reviews` | Análises com nota dos veículos (consenso da crítica) | `game_key`, `url_hash` (único) |
| `critic_consensus` | Um consenso por jogo: post, status, nº de análises | `game_key` (PK) |
| `social_accounts` | Conta do Instagram: token criptografado (AES-256-GCM, chave `SOCIAL_KEY`), interruptor, modo de teste, limites e janela (migration 012) | `network` (PK) |
| `social_posts` | Fila e registro dos posts do Instagram (uma linha por matéria e rede) | `(post_id, network)` único, `status`, `model`, `images`, `caption` |
| `free_games` | Jogos grátis por tempo limitado (Epic + GamerPower, job `ofertas`) | `ends_at`, `starts_at`, `(source, external_id)` |
| `cron_runs` | Histórico do robô | `job`, `status`, `message`, `stats` JSON |
| `settings` | Configurações do admin | `posts_per_day`, `robot_sections`, `robot_enabled` |
| `sponsored_boosts` | Extras pagos com período (migration 022): `kind` (`home_principal`, `home_log`, `lateral`, `botao`), `opcao`, `starts_at`/`ends_at` (UTC), `status` (`agendado`/`cancelado`), `data` do botão | `order_id`, `kind` + janela |
| `sponsored_orders` | Pedidos de matéria patrocinada (migration 018) | `token` único (link do cliente), `status`, `package`/`duration`, `price_cents`, `mp_payment_id` único, `post_id`, `live_until` |
| `sponsored_events` | Histórico de cada pedido e avisos do Mercado Pago | `order_id`, `kind`, `detail` JSON |
| `schema_migrations` | Controle das migrations | `version` |

## Formato dos campos JSON

```jsonc
// posts.body — em p/ul/quote o texto aceita links [texto](url) ("/..." = interno)
[{ "type": "p", "text": "... [PlayStation 5](/plataforma/playstation) ..." },
 { "type": "video", "youtubeId": "abc123def45", "title": "..." },
 { "type": "h2", "text": "..." },
 { "type": "img", "src": "/media/2026/11/slug-2-1a2b3c4d.webp", "alt": "...", "width": 1600, "height": 900, "credit": "Imagem: reprodução/IGN" },
 { "type": "h3", "text": "..." }, { "type": "ul", "items": ["..."] }, { "type": "quote", "text": "..." },
 { "type": "p", "text": "Leia também: [Título](/noticias/slug)" }]

// feed_items.media
{ "images": [{ "url": "https://...", "alt": "..." }], "videos": ["youtubeId"], "links": ["https://store.steampowered.com/app/..."] }

// posts.review (só na editoria reviews)
{ "score": 8.5, "verdict": "...", "pros": ["..."], "cons": ["..."],
  "critics": [{ "outlet": "Veículo", "score": 9, "url": "https://..." }] }
```

## Migrations 013 e 014 (Instagram)
- `013_stories`: `social_posts.kind` (feed|story|reel), índice único `(post_id, network, kind)`, colunas `story_*` em `social_accounts`.
- `014_social_uploads`: `social_posts.overrides` (JSON com as imagens próprias do dono: `trocas` por slide e `extras`).
- `015_videos`: tabela `video_jobs` (roteiro, imagens, estado, arquivos, legendas por rede), colunas `reel_*` em `social_accounts` e linhas `youtube`/`tiktok` em `social_accounts` (reservadas para as fases 2 a 4). Configuração em `settings.video_config`.
- `024_video_longo` (2026-12-01, `video-horizontal.md` VH7): tabela `video_longos` (Resumo da semana / Artigo-lista: `itens` = matérias na ordem do ranking, `script` = RoteiroLongo, `partes` = `{feitas,total}` para retomar, `progress`, `video`, `covers`, `captions`, campos `youtube_*` reservados) e colunas `longo_id`/`bloco` em `video_jobs` (cortes do VH10, que usam `serie = 'corte-l<id>'` e por isso não mexem na chave única `(post_id, serie)`). Idempotente.
- `025_cortes_tiktok` (2026-12-01, `video-horizontal.md` VH10): coluna `social_posts.variante` (0 = normal; id do `video_jobs` no corte de vídeo longo) e chave única `(post_id, network, kind, variante)` no lugar de `(post_id, network, kind)`, para a fila do TikTok aceitar o vertical normal e vários cortes da mesma matéria. Idempotente.
- `026_corte_agenda` (2026-12-01, `video-horizontal.md` VH12): `video_jobs.publish_at` (UTC; data de saída do corte de vídeo longo pelo calendário; o TikTok só envia a partir dela). Idempotente.
