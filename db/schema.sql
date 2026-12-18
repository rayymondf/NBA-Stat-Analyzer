-- NBA Stat Analyzer database schema (single source of truth).
-- Written by pipeline/ (Python), read by app/ (TypeScript via Drizzle).
-- Every statement must be idempotent: the pipeline runs this file on every refresh.
-- If you change a table here, also change app/src/server/db/schema.ts
-- (app/tests/schema.test.ts fails until both match).

PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS teams (
  team_id   INTEGER PRIMARY KEY,
  abbr      TEXT NOT NULL,
  city      TEXT NOT NULL,
  name      TEXT NOT NULL
);

-- One row per player ever seen in a refreshed season. Bio fields are best-effort.
CREATE TABLE IF NOT EXISTS players (
  player_id  INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  team_id    INTEGER,            -- most recent team seen
  position   TEXT,
  height     TEXT,
  weight     TEXT,
  country    TEXT,
  draft_year INTEGER,
  is_active  INTEGER NOT NULL DEFAULT 0
);

-- One row per player per game (box score line).
CREATE TABLE IF NOT EXISTS player_games (
  season      TEXT NOT NULL,       -- '2025-26'
  season_type TEXT NOT NULL,       -- 'Regular Season' | 'Playoffs'
  game_id     TEXT NOT NULL,
  game_date   TEXT NOT NULL,       -- 'YYYY-MM-DD'
  player_id   INTEGER NOT NULL,
  team_id     INTEGER NOT NULL,
  matchup     TEXT NOT NULL,       -- 'BOS vs. NYK' / 'BOS @ NYK'
  wl          TEXT,
  min         REAL NOT NULL,
  pts INTEGER NOT NULL, reb INTEGER NOT NULL, oreb INTEGER NOT NULL, dreb INTEGER NOT NULL,
  ast INTEGER NOT NULL, stl INTEGER NOT NULL, blk INTEGER NOT NULL, tov INTEGER NOT NULL,
  pf  INTEGER NOT NULL, pfd INTEGER NOT NULL,
  fgm INTEGER NOT NULL, fga INTEGER NOT NULL,
  fg3m INTEGER NOT NULL, fg3a INTEGER NOT NULL,
  ftm INTEGER NOT NULL, fta INTEGER NOT NULL,
  plus_minus INTEGER NOT NULL,
  PRIMARY KEY (game_id, player_id)
);
CREATE INDEX IF NOT EXISTS player_games_player ON player_games (player_id, season, season_type);

-- One row per player per season (per-game averages + advanced metrics).
CREATE TABLE IF NOT EXISTS player_seasons (
  season      TEXT NOT NULL,
  season_type TEXT NOT NULL,
  player_id   INTEGER NOT NULL,
  team_id     INTEGER NOT NULL,
  age REAL, gp INTEGER NOT NULL, min REAL NOT NULL,
  pts REAL NOT NULL, reb REAL NOT NULL, ast REAL NOT NULL, stl REAL NOT NULL, blk REAL NOT NULL,
  tov REAL NOT NULL, pf REAL NOT NULL,
  fgm REAL NOT NULL, fga REAL NOT NULL, fg_pct REAL,
  fg3m REAL NOT NULL, fg3a REAL NOT NULL, fg3_pct REAL,
  ftm REAL NOT NULL, fta REAL NOT NULL, ft_pct REAL,
  plus_minus REAL NOT NULL,
  off_rating REAL, def_rating REAL, net_rating REAL,
  ast_pct REAL, ast_to REAL, oreb_pct REAL, dreb_pct REAL, reb_pct REAL,
  tov_pct REAL, efg_pct REAL, ts_pct REAL, usg_pct REAL, pace REAL, pie REAL,
  PRIMARY KEY (season, season_type, player_id)
);

-- Player-tracking shooting buckets (closest defender distance, shot clock). Regular season.
CREATE TABLE IF NOT EXISTS shot_splits (
  season     TEXT NOT NULL,
  player_id  INTEGER NOT NULL,
  split      TEXT NOT NULL,        -- 'defender' | 'shot_clock'
  bucket     TEXT NOT NULL,        -- e.g. '0-2 Feet - Very Tight', '4-0 Very Late'
  fga_freq REAL, fgm REAL NOT NULL, fga REAL NOT NULL, fg_pct REAL, efg_pct REAL,
  fg3m REAL NOT NULL, fg3a REAL NOT NULL,
  PRIMARY KEY (season, player_id, split, bucket)
);

-- Team ratings with the player on vs off the court. Regular season.
CREATE TABLE IF NOT EXISTS on_off (
  season       TEXT NOT NULL,
  team_id      INTEGER NOT NULL,
  player_id    INTEGER NOT NULL,
  court_status TEXT NOT NULL,      -- 'On' | 'Off'
  gp INTEGER NOT NULL, min REAL NOT NULL,
  off_rating REAL, def_rating REAL, net_rating REAL,
  PRIMARY KEY (season, team_id, player_id, court_status)
);

