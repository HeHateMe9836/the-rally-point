-- Stage 2 schema for The Rally Point.
-- Safe to run more than once. Uses IF NOT EXISTS throughout.

CREATE TABLE IF NOT EXISTS users (
  discord_id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  global_name TEXT,
  avatar TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platoon_leaders (
  id BIGSERIAL PRIMARY KEY,
  platoon_slug TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'leader',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platoon_slug, discord_id)
);

CREATE TABLE IF NOT EXISTS platoon_roster (
  id BIGSERIAL PRIMARY KEY,
  platoon_slug TEXT NOT NULL,
  gamer_tag TEXT NOT NULL,
  role TEXT,
  discord_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platoon_announcements (
  id BIGSERIAL PRIMARY KEY,
  platoon_slug TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  author_discord_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comments (
  id BIGSERIAL PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('clip', 'platoon')),
  target_id TEXT NOT NULL,
  author_discord_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reactions (
  id BIGSERIAL PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('clip', 'platoon')),
  target_id TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  reaction TEXT NOT NULL CHECK (reaction IN ('salute', 'gg', 'fire', 'tank')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (target_type, target_id, discord_id, reaction)
);

CREATE INDEX IF NOT EXISTS platoon_leaders_slug_idx ON platoon_leaders (platoon_slug);
CREATE INDEX IF NOT EXISTS platoon_leaders_discord_idx ON platoon_leaders (discord_id);
CREATE INDEX IF NOT EXISTS platoon_roster_slug_idx ON platoon_roster (platoon_slug, sort_order, id);
CREATE INDEX IF NOT EXISTS platoon_announcements_slug_idx ON platoon_announcements (platoon_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS comments_target_idx ON comments (target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reactions_target_idx ON reactions (target_type, target_id);
