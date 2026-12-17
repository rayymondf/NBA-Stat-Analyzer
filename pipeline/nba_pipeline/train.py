"""Train, evaluate and gate the xFG (expected field-goal %) model; score shots.

Design (documented in pipeline/MODEL_CARD.md):
- Chronological split on distinct game dates: train 60% / tuning 15% /
  calibration 10% / test 15%. All shots from one date stay in one fold, so the
  model is always evaluated on games played after everything it learned from.
- Candidates are fit on train; the lowest tuning Brier wins; a sigmoid
  calibrator is fit on the calibration fold; the test fold is scored once.
- Baseline: each shot's zone (zone_basic) league FG% from the train fold.
- Gate: the model passes only if the game-clustered 95% interval of
  (model Brier - baseline Brier) on test lies entirely below zero.
"""

import json
import logging
import sqlite3
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.frozen import FrozenEstimator
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from .db import REPO_ROOT
from .features import FEATURE_COLUMNS, build_features

log = logging.getLogger(__name__)

SEED = 42
FOLD_SHARES = {"train": 0.60, "tuning": 0.15, "calibration": 0.10, "test": 0.15}
BOOTSTRAP_ROUNDS = 200
MODELS_DIR = REPO_ROOT / "data" / "models"


# ---- data ---------------------------------------------------------------

def load_shots(conn: sqlite3.Connection, where: str = "", params: tuple = ()) -> pd.DataFrame:
    sql = ("SELECT s.*, t.abbr AS team_abbr FROM shots s JOIN teams t USING (team_id) "
           f"{where} ORDER BY s.game_date, s.game_id, s.event_id")
    return pd.read_sql_query(sql, conn, params=params)


@dataclass
class Folds:
    masks: dict[str, np.ndarray]
    ranges: dict[str, str]  # fold -> 'first_date..last_date'


def split_by_date(dates: pd.Series) -> Folds:
    """Assign whole game dates to folds in time order using FOLD_SHARES."""
    unique = np.array(sorted(dates.unique()))
    if len(unique) < 20:
        raise ValueError(f"need at least 20 game dates to split, got {len(unique)}")
    bounds, start = {}, 0
    cumulative = 0.0
    for i, (name, share) in enumerate(FOLD_SHARES.items()):
        cumulative += share
        end = len(unique) if i == len(FOLD_SHARES) - 1 else round(cumulative * len(unique))
        bounds[name] = unique[start:end]
        start = end
    masks = {name: dates.isin(set(d)).to_numpy() for name, d in bounds.items()}
    ranges = {name: f"{d[0]}..{d[-1]}" for name, d in bounds.items()}
    return Folds(masks, ranges)


# ---- metrics ------------------------------------------------------------

def ece(y: np.ndarray, p: np.ndarray, bins: int = 15, weights: np.ndarray | None = None) -> float:
    """Expected calibration error: weighted mean |predicted - actual| over equal-width bins."""
    w = np.ones(len(y)) if weights is None else weights
    bucket = np.minimum((p * bins).astype(int), bins - 1)
    total = w.sum()
    err = 0.0
    for b in range(bins):
        m = bucket == b
        wb = w[m].sum()
        if wb > 0:
            err += wb / total * abs(np.average(p[m], weights=w[m]) - np.average(y[m], weights=w[m]))
    return float(err)


def metrics(y: np.ndarray, p: np.ndarray) -> dict[str, float]:
    return {"brier": float(brier_score_loss(y, p)), "log_loss": float(log_loss(y, p, labels=[0, 1])),
            "auc": float(roc_auc_score(y, p)), "ece": ece(y, p)}


def calibration_table(y: np.ndarray, p: np.ndarray, bins: int = 10) -> list[dict[str, float]]:
    bucket = np.minimum((p * bins).astype(int), bins - 1)
    out = []
    for b in range(bins):
        m = bucket == b
        if m.sum() >= 50:  # skip near-empty bins
            out.append({"predicted": round(float(p[m].mean()), 4),
                        "actual": round(float(y[m].mean()), 4), "n": int(m.sum())})
    return out


