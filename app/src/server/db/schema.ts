/**
 * Drizzle mirror of db/schema.sql (the SQL file is the source of truth; the
 * pipeline creates the tables). tests/schema.test.ts fails if the two drift.
 */
import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const teams = sqliteTable("teams", {
  teamId: integer("team_id").primaryKey(),
  abbr: text("abbr").notNull(),
  city: text("city").notNull(),
  name: text("name").notNull(),
});

export const players = sqliteTable("players", {
  playerId: integer("player_id").primaryKey(),
  name: text("name").notNull(),
  teamId: integer("team_id"),
  position: text("position"),
  height: text("height"),
  weight: text("weight"),
  country: text("country"),
  draftYear: integer("draft_year"),
  isActive: integer("is_active").notNull().default(0),
});

export const playerGames = sqliteTable(
  "player_games",
  {
    season: text("season").notNull(),
    seasonType: text("season_type").notNull(),
    gameId: text("game_id").notNull(),
    gameDate: text("game_date").notNull(),
    playerId: integer("player_id").notNull(),
    teamId: integer("team_id").notNull(),
    matchup: text("matchup").notNull(),
    wl: text("wl"),
    min: real("min").notNull(),
    pts: integer("pts").notNull(),
    reb: integer("reb").notNull(),
    oreb: integer("oreb").notNull(),
    dreb: integer("dreb").notNull(),
    ast: integer("ast").notNull(),
    stl: integer("stl").notNull(),
    blk: integer("blk").notNull(),
    tov: integer("tov").notNull(),
    pf: integer("pf").notNull(),
    pfd: integer("pfd").notNull(),
    fgm: integer("fgm").notNull(),
    fga: integer("fga").notNull(),
    fg3m: integer("fg3m").notNull(),
    fg3a: integer("fg3a").notNull(),
    ftm: integer("ftm").notNull(),
    fta: integer("fta").notNull(),
    plusMinus: integer("plus_minus").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.playerId] }),
    index("player_games_player").on(t.playerId, t.season, t.seasonType),
  ],
);

export const playerSeasons = sqliteTable(
  "player_seasons",
  {
    season: text("season").notNull(),
    seasonType: text("season_type").notNull(),
    playerId: integer("player_id").notNull(),
    teamId: integer("team_id").notNull(),
    age: real("age"),
    gp: integer("gp").notNull(),
    min: real("min").notNull(),
    pts: real("pts").notNull(),
    reb: real("reb").notNull(),
    ast: real("ast").notNull(),
    stl: real("stl").notNull(),
    blk: real("blk").notNull(),
    tov: real("tov").notNull(),
    pf: real("pf").notNull(),
    fgm: real("fgm").notNull(),
    fga: real("fga").notNull(),
    fgPct: real("fg_pct"),
    fg3m: real("fg3m").notNull(),
    fg3a: real("fg3a").notNull(),
    fg3Pct: real("fg3_pct"),
    ftm: real("ftm").notNull(),
    fta: real("fta").notNull(),
    ftPct: real("ft_pct"),
    plusMinus: real("plus_minus").notNull(),
    offRating: real("off_rating"),
    defRating: real("def_rating"),
    netRating: real("net_rating"),
    astPct: real("ast_pct"),
    astTo: real("ast_to"),
    orebPct: real("oreb_pct"),
    drebPct: real("dreb_pct"),
    rebPct: real("reb_pct"),
    tovPct: real("tov_pct"),
    efgPct: real("efg_pct"),
    tsPct: real("ts_pct"),
    usgPct: real("usg_pct"),
    pace: real("pace"),
    pie: real("pie"),
  },
  (t) => [primaryKey({ columns: [t.season, t.seasonType, t.playerId] })],
);

export const shotSplits = sqliteTable(
  "shot_splits",
  {
    season: text("season").notNull(),
    playerId: integer("player_id").notNull(),
    split: text("split").notNull(),
    bucket: text("bucket").notNull(),
    fgaFreq: real("fga_freq"),
    fgm: real("fgm").notNull(),
    fga: real("fga").notNull(),
    fgPct: real("fg_pct"),
    efgPct: real("efg_pct"),
    fg3m: real("fg3m").notNull(),
    fg3a: real("fg3a").notNull(),
  },
  (t) => [primaryKey({ columns: [t.season, t.playerId, t.split, t.bucket] })],
);

