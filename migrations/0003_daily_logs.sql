-- Daily Process Tracker & Presentation Status/Duration columns

CREATE TABLE IF NOT EXISTS daily_logs (
  log_date TEXT PRIMARY KEY,
  focus_goal TEXT NOT NULL DEFAULT '',
  reflection TEXT NOT NULL DEFAULT '',
  study_minutes INTEGER NOT NULL DEFAULT 0,
  tasks TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
