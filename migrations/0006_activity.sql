-- Account activity log. Rows with notify = 1 also show under the bell until they are read.

CREATE TABLE IF NOT EXISTS activity (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  icon VARCHAR(30) NOT NULL,
  title VARCHAR(300) NOT NULL,
  link VARCHAR(300) NULL,
  notify TINYINT NOT NULL DEFAULT 0,
  read_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_activity_user (user_id, id),
  KEY ix_activity_unread (user_id, notify, read_at),
  KEY ix_activity_project (project_id, id),
  KEY ix_activity_created (created_at),
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_activity_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