def bootstrap_intervals(y: np.ndarray, p: np.ndarray, base: np.ndarray,
                        game_ids: np.ndarray) -> dict[str, list[float]]:
    """95% intervals by resampling whole games (shots in one game are not independent)."""
    rng = np.random.default_rng(SEED)
    _, game_index = np.unique(game_ids, return_inverse=True)
    n_games = game_index.max() + 1
    draws: dict[str, list[float]] = {"brier": [], "auc": [], "brier_minus_baseline": []}
    for _ in range(BOOTSTRAP_ROUNDS):
        counts = rng.multinomial(n_games, np.full(n_games, 1 / n_games))
        w = counts[game_index].astype(float)
        keep = w > 0
        yk, pk, bk, wk = y[keep], p[keep], base[keep], w[keep]
        b_model = float(np.average((pk - yk) ** 2, weights=wk))
        b_base = float(np.average((bk - yk) ** 2, weights=wk))
        draws["brier"].append(b_model)
        draws["brier_minus_baseline"].append(b_model - b_base)
        draws["auc"].append(float(roc_auc_score(yk, pk, sample_weight=wk)))
    return {k: [round(float(np.percentile(v, 2.5)), 5), round(float(np.percentile(v, 97.5)), 5)]
            for k, v in draws.items()}


# ---- models -------------------------------------------------------------

def candidates() -> dict[str, Any]:
    """Same three candidates as the old backend's v3 pipeline."""
    return {
        "logistic_regression": make_pipeline(
            StandardScaler(), LogisticRegression(C=1.0, max_iter=500, random_state=SEED)),
        "hist_gb_small": HistGradientBoostingClassifier(
            learning_rate=0.08, max_iter=300, max_leaf_nodes=31, min_samples_leaf=50,
            early_stopping=False, random_state=SEED),
        "hist_gb_large": HistGradientBoostingClassifier(
            learning_rate=0.05, max_iter=400, max_leaf_nodes=63, min_samples_leaf=100,
            l2_regularization=1.0, early_stopping=False, random_state=SEED),
    }


def zone_baseline(train: pd.DataFrame, shots: pd.DataFrame) -> np.ndarray:
    rates = train.groupby("zone_basic")["made"].mean()
    return shots["zone_basic"].map(rates).fillna(train["made"].mean()).to_numpy(dtype=float)


def slices(df: pd.DataFrame, p: np.ndarray) -> dict[str, list[dict[str, Any]]]:
    frame = df.assign(p=p)
    out: dict[str, list[dict[str, Any]]] = {}
    for col in ("zone_basic", "season_type"):
        rows = []
        for key, g in frame.groupby(col):
            rows.append({"slice": key, "n": len(g), "actual": round(float(g["made"].mean()), 4),
                         "predicted": round(float(g["p"].mean()), 4),
                         "brier": round(float(((g["p"] - g["made"]) ** 2).mean()), 4)})
        out[col] = rows
    return out


# ---- commands -----------------------------------------------------------

