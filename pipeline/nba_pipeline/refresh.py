"""Fetch NBA data into data/nba.db, one resumable unit at a time.

A unit = one dataset for one season / season type / scope (league or team).
Each unit is written in its own transaction and recorded in refresh_log, so an
interrupted refresh resumes where it stopped. Finished past seasons are never
re-fetched (unless --force); the current season is always refreshed.
"""

import logging
import sqlite3
from collections.abc import Callable

from nba_api.stats.endpoints import (
    leaguedashplayerptshot,
    leaguedashplayerstats,
    playergamelogs,
    playerindex,
    scheduleleaguev2,
    shotchartdetail,
    teamplayeronoffdetails,
)
from nba_api.stats.static import teams as static_teams

from . import transform
from .db import log_unit, replace_rows, unit_done
from .fetch import fetch, fetch_raw
from .seasons import current_season

log = logging.getLogger(__name__)

REGULAR = "Regular Season"
PLAYOFFS = "Playoffs"
LEAGUE = "league"

DEFENDER_BUCKETS = ("0-2 Feet - Very Tight", "2-4 Feet - Tight", "4-6 Feet - Open",
                    "6+ Feet - Wide Open")
SHOT_CLOCK_BUCKETS = ("24-22", "22-18 Very Early", "18-15 Early", "15-7 Average",
                      "7-4 Late", "4-0 Very Late")


