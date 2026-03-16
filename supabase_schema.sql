-- ============================================
-- Neuro Aim – Leaderboard Table
-- Run this in the Supabase SQL Editor
-- ============================================

CREATE TABLE leaderboard (
  id         BIGSERIAL    PRIMARY KEY,
  username   TEXT         NOT NULL,
  score      INTEGER      NOT NULL DEFAULT 0,
  accuracy   INTEGER      NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Fast top-10 query
CREATE INDEX idx_leaderboard_score ON leaderboard (score DESC);

-- Row Level Security: public read + insert
ALTER TABLE leaderboard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read leaderboard"
  ON leaderboard FOR SELECT USING (true);

CREATE POLICY "Anyone can insert scores"
  ON leaderboard FOR INSERT WITH CHECK (true);
