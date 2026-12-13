CREATE TABLE IF NOT EXISTS trees (
  id TEXT PRIMARY KEY,
  owner_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'visible',
  ornament_color TEXT,
  ornament_shape TEXT
);

CREATE INDEX IF NOT EXISTS idx_messages_tree_id ON messages(tree_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
CREATE INDEX IF NOT EXISTS idx_messages_tree_created ON messages(tree_id, created_at DESC);

INSERT OR IGNORE INTO trees (id, owner_name, title, description)
VALUES ('main', 'امیر', 'درخت زمستانی من', 'پیام گرم خود را روی درخت بگذارید.');
