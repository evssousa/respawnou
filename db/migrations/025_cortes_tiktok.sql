-- 025: cortes verticais do vídeo longo na fila do TikTok (docs/video-horizontal.md, VH10).
-- Uma matéria pode ter o vertical normal E cortes (e, no Artigo-lista, vários cortes da mesma matéria). A chave única
-- (post_id, network, kind) da 013 deixava entrar só um: `variante` = 0 no vertical normal e = id do video_job no corte.
-- Idempotente: pode rodar de novo se cair no meio. O índice novo começa por post_id e é criado ANTES de apagar o antigo
-- (a chave estrangeira de post_id precisa de um índice que comece por post_id o tempo todo).
SET NAMES utf8mb4;

ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS variante INT UNSIGNED NOT NULL DEFAULT 0 AFTER kind;
ALTER TABLE social_posts ADD UNIQUE KEY IF NOT EXISTS uq_social_posts_variante (post_id, network, kind, variante);
ALTER TABLE social_posts DROP INDEX IF EXISTS uq_social_posts_kind;

INSERT IGNORE INTO schema_migrations (version) VALUES ('025_cortes_tiktok');
