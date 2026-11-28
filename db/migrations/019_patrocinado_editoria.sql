-- 019: matérias patrocinadas, editoria escolhida pelo cliente (docs/patrocinado.md).
SET NAMES utf8mb4;

ALTER TABLE sponsored_orders
  ADD COLUMN section VARCHAR(20) NULL AFTER duration;   -- noticias|artigos|guias|promocoes (nunca reviews)

INSERT INTO schema_migrations (version) VALUES ('019_patrocinado_editoria');
