-- 027: agenda de vídeos v2 (docs/agenda-videos-v2.md): tarefas do dono e ajustes das tarefas do calendário.
-- origem 'manual' = criada pelo dono; 'auto' = ajuste (mover, editar, esconder, marcar) de uma tarefa que vem do calendário
-- (chave estável "<tipo>:<dia>"; ocorrência de tarefa que se repete = "rep:<id>:<dia>"). Idempotente.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS video_agenda_tarefas (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  origem        ENUM('manual','auto') NOT NULL DEFAULT 'manual',
  chave         VARCHAR(80) NULL,
  dia_original  DATE NULL,
  titulo        VARCHAR(160) NULL,
  nota          TEXT NULL,
  link          VARCHAR(300) NULL,
  dia           DATE NULL,
  minuto        SMALLINT UNSIGNED NULL,
  ordem         SMALLINT NOT NULL DEFAULT 0,
  feito_em      DATETIME NULL,
  escondida     TINYINT(1) NOT NULL DEFAULT 0,
  repete        ENUM('nao','semanal') NOT NULL DEFAULT 'nao',
  repete_ate    DATE NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_agenda_chave (chave),
  KEY ix_agenda_dia (dia),
  KEY ix_agenda_original (dia_original)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO schema_migrations (version) VALUES ('027_agenda_tarefas');
