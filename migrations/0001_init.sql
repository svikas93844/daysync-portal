-- Cloudflare D1 Schema for Secure Date-Centric Presentation & Knowledge Management Portal

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('editor', 'viewer')),
  totp_secret TEXT NOT NULL,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS presentations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  presentation_date TEXT NOT NULL,
  title TEXT NOT NULL,
  topic_summary TEXT NOT NULL DEFAULT '',
  speaker_notes TEXT NOT NULL DEFAULT '',
  drive_url TEXT NOT NULL,
  drive_embed_url TEXT NOT NULL,
  drive_file_id TEXT NOT NULL DEFAULT '',
  file_type TEXT NOT NULL DEFAULT 'pptx' CHECK (file_type IN ('pptx', 'pdf', 'doc', 'slides', 'sheet', 'other')),
  tags TEXT NOT NULL DEFAULT '[]',
  created_by TEXT NOT NULL DEFAULT 'editor',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_presentations_date ON presentations(presentation_date);

CREATE TABLE IF NOT EXISTS presentation_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  presentation_id INTEGER NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  link_type TEXT NOT NULL DEFAULT 'external' CHECK (link_type IN ('related_topic', 'external', 'docs', 'repo')),
  related_date TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_presentation_links_pid ON presentation_links(presentation_id);
