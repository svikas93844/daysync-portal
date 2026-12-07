-- Built-in HTTPS Cloud Relay fallback when WebRTC P2P is blocked by mobile hotspots, CGNAT, or AP isolation

CREATE TABLE IF NOT EXISTS remote_relay_frames (
  session_id TEXT PRIMARY KEY,
  frame_seq INTEGER NOT NULL DEFAULT 0,
  frame_data TEXT,
  companion_linked INTEGER NOT NULL DEFAULT 0,
  relay_requested INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS remote_relay_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  sender_side TEXT NOT NULL CHECK (sender_side IN ('host', 'controller')),
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_remote_relay_events_session
  ON remote_relay_events(session_id, id);
