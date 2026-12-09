-- Temporary 15-minute password recovery records (preserves existing password_hash against unauthenticated lockouts)

CREATE TABLE IF NOT EXISTS password_recoveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  recovery_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  used_at INTEGER,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_password_recoveries_user
  ON password_recoveries(user_id, created_at DESC);
