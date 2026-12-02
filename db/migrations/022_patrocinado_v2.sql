-- 022: patrocinado v2 (docs/patrocinado-v2.md): pedido pelo site, pacote Vitrine, extras pagos com agenda.
SET NAMES utf8mb4;

ALTER TABLE sponsored_orders
  ADD COLUMN IF NOT EXISTS origin             ENUM('painel','site') NOT NULL DEFAULT 'painel' AFTER token,
  ADD COLUMN IF NOT EXISTS email_confirmed_at DATETIME     NULL AFTER contact_email,      -- 1ª abertura do link (UTC); painel = NULL
  ADD COLUMN IF NOT EXISTS ip_hash            CHAR(64)     NULL, -- sha256(ip + segredo): limites por IP
  ADD COLUMN IF NOT EXISTS lead              JSON         NULL,            -- {"tipo":"jogo|loja|evento|outro","link":"https://..."}
  ADD COLUMN IF NOT EXISTS game              JSON         NULL AFTER links,              -- ficha da Vitrine
  ADD COLUMN IF NOT EXISTS video_url         VARCHAR(300) NULL,               -- YouTube opcional (todos os pacotes)
  ADD COLUMN IF NOT EXISTS extras            JSON         NULL,          -- [{"codigo":"home_principal","opcao":"24h"},{"codigo":"botao","opcao":"sempre","url":"...","label":"..."}]
  MODIFY COLUMN package ENUM('pequena','maior','vitrine') NULL,
  ADD KEY IF NOT EXISTS ix_sponsored_origin (origin, created_at),
  ADD KEY IF NOT EXISTS ix_sponsored_email (contact_email, created_at),
  ADD KEY IF NOT EXISTS ix_sponsored_ip (ip_hash, created_at);

-- Dados da matéria publicada que a página precisa (ficha do jogo, botão de ação). Só patrocinadas usam.
ALTER TABLE posts
  ADD COLUMN IF NOT EXISTS sponsor_meta JSON NULL AFTER sponsored_until;   -- {"jogo":{...},"botao":{"url":"...","label":"..."}}

ALTER TABLE sponsored_payments
  MODIFY COLUMN kind ENUM('inicial','prorrogacao','extra') NOT NULL,
  ADD COLUMN IF NOT EXISTS itens JSON NULL AFTER opcao;                    -- extra comprado depois: o mesmo formato de sponsored_orders.extras

-- Cada extra contratado (uma linha por extra pago). Visível quando starts_at <= agora < ends_at (ends_at NULL = enquanto a matéria estiver no ar).
CREATE TABLE IF NOT EXISTS sponsored_boosts (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id    INT UNSIGNED NOT NULL,
  payment_id  INT UNSIGNED NULL,                             -- sponsored_payments.id que pagou
  kind        VARCHAR(20)  NOT NULL,                         -- home_principal | home_log | lateral | botao
  opcao       VARCHAR(10)  NOT NULL,                         -- 24h | 48h | 72h | 7d | 15d | 30d | sempre
  price_cents INT UNSIGNED NOT NULL,
  starts_at   DATETIME     NOT NULL,                         -- UTC
  ends_at     DATETIME     NULL,                             -- UTC; NULL = sem fim próprio (botão)
  status      ENUM('agendado','cancelado') NOT NULL DEFAULT 'agendado',
  data        JSON         NULL,                             -- botão: {"url","label"}
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_boost_janela (kind, status, starts_at, ends_at),
  KEY ix_boost_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version) VALUES ('022_patrocinado_v2');
