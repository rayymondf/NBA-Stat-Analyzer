"""xFG features, split and training on synthetic shots: no network, no real data."""

import numpy as np
import pandas as pd
import pytest

from nba_pipeline import train as train_mod
from nba_pipeline.db import connect
from nba_pipeline.features import FEATURE_COLUMNS, action_group, build_features


def shot_frame(**overrides) -> pd.DataFrame:
    row = {"distance": 25, "loc_x": 0, "loc_y": 250, "period": 1, "min_left": 5, "sec_left": 30,
           "shot_type": "3PT Field Goal", "zone_basic": "Above the Break 3",
           "zone_area": "Center(C)", "action_type": "Pullup Jump shot", "team_abbr": "BOS",
           "home_team": "BOS"}
    row.update(overrides)
    return pd.DataFrame([row])


def test_feature_values() -> None:
    f = build_features(shot_frame(loc_x=-100, loc_y=0, period=6, min_left=0, sec_left=1,
                                  home_team="NYK"))
    assert list(f.columns) == FEATURE_COLUMNS
    r = f.iloc[0]
    assert r["abs_x"] == 100 and r["angle"] == pytest.approx(-90)
    assert r["period"] == 5  # overtime capped
    assert r["seconds_left_period"] == 1 and r["is_three"] == 1 and r["is_home"] == 0
    assert r["zone_Above the Break 3"] == 1 and r["action_pullup"] == 1


def test_action_groups() -> None:
    assert action_group("Driving Dunk Shot") == "dunk"
    assert action_group("Step Back Jump shot") == "stepback"
    assert action_group("Driving Floating Jump Shot") == "driving"
    assert action_group("") == "jump"


def test_build_features_rejects_nulls() -> None:
    with pytest.raises(ValueError):
        build_features(shot_frame(zone_basic=None))


def test_split_is_chronological_and_keeps_dates_whole() -> None:
    dates = pd.Series(np.repeat([f"2025-01-{d:02d}" for d in range(1, 31)], 3))
    folds = train_mod.split_by_date(dates)
    order = ["train", "tuning", "calibration", "test"]
    seen: set[str] = set()
    last = ""
    for name in order:
        fold_dates = set(dates[folds.masks[name]])
        assert not fold_dates & seen  # no date in two folds
        assert min(fold_dates) > last  # each fold strictly after the previous
        seen |= fold_dates
        last = max(fold_dates)
    assert sum(m.sum() for m in folds.masks.values()) == len(dates)


def seed_synthetic(conn, n_dates: int = 40, per_date: int = 150) -> None:
    rng = np.random.default_rng(0)
    conn.execute("INSERT INTO teams VALUES (10, 'BOS', 'Boston', 'Celtics')")
    rows = []
    for d in range(n_dates):
        for i in range(per_date):
            dist = int(rng.integers(0, 30))
            # Same zone for every shot, so only distance carries signal beyond the baseline.
            made = int(rng.random() < max(0.1, 0.75 - dist * 0.02))
            rows.append(("2025-26", "Regular Season", f"G{d:03d}", i, f"2025-{1 + d // 28:02d}-"
                         f"{1 + d % 28:02d}", 1, 10, "BOS", "NYK", 1, 5, 0, "Jump Shot",
                         "2PT Field Goal", "Mid-Range", "Center(C)", "8-16 ft.", dist, 0,
                         dist * 10, made, None))
    conn.executemany(f"INSERT INTO shots VALUES ({','.join('?' * 22)})", rows)
    conn.commit()


def test_train_passes_gate_on_learnable_signal_and_scores(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(train_mod, "MODELS_DIR", tmp_path)
    monkeypatch.setattr(train_mod, "BOOTSTRAP_ROUNDS", 30)
    conn = connect(":memory:")
    seed_synthetic(conn)
    result = train_mod.train(conn)
    assert result["passed"] is True
    assert result["test_metrics"]["brier"] < result["baseline_metrics"]["brier"]
    assert (tmp_path / f"{result['version']}.joblib").exists()
    assert conn.execute("SELECT COUNT(*) FROM model_info WHERE is_active=1").fetchone()[0] == 1
    assert train_mod.score(conn, rescore_all=True) == 40 * 150
    lo, hi = conn.execute("SELECT MIN(xfg), MAX(xfg) FROM shots").fetchone()
    assert 0 < lo < hi < 1
    totals = conn.execute("SELECT shots, made, scored_shots, scored_made, expected FROM "
                          "league_zone_totals").fetchall()
    direct = conn.execute("SELECT COUNT(*), SUM(made), COUNT(xfg), SUM(made), SUM(xfg) "
                          "FROM shots").fetchone()
    assert len(totals) == 1 and tuple(totals[0])[:4] == tuple(direct)[:4]
    assert totals[0][4] == pytest.approx(direct[4])


def test_train_fails_gate_without_signal(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(train_mod, "MODELS_DIR", tmp_path)
    monkeypatch.setattr(train_mod, "BOOTSTRAP_ROUNDS", 30)
    conn = connect(":memory:")
    seed_synthetic(conn)
    rng = np.random.default_rng(1)  # replace labels with pure noise
    conn.executemany("UPDATE shots SET made=? WHERE game_id=? AND event_id=?",
                     [(int(rng.random() < 0.45), g, e)
                      for g, e in conn.execute("SELECT game_id, event_id FROM shots").fetchall()])
    result = train_mod.train(conn)
    assert result["passed"] is False
    assert conn.execute("SELECT COUNT(*) FROM model_info WHERE is_active=1").fetchone()[0] == 0
    assert train_mod.score(conn) == 0  # no active model -> nothing scored
    # Totals still rebuilt, with no scored shots.
    totals = conn.execute("SELECT SUM(shots), SUM(scored_shots) FROM league_zone_totals").fetchone()
    assert tuple(totals) == (40 * 150, 0)
