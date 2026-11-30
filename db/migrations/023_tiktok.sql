-- 023: TikTok (docs/tiktok.md). Conta na linha social_accounts 'tiktok' (criada na 015); fila em social_posts network='tiktok'.
-- Só vídeos (decisão do dono, 2026-11-29). Idempotente: pode rodar de novo se cair no meio (IF NOT EXISTS / MODIFY).
SET NAMES utf8mb4;

ALTER TABLE social_accounts
  MODIFY account_id VARCHAR(80) NULL,                                              -- open_id do TikTok é maior que o id do Instagram
  ADD COLUMN IF NOT EXISTS avatar_url         VARCHAR(600) NULL AFTER username,
  ADD COLUMN IF NOT EXISTS refresh_enc        TEXT         NULL AFTER token_enc,   -- refresh token criptografado (SOCIAL_KEY)
  ADD COLUMN IF NOT EXISTS refresh_expires_at DATETIME     NULL AFTER refresh_enc, -- UTC
  ADD COLUMN IF NOT EXISTS scopes             VARCHAR(200) NULL AFTER refresh_expires_at,
  ADD COLUMN IF NOT EXISTS options            JSON         NULL AFTER models;      -- {"modo":"rascunho","privacidade":null,...}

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

INSERT IGNORE INTO schema_migrations (version) VALUES ('023_tiktok');
