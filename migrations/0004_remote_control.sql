-- Remote Workstation Control Sessions & Audit Logs

CREATE TABLE IF NOT EXISTS remote_sessions (
  id TEXT PRIMARY KEY,
  session_code TEXT NOT NULL UNIQUE,
  host_username TEXT NOT NULL,
  host_role TEXT NOT NULL CHECK (host_role IN ('editor', 'viewer')),
  controller_username TEXT,
  controller_role TEXT,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'terminated')),
  permissions_json TEXT NOT NULL,
  offer_sdp TEXT,
  answer_sdp TEXT,
  host_ice_json TEXT NOT NULL DEFAULT '[]',
  controller_ice_json TEXT NOT NULL DEFAULT '[]',
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_remote_sessions_status ON remote_sessions(status, expires_at);

CREATE TABLE IF NOT EXISTS remote_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT,
  actor_username TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_remote_audit_created ON remote_audit_logs(id DESC);
