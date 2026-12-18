/**
 * A tiny, fully made-up database for offline API tests. Built from the real
 * db/schema.sql so tests break if the schema changes underneath the API.
 */

import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";

export const SEASON = "2025-26";
export const STAR = 1; // guard, best scorer, makes 50% vs 50% expected
export const AVERAGE = 2; // guard, makes 40% vs 50% expected (same as league)
export const CENTER = 9;
export const GAME1 = "0022500001"; // 2025-10-30, BOS (home) 30 - 25 NYK
export const GAME2 = "0022500002"; // 2025-11-02, BOS (home) 40 - 35 NYK
export const NO_BOX = "0022500004"; // 2025-11-08, final in the schedule, no box score downloaded
export const UPCOMING1 = "0022500005"; // 2025-11-12, NYK at BOS
export const UPCOMING2 = "0022500006"; // 2025-11-20, BOS at NYK
export const PLAYOFF = "0042500101"; // 2026-04-20, tip-off not announced

export function seedDb(opts: { withModel?: boolean } = {}): string {
  const path = join(mkdtempSync(join(tmpdir(), "nba-test-")), "test.db");
  const db = new Database(path);
  db.exec(readFileSync(new URL("../../../db/schema.sql", import.meta.url), "utf8"));

  db.prepare(
    "INSERT INTO teams VALUES (10,'BOS','Boston','Celtics'),(20,'NYK','New York','Knicks')",
  ).run();
  const insPlayer = db.prepare("INSERT INTO players VALUES (?,?,?,?,NULL,NULL,NULL,NULL,1)");
  insPlayer.run(STAR, "Luka Dončić", 10, "G");
  insPlayer.run(AVERAGE, "Average Guard", 10, "G-F");
  for (let i = 3; i <= 7; i++) insPlayer.run(i, `Guard ${i}`, 20, "G");
  insPlayer.run(8, "Bench Guard", 20, "G");
  insPlayer.run(CENTER, "Big Center", 20, "C");

  const insSeason = db.prepare(
    `INSERT INTO player_seasons (season, season_type, player_id, team_id, gp, min, pts, reb, ast,
      stl, blk, tov, pf, fgm, fga, fg3m, fg3a, ftm, fta, plus_minus, ts_pct)
     VALUES (?, 'Regular Season', ?, 10, ?, ?, ?, 4, 5, 1, 0, ?, 2, 8, 17, 2, 6, 4, 5, 1, 0.58)`,
  );
  insSeason.run(SEASON, STAR, 60, 36, 33, 4); // most points, most turnovers
  insSeason.run(SEASON, AVERAGE, 60, 30, 15, 1);
  for (let i = 3; i <= 7; i++) insSeason.run(SEASON, i, 50, 25, 10 + i, 2);
  insSeason.run(SEASON, 8, 5, 8, 2, 1); // not qualified (5 GP, 8 MPG): excluded from pools
  insSeason.run(SEASON, CENTER, 60, 30, 20, 2);
  insSeason.run("2024-25", STAR, 70, 36, 28, 4);

  const insGame = db.prepare(
    `INSERT INTO player_games VALUES (?, 'Regular Season', ?, ?, ?, 10, 'BOS vs. NYK', 'W', 35,
      ?, 5, 1, 4, 6, 1, 0, 3, 2, 4, 10, 20, 2, 6, 5, 6, 8)`,
  );
  insGame.run(SEASON, GAME2, "2025-11-02", STAR, 40);
  insGame.run(SEASON, GAME1, "2025-10-30", STAR, 30);
  // The opponent's box score lines (away team, lost both games).
  const insAway = db.prepare(
    `INSERT INTO player_games VALUES (?, 'Regular Season', ?, ?, 3, 20, 'NYK @ BOS', 'L', 30,
      ?, 3, 1, 2, 4, 0, 1, 2, 3, 1, 9, 19, 1, 5, 6, 7, -5)`,
  );
  insAway.run(SEASON, GAME2, "2025-11-02", 35);
  insAway.run(SEASON, GAME1, "2025-10-30", 25);
  // A game with only one team downloaded: must not appear in game lists.
  insGame.run(SEASON, "0022500003", "2025-11-05", STAR, 20);

  // Shots: 10 per player per zone, every xfg = 0.5. STAR makes 5/10, AVERAGE 4/10,
  // CENTER 3/10 -> league made 12/30 = 40% vs expected 50% (league gap -10 pts).
  const insShot = db.prepare(
    `INSERT INTO shots VALUES (?, 'Regular Season', ?, ?, '2025-11-01', ?, 10, 'BOS', 'NYK', 1, 5, 0,
      'Jump Shot', '2PT Field Goal', 'Mid-Range', 'Center(C)', '16-24 ft.', 18, 0, 180, ?, ?)`,
  );
  let event = 0;
  for (const [pid, makes] of [
    [STAR, 5],
    [AVERAGE, 4],
    [CENTER, 3],
  ] as const) {
    for (let i = 0; i < 10; i++) {
      insShot.run(
        SEASON,
        GAME1,
        ++event,
        pid,
        i < makes ? 1 : 0,
        opts.withModel === false ? null : 0.5,
      );
    }
  }

  db.prepare(
    `INSERT INTO shot_splits VALUES (?, ?, 'defender', '0-2 Feet - Very Tight', 0.1, 2, 4, 0.5, 0.5, 0, 0),
                                    (?, ?, 'defender', '0-2 Feet - Very Tight', 0.1, 1, 4, 0.25, 0.25, 0, 0)`,
  ).run(SEASON, STAR, SEASON, AVERAGE);
  db.prepare(
    `INSERT INTO on_off VALUES (?, 10, ?, 'On', 60, 2000, 118, 110, 8),
                               (?, 10, ?, 'Off', 60, 900, 110, 112, -2)`,
  ).run(SEASON, STAR, SEASON, STAR);
  // Schedule: the two finished games, one finished game without box scores yet,
  // and upcoming games (regular season and playoffs).
  const insSched = db.prepare(
    `INSERT INTO schedule VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 3, 1, 1, 3, 'TD Garden', 'Boston', '', '')`,
  );
  insSched.run(
    GAME1,
    SEASON,
    "Regular Season",
    "2025-10-30",
    "2025-10-30T23:30:00Z",
    3,
    "Final",
    10,
    20,
    30,
    25,
  );
  insSched.run(
    GAME2,
    SEASON,
    "Regular Season",
    "2025-11-02",
    "2025-11-02T23:30:00Z",
    3,
    "Final",
    10,
    20,
    40,
    35,
  );
  insSched.run(
    NO_BOX,
    SEASON,
    "Regular Season",
    "2025-11-08",
    "2025-11-08T23:30:00Z",
    3,
    "Final",
    20,
    10,
    101,
    99,
  );
  insSched.run(
    UPCOMING2,
    SEASON,
    "Regular Season",
    "2025-11-20",
    "2025-11-21T00:30:00Z",
    1,
    "7:30 pm ET",
    20,
    10,
    null,
    null,
  );
  insSched.run(
    UPCOMING1,
    SEASON,
    "Regular Season",
    "2025-11-12",
    "2025-11-13T00:00:00Z",
    1,
    "7:00 pm ET",
    10,
    20,
    null,
    null,
  );
  insSched.run(PLAYOFF, SEASON, "Playoffs", "2026-04-20", null, 1, "TBD", 10, 20, null, null);

  // Same aggregation the pipeline runs (pipeline/nba_pipeline/train.py: update_league_totals).
  db.exec(`INSERT INTO league_zone_totals SELECT season, season_type, zone_basic, COUNT(*),
    SUM(made), COUNT(xfg), COALESCE(SUM(CASE WHEN xfg IS NOT NULL THEN made END), 0),
    COALESCE(SUM(xfg), 0), COALESCE(SUM(xfg * (1 - xfg)), 0)
    FROM shots GROUP BY season, season_type, zone_basic`);
  db.prepare(
    "INSERT INTO refresh_log VALUES ('shots', ?, 'Regular Season', '10', 30, '2026-12-17T00:00:00+00:00')",
  ).run(SEASON);

  if (opts.withModel !== false) {
    db.prepare(
      `INSERT INTO model_info VALUES ('xfg-test', '2026-12-17T00:00:00+00:00', '2024-10-22..2026-05-15',
        '2026-05-17..2026-12-16', 100, 30, 0.22, 0.64, 0.65, 0.01, 0.23, 1,
        '[{"predicted":0.5,"actual":0.4,"n":30}]', '{}', 1)`,
    ).run();
  }
  db.close();
  return path;
}
