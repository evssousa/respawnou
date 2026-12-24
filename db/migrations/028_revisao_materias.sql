-- 028: revisão das matérias fracas (docs/revisao-materias.md).
-- noindex = fica no site, fora do Google e do sitemap. redirect_to = matéria arquivada leva (301) para outra página. Idempotente.
SET NAMES utf8mb4;

ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS noindex     TINYINT(1)   NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS redirect_to VARCHAR(255) NULL;

INSERT IGNORE INTO schema_migrations (version) VALUES ('028_revisao_materias');
