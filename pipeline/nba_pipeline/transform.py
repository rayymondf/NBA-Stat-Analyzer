"""Pure functions: nba_api row dicts -> rows matching db/schema.sql. No network."""

from typing import Any

Row = dict[str, Any]


def _num(value: Any, default: float | None = None) -> float | None:
    if value is None or value == "":
        return default
    return float(value)


def _int(value: Any) -> int:
    return int(value or 0)


def iso_date(value: Any) -> str:
    """'2025-10-21T00:00:00' or '20251021' -> '2025-10-21'."""
    text = str(value)
    if len(text) == 8 and text.isdigit():
        return f"{text[:4]}-{text[4:6]}-{text[6:]}"
    return text[:10]


def player_games(rows: list[Row], season: str, season_type: str) -> list[Row]:
    return [
        {
            "season": season, "season_type": season_type,
            "game_id": r["GAME_ID"], "game_date": iso_date(r["GAME_DATE"]),
            "player_id": r["PLAYER_ID"], "team_id": r["TEAM_ID"],
            "matchup": r["MATCHUP"], "wl": r.get("WL"),
            "min": _num(r.get("MIN"), 0.0),
            **{k.lower(): _int(r.get(k)) for k in (
                "PTS", "REB", "OREB", "DREB", "AST", "STL", "BLK", "TOV", "PF", "PFD",
                "FGM", "FGA", "FG3M", "FG3A", "FTM", "FTA", "PLUS_MINUS")},
        }
        for r in rows
    ]


_BASE_COLS = ("GP", "MIN", "PTS", "REB", "AST", "STL", "BLK", "TOV", "PF", "FGM", "FGA",
              "FG_PCT", "FG3M", "FG3A", "FG3_PCT", "FTM", "FTA", "FT_PCT", "PLUS_MINUS")
_ADV_COLS = {"OFF_RATING": "off_rating", "DEF_RATING": "def_rating", "NET_RATING": "net_rating",
             "AST_PCT": "ast_pct", "AST_TO": "ast_to", "OREB_PCT": "oreb_pct",
             "DREB_PCT": "dreb_pct", "REB_PCT": "reb_pct", "TM_TOV_PCT": "tov_pct",
             "EFG_PCT": "efg_pct", "TS_PCT": "ts_pct", "USG_PCT": "usg_pct", "PACE": "pace",
             "PIE": "pie"}


def player_seasons(base: list[Row], advanced: list[Row], season: str,
                   season_type: str) -> list[Row]:
    """Merge Base and Advanced LeagueDashPlayerStats rows on PLAYER_ID."""
    adv_by_id = {r["PLAYER_ID"]: r for r in advanced}
    out = []
    for r in base:
        adv = adv_by_id.get(r["PLAYER_ID"], {})
        row: Row = {"season": season, "season_type": season_type,
                    "player_id": r["PLAYER_ID"], "team_id": r["TEAM_ID"],
                    "age": _num(r.get("AGE"))}
        for col in _BASE_COLS:
            nullable = col.endswith("_PCT")
            row[col.lower()] = _num(r.get(col), None if nullable else 0.0)
        row["gp"] = _int(r.get("GP"))
        for src, dst in _ADV_COLS.items():
            row[dst] = _num(adv.get(src))
        out.append(row)
    return out


def shot_splits(rows: list[Row], season: str, split: str, bucket: str) -> list[Row]:
    return [
        {"season": season, "player_id": r["PLAYER_ID"], "split": split, "bucket": bucket,
         "fga_freq": _num(r.get("FGA_FREQUENCY")),
         "fgm": _num(r.get("FGM"), 0.0), "fga": _num(r.get("FGA"), 0.0),
         "fg_pct": _num(r.get("FG_PCT")), "efg_pct": _num(r.get("EFG_PCT")),
         "fg3m": _num(r.get("FG3M"), 0.0), "fg3a": _num(r.get("FG3A"), 0.0)}
        for r in rows
    ]