def train(conn: sqlite3.Connection) -> dict[str, Any]:
    shots = load_shots(conn)
    if shots.empty:
        raise RuntimeError("no shots in the database; run `nba-pipeline refresh` first")
    y = shots["made"].to_numpy(dtype=int)
    if not set(np.unique(y)) <= {0, 1}:
        raise ValueError("made column must be 0/1")
    X = build_features(shots)
    folds = split_by_date(shots["game_date"])
    m = folds.masks
    log.info("Shots: %d. Folds: %s", len(shots),
             {k: (int(v.sum()), folds.ranges[k]) for k, v in m.items()})

    tuning: dict[str, float] = {}
    fitted: dict[str, Any] = {}
    for name, model in candidates().items():
        model.fit(X[m["train"]], y[m["train"]])
        p = model.predict_proba(X[m["tuning"]])[:, 1]
        tuning[name] = float(brier_score_loss(y[m["tuning"]], p))
        fitted[name] = model
        log.info("candidate %-20s tuning Brier %.5f", name, tuning[name])
    winner = min(tuning, key=lambda k: tuning[k])

    calibrated = CalibratedClassifierCV(FrozenEstimator(fitted[winner]), method="sigmoid")
    calibrated.fit(X[m["calibration"]], y[m["calibration"]])

    test = shots[m["test"]]
    y_test = y[m["test"]]
    p_test = calibrated.predict_proba(X[m["test"]])[:, 1]
    base_test = zone_baseline(shots[m["train"]], test)
    model_metrics = metrics(y_test, p_test)
    base_metrics = metrics(y_test, base_test)
    intervals = bootstrap_intervals(y_test, p_test, base_test, test["game_id"].to_numpy())
    passed = intervals["brier_minus_baseline"][1] < 0

    version = "xfg-" + datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    now = datetime.now(UTC).isoformat(timespec="seconds")
    train_end = folds.ranges["calibration"].split("..")[1]
    details = {
        "winner": winner, "tuning_brier": tuning, "folds": folds.ranges,
        "fold_sizes": {k: int(v.sum()) for k, v in m.items()},
        "seasons": sorted(shots["season"].unique().tolist()),
        "season_types": sorted(shots["season_type"].unique().tolist()),
        "test_metrics": model_metrics, "baseline_metrics": base_metrics,
        "intervals_95": intervals, "bootstrap_rounds": BOOTSTRAP_ROUNDS,
        "slices": slices(test, p_test), "features": FEATURE_COLUMNS, "seed": SEED,
        "test_base_rate": round(float(y_test.mean()), 4),
    }

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": calibrated, "features": FEATURE_COLUMNS, "version": version},
                MODELS_DIR / f"{version}.joblib")
    (MODELS_DIR / f"{version}.json").write_text(json.dumps(details, indent=2), encoding="utf-8")

    with conn:
        if passed:
            conn.execute("UPDATE model_info SET is_active = 0")
        conn.execute(
            "INSERT INTO model_info VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (version, now, f"{folds.ranges['train'].split('..')[0]}..{train_end}",
             folds.ranges["test"], int(m["train"].sum() + m["tuning"].sum() + m["calibration"].sum()),
             int(m["test"].sum()), model_metrics["brier"], model_metrics["log_loss"],
             model_metrics["auc"], model_metrics["ece"], base_metrics["brier"], int(passed),
             json.dumps(calibration_table(y_test, p_test)), json.dumps(details), int(passed)))
    log.info("Model %s (%s): test Brier %.5f vs zone baseline %.5f, AUC %.4f, ECE %.4f -> %s",
             version, winner, model_metrics["brier"], base_metrics["brier"], model_metrics["auc"],
             model_metrics["ece"], "PASSED gate, now active" if passed else "FAILED gate, not active")
    return {"version": version, "passed": passed, **details}


def active_model(conn: sqlite3.Connection) -> dict[str, Any] | None:
    row = conn.execute("SELECT version FROM model_info WHERE is_active = 1").fetchone()
    if row is None:
        return None
    path: Path = MODELS_DIR / f"{row[0]}.joblib"
    if not path.exists():
        raise FileNotFoundError(f"active model file missing: {path}")
    return joblib.load(path)  # only files this pipeline wrote itself are loaded


def update_league_totals(conn: sqlite3.Connection) -> None:
    """Rebuild league_zone_totals from the shots table (one GROUP BY, ~1 s)."""
    with conn:
        conn.execute("DELETE FROM league_zone_totals")
        conn.execute(
            "INSERT INTO league_zone_totals SELECT season, season_type, zone_basic, COUNT(*), "
            "SUM(made), COUNT(xfg), COALESCE(SUM(CASE WHEN xfg IS NOT NULL THEN made END), 0), "
            "COALESCE(SUM(xfg), 0), COALESCE(SUM(xfg * (1 - xfg)), 0) "
            "FROM shots GROUP BY season, season_type, zone_basic")


def score(conn: sqlite3.Connection, rescore_all: bool = False) -> int:
    """Write xfg for shots that have none (or all shots with rescore_all), then rebuild
    league totals. Totals are rebuilt even when nothing is scored, because a refresh
    may have replaced shot rows."""
    try:
        return _score(conn, rescore_all)
    finally:
        update_league_totals(conn)


def _score(conn: sqlite3.Connection, rescore_all: bool) -> int:
    bundle = active_model(conn)
    if bundle is None:
        log.warning("No active model yet; run `nba-pipeline train` first. Nothing scored.")
        return 0
    where = "" if rescore_all else "WHERE s.xfg IS NULL"
    shots = load_shots(conn, where)
    if shots.empty:
        log.info("All shots already scored.")
        return 0
    p = bundle["model"].predict_proba(build_features(shots)[bundle["features"]])[:, 1]
    with conn:
        conn.executemany("UPDATE shots SET xfg = ? WHERE game_id = ? AND event_id = ?",
                         zip(p.round(5).tolist(), shots["game_id"], shots["event_id"].tolist(),
                             strict=True))
    log.info("Scored %d shots with %s.", len(shots), bundle["version"])
    return len(shots)
