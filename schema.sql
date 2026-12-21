CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  starters TEXT, bench TEXT, liberos TEXT, roles TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_a_id INTEGER NOT NULL REFERENCES teams(id),
  team_b_id INTEGER NOT NULL REFERENCES teams(id),
  best_of INTEGER, finished INTEGER NOT NULL DEFAULT 0, winner TEXT,
  sets_won_a INTEGER DEFAULT 0, sets_won_b INTEGER DEFAULT 0, current_set INTEGER DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS rallies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  set_no INTEGER, rally_seq INTEGER, winner TEXT, touches TEXT, fault TEXT,
  score_a INTEGER, score_b INTEGER,
  lineup_a TEXT, lineup_b TEXT
);
CREATE INDEX IF NOT EXISTS idx_rallies_match ON rallies(match_id, rally_seq);
CREATE INDEX IF NOT EXISTS idx_matches_a ON matches(team_a_id);
CREATE INDEX IF NOT EXISTS idx_matches_b ON matches(team_b_id);

CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  number TEXT NOT NULL,
  name TEXT,
  position TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(team_id, number)
);
CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id, number);
-- 既有資料庫升級（新資料庫已由上方 CREATE 包含 lineup 欄位）：
-- ALTER TABLE rallies ADD COLUMN lineup_a TEXT;
-- ALTER TABLE rallies ADD COLUMN lineup_b TEXT;
