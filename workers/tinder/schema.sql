-- wrld.design/tinder: cards to judge, and the yes or no each voter gave.
-- Apply with: npx wrangler d1 execute wrlddesign-tinder --remote --file workers/tinder/schema.sql
-- Safe to run again: every statement is IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS cards (
  id        TEXT PRIMARY KEY,            -- "<source>:<author>/<slug>", e.g. 21st:ddoemonn/swipe-deck
  source    TEXT NOT NULL,               -- where the design lives, e.g. 21st.dev
  name      TEXT NOT NULL,
  author    TEXT NOT NULL DEFAULT '',
  url       TEXT NOT NULL,               -- the design's own page; the card links out to it
  preview   TEXT NOT NULL,               -- the source's hosted preview image
  category  TEXT NOT NULL,
  tags      TEXT NOT NULL DEFAULT '[]',  -- JSON array of lower-case slugs; the category is always first
  likes     TEXT NOT NULL DEFAULT '',    -- the count the source showed when the card was collected
  active    INTEGER NOT NULL DEFAULT 1,  -- 0 retires a card without losing its votes
  added_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS votes (
  card_id    TEXT NOT NULL REFERENCES cards (id) ON DELETE CASCADE,
  voter      TEXT NOT NULL,              -- a self-chosen label, not an identity
  vote       INTEGER NOT NULL CHECK (vote IN (1, -1)),
  reasons    TEXT NOT NULL DEFAULT '[]', -- JSON array from: layout, motion, color, type, texture, density
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (card_id, voter)
);

CREATE INDEX IF NOT EXISTS cards_category ON cards (category, active);
-- A design is its link: one card per url. Imports rely on this to update a card instead of duplicating it.
CREATE UNIQUE INDEX IF NOT EXISTS cards_url ON cards (url);
CREATE INDEX IF NOT EXISTS votes_voter ON votes (voter);
