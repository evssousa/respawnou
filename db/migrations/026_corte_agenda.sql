-- 026: data de saída dos cortes verticais do vídeo longo (docs/video-horizontal.md, VH12, calendário).
-- O corte só entra na fila do TikTok a partir de `publish_at` (UTC). NULL = vertical normal, sai quando ficar pronto.
-- Idempotente.
SET NAMES utf8mb4;

ALTER TABLE video_jobs ADD COLUMN IF NOT EXISTS publish_at DATETIME NULL AFTER bloco;

INSERT IGNORE INTO schema_migrations (version) VALUES ('026_corte_agenda');
