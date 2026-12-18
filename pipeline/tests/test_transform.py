from datetime import date

from nba_pipeline import transform
from nba_pipeline.seasons import current_season, recent_seasons


def test_iso_date_handles_both_formats() -> None:
    assert transform.iso_date("2025-10-21T00:00:00") == "2025-10-21"
    assert transform.iso_date("20251021") == "2025-10-21"


def test_seasons_roll_over_in_october() -> None:
    assert current_season(date(2026, 9, 30)) == "2025-26"
    assert current_season(date(2026, 10, 1)) == "2026-27"
    assert recent_seasons(3, date(2026, 12, 16)) == ["2026-27", "2025-26", "2024-25"]


def test_player_seasons_merges_advanced_and_keeps_missing_pct_null() -> None:
    base = [{"PLAYER_ID": 1, "PLAYER_NAME": "A", "TEAM_ID": 10, "AGE": 25, "GP": 3,
             "MIN": 30.5, "PTS": 20, "REB": 5, "AST": 4, "STL": 1, "BLK": 0, "TOV": 2, "PF": 3,
             "FGM": 7, "FGA": 15, "FG_PCT": 0.467, "FG3M": 2, "FG3A": 0, "FG3_PCT": None,
             "FTM": 4, "FTA": 5, "FT_PCT": 0.8, "PLUS_MINUS": 1.5}]
    adv = [{"PLAYER_ID": 1, "TS_PCT": 0.58, "USG_PCT": 0.25, "OFF_RATING": 115.0}]
    [row] = transform.player_seasons(base, adv, "2025-26", "Regular Season")
    assert row["gp"] == 3 and row["pts"] == 20.0
    assert row["fg3_pct"] is None
    assert row["ts_pct"] == 0.58 and row["off_rating"] == 115.0
    assert row["pie"] is None  # missing advanced field stays NULL


def test_shots_maps_columns() -> None:
    raw = {"GAME_ID": "0022500001", "GAME_EVENT_ID": 7, "GAME_DATE": "20251021",
           "PLAYER_ID": 1, "TEAM_ID": 10, "HTM": "BOS", "VTM": "NYK", "PERIOD": 1,
           "MINUTES_REMAINING": 11, "SECONDS_REMAINING": 30, "ACTION_TYPE": "Jump Shot",
           "SHOT_TYPE": "3PT Field Goal", "SHOT_ZONE_BASIC": "Above the Break 3",
           "SHOT_ZONE_AREA": "Center(C)", "SHOT_ZONE_RANGE": "24+ ft.", "SHOT_DISTANCE": 25,
           "LOC_X": 5, "LOC_Y": 250, "SHOT_MADE_FLAG": 1}
    [row] = transform.shots([raw], "2025-26", "Regular Season")
    assert row["game_date"] == "2025-10-21" and row["made"] == 1 and row["xfg"] is None
    assert row["event_id"] == 7 and row["home_team"] == "BOS"


def test_schedule_keeps_regular_season_and_playoffs_only() -> None:
    def game(gid: str, status: int, home_score: int = 101) -> dict:
        text = "Final " if status == 3 else "7:00 pm ET"
        return {"gameId": gid, "gameStatus": status, "gameStatusText": text,
                "gameDateEst": "2026-12-17T00:00:00Z", "gameDateTimeUTC": "2026-12-18T00:00:00Z",
                "arenaName": "TD Garden", "arenaCity": "Boston", "gameLabel": "", "seriesText": "",
                "homeTeam": {"teamId": 10, "wins": 20, "losses": 5, "score": home_score},
                "awayTeam": {"teamId": 20, "wins": 12, "losses": 13, "score": 99}}
    raw = {"leagueSchedule": {"gameDates": [{"games": [
        game("0012600001", 3),            # preseason: dropped
        game("0022600001", 3),            # regular season, final
        game("0022600002", 1, 0),         # regular season, upcoming
        game("0042600101", 1, 0),         # playoffs
        {**game("0042600201", 1), "homeTeam": {"teamId": 0}},  # matchup not set yet: dropped
    ]}]}}
    rows = transform.schedule(raw, "2026-27")
    assert [r["game_id"] for r in rows] == ["0022600001", "0022600002", "0042600101"]
    final, upcoming, playoff = rows
    assert final["status_text"] == "Final"
    assert (final["home_score"], final["away_score"]) == (101, 99)
    assert (upcoming["home_score"], upcoming["away_score"]) == (None, None)
    assert upcoming["game_date"] == "2026-12-17"
    assert upcoming["tipoff_utc"] == "2026-12-18T00:00:00Z"
    assert playoff["season_type"] == "Playoffs"