export const onOff = sqliteTable(
  "on_off",
  {
    season: text("season").notNull(),
    teamId: integer("team_id").notNull(),
    playerId: integer("player_id").notNull(),
    courtStatus: text("court_status").notNull(),
    gp: integer("gp").notNull(),
    min: real("min").notNull(),
    offRating: real("off_rating"),
    defRating: real("def_rating"),
    netRating: real("net_rating"),
  },
  (t) => [primaryKey({ columns: [t.season, t.teamId, t.playerId, t.courtStatus] })],
);

export const shots = sqliteTable(
  "shots",
  {
    season: text("season").notNull(),
    seasonType: text("season_type").notNull(),
    gameId: text("game_id").notNull(),
    eventId: integer("event_id").notNull(),
    gameDate: text("game_date").notNull(),
    playerId: integer("player_id").notNull(),
    teamId: integer("team_id").notNull(),
    homeTeam: text("home_team").notNull(),
    awayTeam: text("away_team").notNull(),
    period: integer("period").notNull(),
    minLeft: integer("min_left").notNull(),
    secLeft: integer("sec_left").notNull(),
    actionType: text("action_type").notNull(),
    shotType: text("shot_type").notNull(),
    zoneBasic: text("zone_basic").notNull(),
    zoneArea: text("zone_area").notNull(),
    zoneRange: text("zone_range").notNull(),
    distance: integer("distance").notNull(),
    locX: integer("loc_x").notNull(),
    locY: integer("loc_y").notNull(),
    made: integer("made").notNull(),
    xfg: real("xfg"),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.eventId] }),
    index("shots_player").on(t.playerId, t.season, t.seasonType),
  ],
);

export const schedule = sqliteTable(
  "schedule",
  {
    gameId: text("game_id").primaryKey(),
    season: text("season").notNull(),
    seasonType: text("season_type").notNull(),
    gameDate: text("game_date").notNull(),
    tipoffUtc: text("tipoff_utc"),
    status: integer("status").notNull(),
    statusText: text("status_text").notNull(),
    homeTeamId: integer("home_team_id").notNull(),
    awayTeamId: integer("away_team_id").notNull(),
    homeScore: integer("home_score"),
    awayScore: integer("away_score"),
    homeWins: integer("home_wins"),
    homeLosses: integer("home_losses"),
    awayWins: integer("away_wins"),
    awayLosses: integer("away_losses"),
    arena: text("arena"),
    arenaCity: text("arena_city"),
    label: text("label"),
    seriesText: text("series_text"),
  },
  (t) => [index("schedule_date").on(t.gameDate)],
);

export const leagueZoneTotals = sqliteTable(
  "league_zone_totals",
  {
    season: text("season").notNull(),
    seasonType: text("season_type").notNull(),
    zoneBasic: text("zone_basic").notNull(),
    shots: integer("shots").notNull(),
    made: integer("made").notNull(),
    scoredShots: integer("scored_shots").notNull(),
    scoredMade: integer("scored_made").notNull(),
    expected: real("expected").notNull(),
    variance: real("variance").notNull(),
  },
  (t) => [primaryKey({ columns: [t.season, t.seasonType, t.zoneBasic] })],
);

export const modelInfo = sqliteTable("model_info", {
  version: text("version").primaryKey(),
  trainedAt: text("trained_at").notNull(),
  trainRange: text("train_range").notNull(),
  testRange: text("test_range").notNull(),
  nTrain: integer("n_train").notNull(),
  nTest: integer("n_test").notNull(),
  brier: real("brier").notNull(),
  logLoss: real("log_loss").notNull(),
  auc: real("auc").notNull(),
  ece: real("ece").notNull(),
  baselineBrier: real("baseline_brier").notNull(),
  passedGate: integer("passed_gate").notNull(),
  calibration: text("calibration").notNull(),
  details: text("details").notNull(),
  isActive: integer("is_active").notNull().default(0),
});

export const refreshLog = sqliteTable(
  "refresh_log",
  {
    dataset: text("dataset").notNull(),
    season: text("season").notNull(),
    seasonType: text("season_type").notNull(),
    scope: text("scope").notNull(),
    rows: integer("rows").notNull(),
    fetchedAt: text("fetched_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.dataset, t.season, t.seasonType, t.scope] })],
);

export const allTables = {
  schedule,
  teams,
  players,
  playerGames,
  playerSeasons,
  shotSplits,
  onOff,
  shots,
  leagueZoneTotals,
  modelInfo,
  refreshLog,
};
