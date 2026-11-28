-- 018: matérias patrocinadas (docs/patrocinado.md, módulo app/patrocinado).
SET NAMES utf8mb4;

-- Matéria patrocinada = posts.sponsor_order_id preenchido. Vencimento na própria linha: a condição de "publicada"
-- passa a exigir sponsored_until NULL (permanente/não patrocinada) ou no futuro.
ALTER TABLE posts
  ADD COLUMN sponsor_order_id INT UNSIGNED NULL AFTER origin,
  ADD COLUMN sponsor_name     VARCHAR(120) NULL AFTER sponsor_order_id,   -- nome no selo "Publicidade · <nome>"
  ADD COLUMN sponsored_until  DATETIME     NULL AFTER sponsor_name,       -- UTC; NULL = permanente
  ADD KEY ix_posts_sponsor (sponsor_order_id);

CREATE TABLE IF NOT EXISTS sponsored_orders (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token              CHAR(43)     NOT NULL,                                -- 32 bytes aleatórios em base64url
  status             ENUM('aguardando_envio','em_analise','ajuste','aguardando_pagamento','pago','no_ar',
                          'encerrado','recusado','expirado','cancelado') NOT NULL DEFAULT 'aguardando_envio',
  contact_name       VARCHAR(120) NULL,                                    -- quem escreveu o e-mail (interno)
  contact_email      VARCHAR(190) NOT NULL,
  admin_note         VARCHAR(1000) NULL,                                   -- observação interna do dono
  advertiser         VARCHAR(120) NULL,                                    -- nome que aparece no selo
  package            ENUM('pequena','maior') NULL,
  duration           ENUM('6m','12m','perm') NULL,
  publish_at         DATETIME     NULL,                                    -- UTC; NULL = assim que pagar
  title              VARCHAR(200) NULL,
  body_text          MEDIUMTEXT   NULL,                                    -- texto como o cliente enviou
  links              JSON         NULL,                                    -- [{"url":"https://...","label":"..."}]
  images             JSON         NULL,                                    -- [{"file":"a1b2.webp","w":1600,"h":900,"credit":""}]
  rights_ok          TINYINT(1)   NOT NULL DEFAULT 0,                      -- declarou direito de uso das imagens
  terms_at           DATETIME     NULL,                                    -- aceite dos termos (UTC)
  submissions        TINYINT UNSIGNED NOT NULL DEFAULT 0,
  submitted_at       DATETIME     NULL,
  check_result       JSON         NULL,                                    -- [{"level":"ok|alerta|bloqueio","code":"...","msg":"..."}]
  decision_reasons   JSON         NULL,                                    -- códigos dos motivos prontos
  decision_note      VARCHAR(1000) NULL,
  decided_at         DATETIME     NULL,
  price_cents        INT UNSIGNED NULL,                                    -- valor cobrado (fixado na aprovação)
  mp_preference_id   VARCHAR(80)  NULL,
  mp_init_point      VARCHAR(600) NULL,                                    -- endereço do Checkout Pro
  mp_pref_expires_at DATETIME     NULL,
  mp_payment_id      VARCHAR(40)  NULL,
  mp_status          VARCHAR(30)  NULL,
  paid_cents         INT UNSIGNED NULL,
  fee_cents          INT UNSIGNED NULL,                                    -- tarifa do Mercado Pago (líquido = paid - fee)
  paid_at            DATETIME     NULL,
  post_id            INT UNSIGNED NULL,
  live_until         DATETIME     NULL,                                    -- cópia de posts.sponsored_until
  link_expires_at    DATETIME     NOT NULL,
  closed_at          DATETIME     NULL,                                    -- quando entrou num estado final
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sponsored_token (token),
  UNIQUE KEY uq_sponsored_payment (mp_payment_id),
  KEY ix_sponsored_status (status, updated_at),
  CONSTRAINT fk_sponsored_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Histórico de cada pedido (linha do tempo no painel e auditoria dos avisos do Mercado Pago).
CREATE TABLE IF NOT EXISTS sponsored_events (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id   INT UNSIGNED NULL,                                            -- NULL = aviso que não achou pedido
  kind       VARCHAR(40)  NOT NULL,                                        -- criado|enviado|ajuste|aprovado|recusado|mp_aviso|pago|publicado|vencido|estorno|erro...
  detail     JSON         NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_sponsored_events_order (order_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version) VALUES ('018_patrocinado');
