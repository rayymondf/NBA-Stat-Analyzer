"""Refresh logic against a fake NBA.com: no network."""

from typing import Any

import pytest

from nba_pipeline import refresh as refresh_mod
from nba_pipeline.db import connect
from nba_pipeline.refresh import Refresher
from nba_pipeline.seasons import current_season

PAST = "2023-24"


def fake_fetch(calls: list[str]):
    def _fetch(endpoint_cls: Any, **params: Any) -> dict[str, list[dict[str, Any]]]:
        name = endpoint_cls.__name__
        calls.append(name)
        if name == "PlayerGameLogs":
            if params["season_type_nullable"] == "Playoffs":
                return {"PlayerGameLogs": []}
            return {"PlayerGameLogs": [{
                "GAME_ID": "1", "GAME_DATE": "2023-10-25T00:00:00", "PLAYER_ID": 1,
                "TEAM_ID": 10, "MATCHUP": "BOS vs. NYK", "WL": "W", "MIN": 30.0, "PTS": 20}]}
        if name == "LeagueDashPlayerStats":
            return {"LeagueDashPlayerStats": [{"PLAYER_ID": 1, "PLAYER_NAME": "Test Player",
                                               "TEAM_ID": 10, "GP": 1, "MIN": 30.0}]}
        if name == "PlayerIndex":
            return {"PlayerIndex": [{"PERSON_ID": 1, "POSITION": "G", "DRAFT_YEAR": "2019"}]}
        return {}
    return _fetch


def fake_fetch_raw(calls: list[str]):
    def _fetch_raw(endpoint_cls: Any, **params: Any) -> dict[str, Any]:
        calls.append(endpoint_cls.__name__)
        game = {"gameId": "0022300001", "gameStatus": 1, "gameStatusText": "7:30 pm ET",
                "gameDateEst": "2023-10-26T00:00:00Z", "gameDateTimeUTC": "2023-10-26T23:30:00Z",
                "homeTeam": {"teamId": 10, "wins": 1, "losses": 0, "score": 0},
                "awayTeam": {"teamId": 20, "wins": 0, "losses": 1, "score": 0}}
        return {"leagueSchedule": {"gameDates": [{"games": [game]}]}}
    return _fetch_raw


@pytest.fixture
def setup(monkeypatch: pytest.MonkeyPatch):
    calls: list[str] = []
    monkeypatch.setattr(refresh_mod, "fetch", fake_fetch(calls))
    monkeypatch.setattr(refresh_mod, "fetch_raw", fake_fetch_raw(calls))
    monkeypatch.setattr(refresh_mod.static_teams, "get_teams", lambda: [
        {"id": 10, "abbreviation": "BOS", "city": "Boston", "nickname": "Celtics"}])
    return connect(":memory:"), calls


def test_refresh_writes_rows_and_player_identity(setup) -> None:
    conn, _ = setup
    Refresher(conn).run([PAST])
    assert conn.execute("SELECT pts FROM player_games").fetchone()[0] == 20
    p = conn.execute("SELECT name, position, draft_year, is_active FROM players").fetchone()
    assert tuple(p) == ("Test Player", "G", 2019, 1)


def test_past_season_is_skipped_on_second_run(setup) -> None:
    conn, calls = setup
    Refresher(conn).run([PAST])
    first = len(calls)
    calls.clear()
    second = Refresher(conn)
    second.run([PAST])
    assert calls == ["PlayerIndex"]  # only the always-refreshed bio call
    assert second.fetched == 0 and second.skipped > 0 and first > 1


def test_current_season_is_always_refetched(setup) -> None:
    conn, calls = setup
    Refresher(conn).run([current_season()])
    calls.clear()
    Refresher(conn).run([current_season()])
    assert "PlayerGameLogs" in calls


def test_failed_unit_rolls_back_and_is_not_logged(setup, monkeypatch) -> None:
    conn, _ = setup

    def boom(*_a: Any, **_k: Any):
        raise RuntimeError("upstream down")

    monkeypatch.setattr(refresh_mod, "fetch", boom)
    with pytest.raises(RuntimeError):
        Refresher(conn).player_games(PAST, "Regular Season")
    assert conn.execute("SELECT COUNT(*) FROM refresh_log").fetchone()[0] == 0


def test_refresh_stores_the_schedule(setup) -> None:
    conn, calls = setup
    Refresher(conn).run([PAST])
    assert "ScheduleLeagueV2" in calls
    row = conn.execute("SELECT game_id, status, home_score, home_wins FROM schedule").fetchone()
    assert tuple(row) == ("0022300001", 1, None, 1)
