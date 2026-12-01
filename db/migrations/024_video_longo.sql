-- 024: vídeo horizontal longo (docs/video-horizontal.md, VH7): "Resumo da semana" e "Artigo-lista".
-- Idempotente (IF NOT EXISTS): pode rodar de novo sem quebrar.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS video_longos (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tipo          ENUM('resumo','lista') NOT NULL,
  edicao        INT UNSIGNED NOT NULL,
  periodo_ini   DATE NOT NULL,
  periodo_fim   DATE NOT NULL,
  status        ENUM('aguardando','aprovado','gerando','pronto','falhou','descartado') NOT NULL DEFAULT 'aguardando',
  progress      VARCHAR(60)  NULL,                -- "g:42:Parte 5 de 14" enquanto gera; "roteiro" enquanto o Gemini escreve
  origin        ENUM('auto','manual') NOT NULL DEFAULT 'auto',
  itens         JSON NULL,                        -- [{"postId":1,"appid":123,"views":456}] na ordem do ranking (0 = nº 1)
  script        JSON NULL,                        -- RoteiroLongo
  focus         JSON NULL,
  voice_id      VARCHAR(40)  NULL,
  voice_model   VARCHAR(40)  NULL,
  partes        JSON NULL,                        -- {"feitas":[0,1,2],"total":14}: para retomar e para o painel
  chars         INT UNSIGNED NULL,
  duration_s    DECIMAL(6,1) NULL,
  video         VARCHAR(300) NULL,
  covers        JSON NULL,                        -- ["/media/.../l1-ab-a.jpg", ".../l1-ab-b.jpg"]
  captions      JSON NULL,                        -- {"titulos":[...],"descricao":"..."}
  youtube_id    VARCHAR(20)  NULL,
  youtube_status VARCHAR(20) NULL,
  error         VARCHAR(1000) NULL,
  attempts      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_at     DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  approved_at   DATETIME NULL,
  rendered_at   DATETIME NULL,
  UNIQUE KEY uq_video_longos (tipo, edicao),
  KEY ix_video_longos_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cortes verticais de um longo (VH10): linhas de video_jobs com longo_id + bloco e serie = 'corte-l<id>' (a chave única
-- (post_id, serie) continua valendo: o vertical normal da matéria tem serie '' e não colide com o corte).
ALTER TABLE video_jobs
  ADD COLUMN IF NOT EXISTS longo_id INT UNSIGNED NULL AFTER post_id,
  ADD COLUMN IF NOT EXISTS bloco    TINYINT UNSIGNED NULL AFTER longo_id,
  ADD KEY IF NOT EXISTS ix_video_jobs_longo (longo_id);

INSERT IGNORE INTO schema_migrations (version) VALUES ('024_video_longo');
