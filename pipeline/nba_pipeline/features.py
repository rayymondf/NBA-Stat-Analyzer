"""Shot features for the xFG model.

Ported from the old backend (backend/app/services/ml.py, feature set "v2/v3")
so the feature definitions are unchanged; only the input column names differ
(they now come from the `shots` table in db/schema.sql).
"""

import numpy as np
import pandas as pd

ZONES = ["Restricted Area", "In The Paint (Non-RA)", "Mid-Range",
         "Left Corner 3", "Right Corner 3", "Above the Break 3", "Backcourt"]

ZONE_AREAS = ["Left Side(L)", "Left Side Center(LC)", "Center(C)",
              "Right Side Center(RC)", "Right Side(R)", "Back Court(BC)"]

ACTION_GROUPS = ["dunk", "layup", "tip", "alley", "hook", "floater",
                 "pullup", "stepback", "turnaround", "fadeaway", "bank",
                 "driving", "cutting", "running", "jump"]

FEATURE_COLUMNS = (
    ["distance", "abs_x", "loc_y", "angle", "period", "seconds_left_period",
     "is_three", "is_home"]
    + [f"zone_{z}" for z in ZONES]
    + [f"area_{a}" for a in ZONE_AREAS]
    + [f"action_{a}" for a in ACTION_GROUPS]
)

# Columns of the `shots` table (plus team abbreviation) that features need.
REQUIRED = ["distance", "loc_x", "loc_y", "period", "min_left", "sec_left", "shot_type",
            "zone_basic", "zone_area", "action_type", "team_abbr", "home_team"]


def action_group(action: str) -> str:
    """Collapse ~50 NBA action types into 15 groups (first match wins)."""
    a = (action or "").lower()
    for key in ("dunk", "layup", "tip", "alley", "hook", "floater"):
        if key in a:
            return key
    if "pull" in a:
        return "pullup"
    if "step" in a:
        return "stepback"
    for key in ("turnaround", "fadeaway", "bank", "driving", "cutting", "running"):
        if key in a:
            return key
    return "jump"


def build_features(shots: pd.DataFrame) -> pd.DataFrame:
    """float32 feature matrix, columns in FEATURE_COLUMNS order. Raises on missing/null input."""
    missing = [c for c in REQUIRED if c not in shots.columns]
    if missing:
        raise ValueError(f"shots frame is missing columns: {missing}")
    if shots[REQUIRED].isna().any().any():
        raise ValueError("feature input columns contain nulls")

    loc_x = shots["loc_x"].to_numpy(dtype=np.float32)
    loc_y = shots["loc_y"].to_numpy(dtype=np.float32)
    data: dict[str, np.ndarray] = {
        "distance": shots["distance"].to_numpy(dtype=np.float32),
        "abs_x": np.abs(loc_x),
        "loc_y": loc_y,
        # Angle from the hoop in degrees: 0 = straight on, +/-90 = baselines.
        "angle": np.degrees(np.arctan2(loc_x, loc_y)).astype(np.float32),
        # Overtime periods (5, 6, ...) are treated alike.
        "period": np.minimum(shots["period"].to_numpy(dtype=np.float32), 5),
        # Separates normal shots from end-of-quarter heaves.
        "seconds_left_period": np.clip(
            shots["min_left"].to_numpy(dtype=np.float32) * 60
            + shots["sec_left"].to_numpy(dtype=np.float32), 0, 720),
        "is_three": shots["shot_type"].str.contains("3PT").to_numpy(dtype=np.float32),
        "is_home": (shots["team_abbr"] == shots["home_team"]).to_numpy(dtype=np.float32),
    }
    for z in ZONES:
        data[f"zone_{z}"] = (shots["zone_basic"] == z).to_numpy(dtype=np.float32)
    for a in ZONE_AREAS:
        data[f"area_{a}"] = (shots["zone_area"] == a).to_numpy(dtype=np.float32)
    groups = shots["action_type"].map(action_group)
    for g in ACTION_GROUPS:
        data[f"action_{g}"] = (groups == g).to_numpy(dtype=np.float32)
    return pd.DataFrame(data, index=shots.index)[FEATURE_COLUMNS]