def on_off(on_rows: list[Row], off_rows: list[Row], season: str) -> list[Row]:
    return [
        {"season": season, "team_id": r["TEAM_ID"], "player_id": r["VS_PLAYER_ID"],
         "court_status": r["COURT_STATUS"], "gp": _int(r.get("GP")),
         "min": _num(r.get("MIN"), 0.0), "off_rating": _num(r.get("OFF_RATING")),
         "def_rating": _num(r.get("DEF_RATING")), "net_rating": _num(r.get("NET_RATING"))}
        for r in [*on_rows, *off_rows]
    ]


def shots(rows: list[Row], season: str, season_type: str) -> list[Row]:
    return [
        {"season": season, "season_type": season_type,
         "game_id": r["GAME_ID"], "event_id": _int(r["GAME_EVENT_ID"]),
         "game_date": iso_date(r["GAME_DATE"]),
         "player_id": r["PLAYER_ID"], "team_id": r["TEAM_ID"],
         "home_team": r["HTM"], "away_team": r["VTM"],
         "period": _int(r["PERIOD"]), "min_left": _int(r["MINUTES_REMAINING"]),
         "sec_left": _int(r["SECONDS_REMAINING"]),
         "action_type": r["ACTION_TYPE"], "shot_type": r["SHOT_TYPE"],
         "zone_basic": r["SHOT_ZONE_BASIC"], "zone_area": r["SHOT_ZONE_AREA"],
         "zone_range": r["SHOT_ZONE_RANGE"], "distance": _int(r["SHOT_DISTANCE"]),
         "loc_x": _int(r["LOC_X"]), "loc_y": _int(r["LOC_Y"]),
         "made": _int(r["SHOT_MADE_FLAG"]), "xfg": None}
        for r in rows
    ]


def player_identities(base: list[Row]) -> list[Row]:
    """(player_id, name, team_id) from LeagueDashPlayerStats Base rows."""
    return [{"player_id": r["PLAYER_ID"], "name": r["PLAYER_NAME"], "team_id": r["TEAM_ID"]}
            for r in base]


def player_bio(rows: list[Row]) -> list[Row]:
    """Bio fields from PlayerIndex rows (best-effort; blanks become NULL)."""
    out = []
    for r in rows:
        draft = str(r.get("DRAFT_YEAR") or "")
        out.append({
            "player_id": r["PERSON_ID"],
            "position": r.get("POSITION") or None, "height": r.get("HEIGHT") or None,
            "weight": str(r["WEIGHT"]) if r.get("WEIGHT") else None,
            "country": r.get("COUNTRY") or None,
            "draft_year": int(draft) if draft.isdigit() else None,
        })
    return out


SCHEDULE_TYPES = {"002": "Regular Season", "004": "Playoffs"}


def schedule(raw: dict[str, Any], season: str) -> list[Row]:
    """ScheduleLeagueV2 raw JSON -> schedule rows (regular season and playoffs only)."""
    out: list[Row] = []
    for day in raw.get("leagueSchedule", {}).get("gameDates", []):
        for g in day.get("games", []):
            game_id = str(g.get("gameId", ""))
            season_type = SCHEDULE_TYPES.get(game_id[:3])
            if not season_type:
                continue
            home, away = g.get("homeTeam") or {}, g.get("awayTeam") or {}
            if not home.get("teamId") or not away.get("teamId"):
                continue  # matchup not decided yet (e.g. future playoff slots)
            status = _int(g.get("gameStatus"))
            final = status == 3
            tipoff = g.get("gameDateTimeUTC") or None
            out.append({
                "game_id": game_id,
                "season": season,
                "season_type": season_type,
                "game_date": iso_date(g.get("gameDateEst")),
                "tipoff_utc": tipoff,
                "status": status,
                "status_text": str(g.get("gameStatusText") or "").strip(),
                "home_team_id": _int(home.get("teamId")),
                "away_team_id": _int(away.get("teamId")),
                "home_score": _int(home.get("score")) if final else None,
                "away_score": _int(away.get("score")) if final else None,
                "home_wins": home.get("wins"),
                "home_losses": home.get("losses"),
                "away_wins": away.get("wins"),
                "away_losses": away.get("losses"),
                "arena": g.get("arenaName") or None,
                "arena_city": g.get("arenaCity") or None,
                "label": g.get("gameLabel") or "",
                "series_text": g.get("seriesText") or "",
            })
    return out
