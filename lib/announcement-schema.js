// Website announcements & offers. Idempotent: runs from `npm run migrate` AND automatically when the server starts,
// so the feature works right after deploy even if the migration step is forgotten.
const TABLES = [
`CREATE TABLE IF NOT EXISTS announcements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  business_id INT NOT NULL,
  kind VARCHAR(20) NOT NULL DEFAULT 'announcement',
  layout VARCHAR(20) NOT NULL DEFAULT 'center',
  display_style VARCHAR(12) NOT NULL DEFAULT 'popup',
  title VARCHAR(140) NOT NULL,
  title_sw VARCHAR(140) NULL,
  body TEXT NULL,
  body_sw TEXT NULL,
  badge VARCHAR(24) NULL,
  badge_sw VARCHAR(24) NULL,
  promo_code VARCHAR(40) NULL,
  image_url VARCHAR(500) NULL,
  cta_type VARCHAR(12) NOT NULL DEFAULT 'none',
  cta_label VARCHAR(40) NULL,
  cta_label_sw VARCHAR(40) NULL,
  cta_url VARCHAR(400) NULL,
  cta_message VARCHAR(300) NULL,
  show_countdown TINYINT(1) NOT NULL DEFAULT 0,
  frequency VARCHAR(10) NOT NULL DEFAULT 'once',
  delay_seconds INT NOT NULL DEFAULT 2,
  default_lang VARCHAR(5) NOT NULL DEFAULT 'auto',
  priority INT NOT NULL DEFAULT 0,
  status ENUM('active','paused') NOT NULL DEFAULT 'active',
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  rev INT NOT NULL DEFAULT 1,
  views INT NOT NULL DEFAULT 0,
  clicks INT NOT NULL DEFAULT 0,
  created_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_ann_live (business_id, status, starts_at, ends_at),
  CONSTRAINT fk_ann_biz FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
];

/** run(sql, params) must return a promise. */
async function ensure(run) { for (const t of TABLES) await run(t); }
module.exports = { ensure, TABLES };