-- Every field-goal attempt. xfg is filled in by `nba-pipeline score`.
CREATE TABLE IF NOT EXISTS shots (
  season      TEXT NOT NULL,
  season_type TEXT NOT NULL,
  game_id     TEXT NOT NULL,
  event_id    INTEGER NOT NULL,
  game_date   TEXT NOT NULL,       -- 'YYYY-MM-DD'
  player_id   INTEGER NOT NULL,
  team_id     INTEGER NOT NULL,
  home_team   TEXT NOT NULL,
  away_team   TEXT NOT NULL,
  period      INTEGER NOT NULL,
  min_left    INTEGER NOT NULL,
  sec_left    INTEGER NOT NULL,
  action_type TEXT NOT NULL,
  shot_type   TEXT NOT NULL,       -- '2PT Field Goal' | '3PT Field Goal'
  zone_basic  TEXT NOT NULL,
  zone_area   TEXT NOT NULL,
  zone_range  TEXT NOT NULL,
  distance    INTEGER NOT NULL,
  loc_x       INTEGER NOT NULL,
  loc_y       INTEGER NOT NULL,
  made        INTEGER NOT NULL,    -- 0/1
  xfg         REAL,                -- model expected make probability
  PRIMARY KEY (game_id, event_id)
);
CREATE INDEX IF NOT EXISTS shots_player ON shots (player_id, season, season_type);

-- The league schedule (ScheduleLeagueV2): upcoming and finished games, regular season
-- (game ids 002...) and playoffs (004...) only. Preseason, All-Star and play-in are left
-- out because the rest of the database has no box scores for them.
CREATE TABLE IF NOT EXISTS schedule (
  game_id      TEXT PRIMARY KEY,
  season       TEXT NOT NULL,
  season_type  TEXT NOT NULL,      -- 'Regular Season' | 'Playoffs'
  game_date    TEXT NOT NULL,      -- 'YYYY-MM-DD', US Eastern date (as NBA.com lists it)
  tipoff_utc   TEXT,               -- ISO timestamp in UTC; NULL if not announced
  status       INTEGER NOT NULL,   -- 1 scheduled, 2 in progress, 3 final
  status_text  TEXT NOT NULL,      -- e.g. '7:00 pm ET', 'Final'
  home_team_id INTEGER NOT NULL,
  away_team_id INTEGER NOT NULL,
  home_score   INTEGER,            -- NULL until the game is final
  away_score   INTEGER,
  home_wins    INTEGER,            -- team record as NBA.com listed it at refresh time
  home_losses  INTEGER,
  away_wins    INTEGER,
  away_losses  INTEGER,
  arena        TEXT,
  arena_city   TEXT,
  label        TEXT,               -- e.g. 'Emirates NBA Cup'; '' if none
  series_text  TEXT                -- playoffs, e.g. 'BOS leads 2-1'; '' if none
);
CREATE INDEX IF NOT EXISTS schedule_date ON schedule (game_date);

-- League shot totals per season, season type and zone. Rebuilt by the pipeline
-- after every scoring pass so the app never has to add up the whole shots table.
CREATE TABLE IF NOT EXISTS league_zone_totals (
  season       TEXT NOT NULL,
  season_type  TEXT NOT NULL,
  zone_basic   TEXT NOT NULL,
  shots        INTEGER NOT NULL,   -- all attempts
  made         INTEGER NOT NULL,   -- all makes
  scored_shots INTEGER NOT NULL,   -- attempts with an xfg value
  scored_made  INTEGER NOT NULL,   -- makes among scored attempts
  expected     REAL NOT NULL,      -- sum of xfg over scored attempts
  variance     REAL NOT NULL,      -- sum of xfg * (1 - xfg) over scored attempts
  PRIMARY KEY (season, season_type, zone_basic)
);

-- One row per trained model. Exactly one row has is_active = 1 once a model passes its gate.
CREATE TABLE IF NOT EXISTS model_info (
  version      TEXT PRIMARY KEY,
  trained_at   TEXT NOT NULL,
  train_range  TEXT NOT NULL,      -- e.g. '2023-10-24..2025-01-31'
  test_range   TEXT NOT NULL,
  n_train      INTEGER NOT NULL,
  n_test       INTEGER NOT NULL,
  brier        REAL NOT NULL,
  log_loss     REAL NOT NULL,
  auc          REAL NOT NULL,
  ece          REAL NOT NULL,      -- expected calibration error (15 bins)
  baseline_brier REAL NOT NULL,    -- zone-average baseline on the same test set
  passed_gate  INTEGER NOT NULL,   -- 1 if it beat the baseline (see pipeline/MODEL_CARD.md)
  calibration  TEXT NOT NULL,      -- JSON [{predicted, actual, n}]
  details      TEXT NOT NULL,      -- JSON: folds, candidates, intervals, slices, features
  is_active    INTEGER NOT NULL DEFAULT 0
);

-- One row per refresh unit (dataset x season x season_type x team). Drives resume/skip.
CREATE TABLE IF NOT EXISTS refresh_log (
  dataset     TEXT NOT NULL,
  season      TEXT NOT NULL,
  season_type TEXT NOT NULL,
  scope       TEXT NOT NULL,       -- 'league' or a team id
  rows        INTEGER NOT NULL,
  fetched_at  TEXT NOT NULL,       -- ISO timestamp (UTC)
  PRIMARY KEY (dataset, season, season_type, scope)
);
