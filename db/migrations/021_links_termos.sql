-- 021: o link "Saiba como funciona" das matérias patrocinadas passa a apontar para /anuncie (página única dos termos).
-- O endereço antigo continua funcionando (301), isto só evita o redirecionamento.
SET NAMES utf8mb4;

UPDATE posts SET body = REPLACE(body, '(/conteudo-patrocinado)', '(/anuncie#como-funciona)')
 WHERE sponsor_order_id IS NOT NULL AND body LIKE '%(/conteudo-patrocinado)%';

INSERT INTO schema_migrations (version) VALUES ('021_links_termos');
