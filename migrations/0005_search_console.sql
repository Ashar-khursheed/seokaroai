-- Google Search Console: connected Google accounts, one property per website, daily totals and cached reports.

CREATE TABLE IF NOT EXISTS google_accounts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(255) NOT NULL,
  refresh_token TEXT NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'ok',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_google_account (user_id, email),
  CONSTRAINT fk_google_accounts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS gsc_links (
  project_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  account_id BIGINT UNSIGNED NOT NULL,
  site_url VARCHAR(500) NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'new',
  last_error TEXT NULL,
  sitemaps MEDIUMTEXT NULL,
  last_synced_at DATETIME(3) NULL,
  next_sync_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_gsc_due (next_sync_at),
  CONSTRAINT fk_gsc_links_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_gsc_links_account FOREIGN KEY (account_id) REFERENCES google_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Kept for good, so history grows past the 16 months Google keeps.
CREATE TABLE IF NOT EXISTS gsc_daily (
  project_id BIGINT UNSIGNED NOT NULL,
  day DATE NOT NULL,
  clicks INT UNSIGNED NOT NULL,
  impressions INT UNSIGNED NOT NULL,
  position DECIMAL(6,2) NOT NULL,
  PRIMARY KEY (project_id, day),
  CONSTRAINT fk_gsc_daily_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS gsc_reports (
  project_id BIGINT UNSIGNED NOT NULL,
  range_key VARCHAR(60) NOT NULL,
  data MEDIUMTEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (project_id, range_key),
  CONSTRAINT fk_gsc_reports_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