class Refresher:
    def __init__(self, conn: sqlite3.Connection, force: bool = False) -> None:
        self.conn = conn
        self.force = force
        self.fetched = 0
        self.skipped = 0

    def unit(self, dataset: str, season: str, season_type: str, scope: str,
             work: Callable[[], int]) -> None:
        """Run `work` (which writes rows and returns a count) unless already done."""
        reusable = season != current_season() and not self.force
        if reusable and unit_done(self.conn, dataset, season, season_type, scope):
            self.skipped += 1
            return
        with self.conn:  # one transaction per unit
            count = work()
            log_unit(self.conn, dataset, season, season_type, scope, count)
        self.fetched += 1
        log.info("%-14s %s %-14s %-10s %6d rows", dataset, season, season_type, scope, count)

    # ---- datasets -------------------------------------------------------

    def teams(self) -> None:
        rows = [{"team_id": t["id"], "abbr": t["abbreviation"], "city": t["city"],
                 "name": t["nickname"]} for t in static_teams.get_teams()]
        with self.conn:
            self.conn.executemany(
                "INSERT OR REPLACE INTO teams VALUES (:team_id, :abbr, :city, :name)", rows)

    def player_games(self, season: str, season_type: str) -> None:
        def work() -> int:
            data = fetch(playergamelogs.PlayerGameLogs, season_nullable=season,
                         season_type_nullable=season_type)
            rows = transform.player_games(data.get("PlayerGameLogs", []), season, season_type)
            replace_rows(self.conn, "player_games",
                         {"season": season, "season_type": season_type}, rows)
            return len(rows)
        self.unit("player_games", season, season_type, LEAGUE, work)

    def player_seasons(self, season: str, season_type: str) -> None:
        def work() -> int:
            common = dict(season=season, per_mode_detailed="PerGame",
                          season_type_all_star=season_type)
            base = fetch(leaguedashplayerstats.LeagueDashPlayerStats,
                         measure_type_detailed_defense="Base", **common)
            adv = fetch(leaguedashplayerstats.LeagueDashPlayerStats,
                        measure_type_detailed_defense="Advanced", **common)
            base_rows = base.get("LeagueDashPlayerStats", [])
            rows = transform.player_seasons(base_rows, adv.get("LeagueDashPlayerStats", []),
                                            season, season_type)
            replace_rows(self.conn, "player_seasons",
                         {"season": season, "season_type": season_type}, rows)
            # Seasons run oldest -> newest, so the newest name/team wins.
            self.conn.executemany(
                "INSERT INTO players (player_id, name, team_id) VALUES (:player_id, :name, :team_id)"
                " ON CONFLICT(player_id) DO UPDATE SET name=excluded.name, team_id=excluded.team_id",
                transform.player_identities(base_rows))
            return len(rows)
        self.unit("player_seasons", season, season_type, LEAGUE, work)

    def shot_splits(self, season: str) -> None:
        def work() -> int:
            rows: list[dict] = []
            for split, param, buckets in (
                ("defender", "close_def_dist_range_nullable", DEFENDER_BUCKETS),
                ("shot_clock", "shot_clock_range_nullable", SHOT_CLOCK_BUCKETS),
            ):
                for bucket in buckets:
                    data = fetch(leaguedashplayerptshot.LeagueDashPlayerPtShot,
                                 season=season, **{param: bucket})
                    rows += transform.shot_splits(data.get("LeagueDashPTShots", []),
                                                  season, split, bucket)
            replace_rows(self.conn, "shot_splits", {"season": season}, rows)
            return len(rows)
        self.unit("shot_splits", season, REGULAR, LEAGUE, work)

    def on_off(self, season: str, team_id: int) -> None:
        def work() -> int:
            data = fetch(teamplayeronoffdetails.TeamPlayerOnOffDetails, team_id=team_id,
                         season=season, measure_type_detailed_defense="Advanced")
            rows = transform.on_off(data.get("PlayersOnCourtTeamPlayerOnOffDetails", []),
                                    data.get("PlayersOffCourtTeamPlayerOnOffDetails", []), season)
            replace_rows(self.conn, "on_off", {"season": season, "team_id": team_id}, rows)
            return len(rows)
        self.unit("on_off", season, REGULAR, str(team_id), work)

    def shots(self, season: str, season_type: str, team_id: int) -> None:
        def work() -> int:
            data = fetch(shotchartdetail.ShotChartDetail, team_id=team_id, player_id=0,
                         season_nullable=season, season_type_all_star=season_type,
                         context_measure_simple="FGA")
            rows = transform.shots(data.get("Shot_Chart_Detail", []), season, season_type)
            replace_rows(self.conn, "shots", {"season": season, "season_type": season_type,
                                              "team_id": team_id}, rows)
            return len(rows)
        self.unit("shots", season, season_type, str(team_id), work)

    def schedule(self, season: str) -> None:
        """Whole-season schedule in one call; the current season is re-fetched every run."""
        def work() -> int:
            raw = fetch_raw(scheduleleaguev2.ScheduleLeagueV2, season=season, league_id="00")
            rows = transform.schedule(raw, season)
            replace_rows(self.conn, "schedule", {"season": season}, rows)
            return len(rows)
        self.unit("schedule", season, "All", LEAGUE, work)

    def player_bio(self, season: str) -> None:
        """Bio + active flag from the official active-roster index (always refreshed)."""
        data = fetch(playerindex.PlayerIndex, season=season, league_id="00",
                     active_nullable="1", historical_nullable="0")
        bio = transform.player_bio(data.get("PlayerIndex", []))
        with self.conn:
            self.conn.execute("UPDATE players SET is_active = 0")
            self.conn.executemany(
                "UPDATE players SET position=:position, height=:height, weight=:weight,"
                " country=:country, draft_year=:draft_year, is_active=1"
                " WHERE player_id=:player_id", bio)
        log.info("player_bio     %s %d active players", season, len(bio))

    # ---- orchestration --------------------------------------------------

    def playoff_team_ids(self, season: str) -> list[int]:
        rows = self.conn.execute(
            "SELECT DISTINCT team_id FROM player_games WHERE season=? AND season_type=?",
            (season, PLAYOFFS)).fetchall()
        return sorted(r[0] for r in rows)

    def run(self, seasons: list[str]) -> None:
        self.teams()
        team_ids = sorted(t["id"] for t in static_teams.get_teams())
        for season in sorted(seasons):  # oldest first
            for season_type in (REGULAR, PLAYOFFS):
                self.player_games(season, season_type)
                self.player_seasons(season, season_type)
            self.shot_splits(season)
            self.schedule(season)
            for team_id in team_ids:
                self.on_off(season, team_id)
            for team_id in team_ids:
                self.shots(season, REGULAR, team_id)
            for team_id in self.playoff_team_ids(season):
                self.shots(season, PLAYOFFS, team_id)
        self.player_bio(max(seasons))
        log.info("Done: %d units fetched, %d already up to date.", self.fetched, self.skipped)
