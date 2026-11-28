-- 020: matérias patrocinadas, pagamentos (inicial e prorrogações) e aviso de vencimento (docs/patrocinado.md, PT19/PT22).
SET NAMES utf8mb4;

ALTER TABLE sponsored_orders
  ADD COLUMN reminded_at DATETIME NULL AFTER live_until;   -- quando saiu o e-mail "vence em 15 dias" (zera ao prorrogar)

-- Todo dinheiro recebido: a cobrança inicial e cada prorrogação. Base da tela Receita.
CREATE TABLE IF NOT EXISTS sponsored_payments (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id     INT UNSIGNED NOT NULL,
  kind         ENUM('inicial','prorrogacao') NOT NULL,
  opcao        VARCHAR(10)  NULL,                          -- prorrogação: 6m | 12m | perm
  price_cents  INT UNSIGNED NOT NULL,
  mp_order_id  VARCHAR(64)  NULL,
  checkout_url VARCHAR(600) NULL,
  expires_at   DATETIME     NULL,                          -- UTC, validade da cobrança
  status       ENUM('pendente','pago','cancelado') NOT NULL DEFAULT 'pendente',
  paid_cents   INT UNSIGNED NULL,
  paid_at      DATETIME     NULL,
  created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sponsored_payments_mp (mp_order_id),
  KEY ix_sponsored_payments_order (order_id),
  KEY ix_sponsored_payments_paid (status, paid_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO sponsored_payments (order_id, kind, price_cents, mp_order_id, status, paid_cents, paid_at)
  SELECT id, 'inicial', COALESCE(price_cents, paid_cents, 0), mp_payment_id, 'pago', paid_cents, paid_at
    FROM sponsored_orders WHERE paid_at IS NOT NULL;

INSERT INTO schema_migrations (version) VALUES ('020_patrocinado_pagamentos');
