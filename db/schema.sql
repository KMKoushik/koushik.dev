-- Cloudflare D1 schema for koushik.dev.
-- Apply with: npx wrangler d1 execute koushik-dev --remote --file db/schema.sql

CREATE TABLE IF NOT EXISTS envshare_secrets (
  id TEXT PRIMARY KEY,
  encrypted TEXT NOT NULL,
  iv TEXT NOT NULL,
  reads INTEGER NOT NULL, -- remaining reads, -1 = unlimited
  created_at INTEGER NOT NULL, -- ms since epoch
  expires_at INTEGER NOT NULL -- ms since epoch
);

CREATE INDEX IF NOT EXISTS envshare_secrets_expires_at
  ON envshare_secrets (expires_at);

CREATE TABLE IF NOT EXISTS shop_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  quantity INTEGER,
  completed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL -- ms since epoch
);

CREATE TABLE IF NOT EXISTS shop_suggestions (
  name TEXT PRIMARY KEY
);
