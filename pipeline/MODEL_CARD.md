# Model card: xFG (expected field-goal probability)

Every number below is copied from the training run of **2026-12-17**
(`xfg-20261217-190200`), whose full report is saved next to the model as
`data/models/xfg-20261217-190200.json` and in the `model_info` table
(`details` column). Re-training produces a new version with new numbers.

## What it does

For each field-goal attempt, the model estimates the probability that an
**average NBA shooter** would make that shot, given where and how it was taken.
The app compares a player's actual makes with the sum of these probabilities
("player vs model"): making more than expected suggests above-average
shot-making for that shot diet.

It is not meant for betting, contracts, injury decisions, causal claims, or
ranking "pure shooting talent".

## Data

The `shots` table of `data/nba.db` (see [DATA_CARD.md](DATA_CARD.md)) at training
time: **536,315 shots**, seasons 2024-25, 2025-26 and 2026-27 (in progress),
regular season and playoffs. Label = `made` (0/1; checked to be only 0/1).

## Features (36, unchanged from the previous app)

Ported from the old backend's `build_features` (feature set v2/v3); code in
`pipeline/nba_pipeline/features.py`:

- **Location:** `distance` (ft), `abs_x`, `loc_y`, `angle` (degrees from
  straight-on).
- **Context:** `period` (overtime capped at 5), `seconds_left_period` (0–720),
  `is_three`, `is_home`.
- **Zone one-hots:** 7 `zone_basic` values, 6 `zone_area` values.
- **Action group one-hots:** 15 groups collapsed from 49 NBA `action_type`
  strings (dunk, layup, tip, alley, hook, floater, pullup, stepback, turnaround,
  fadeaway, bank, driving, cutting, running, jump).

**Not used:** defender distance, shooter identity, score, lineup, fatigue,
play type, tracking or video. Differences between actual and expected therefore
include anything these features miss, not only shooting skill.

## Training and evaluation design

Distinct game dates are sorted and split in time order; all shots of one date
stay in the same fold:

| Fold | Share of dates | Dates | Shots | Used for |
|---|---:|---|---:|---|
| Train | 60% | 2024-10-22 .. 2026-01-04 | 328,140 | fit each candidate |
| Tuning | 15% | 2026-01-05 .. 2026-03-22 | 95,494 | pick the candidate (lowest Brier) |
| Calibration | 10% | 2026-03-23 .. 2026-05-15 | 40,950 | fit a sigmoid calibrator on the frozen winner |
| Test | 15% | 2026-05-17 .. 2026-12-16 | 71,731 | final report, used once |

Candidates (identical settings to the old backend, seed 42):

| Candidate | Tuning Brier |
|---|---:|
| Logistic regression (standardized, C=1.0) | 0.22728 |
| **HistGradientBoosting small** (lr 0.08, 300 iters, 31 leaves, min leaf 50) — selected | **0.22553** |
| HistGradientBoosting large (lr 0.05, 400 iters, 63 leaves, min leaf 100, L2 1.0) | 0.22575 |

**Baseline:** each test shot gets its zone's (`zone_basic`) make rate from the
train fold.

**Gate:** the model is activated only if the 95% interval of
(model Brier − baseline Brier) on the test fold is entirely below zero.
Intervals come from 200 bootstrap resamples of whole games (shots in one game
are not independent).

## Results on the test fold (71,731 shots)

| Metric | Model | Zone baseline |
|---|---:|---:|
| Brier score (lower is better) | **0.22636** (95% CI 0.22515–0.22738) | 0.23281 |
| Log loss | 0.64262 | 0.65844 |
| ROC AUC | **0.6493** (95% CI 0.6452–0.6539) | 0.6307 |
| Expected calibration error (15 bins) | 0.0135 | 0.0077 |

Model − baseline Brier: 95% CI **−0.00704 to −0.00588** → **gate passed**; this
version is active and has scored all 536,315 shots.

Test-fold slices (actual make rate vs mean prediction):

| Slice | Shots | Actual | Predicted | Brier |
|---|---:|---:|---:|---:|
| Restricted Area | 20,017 | 65.4% | 66.9% | 0.2053 |
| In The Paint (Non-RA) | 13,609 | 44.2% | 44.5% | 0.2440 |
| Mid-Range | 7,306 | 40.5% | 41.8% | 0.2399 |
| Left Corner 3 | 4,458 | 37.5% | 38.4% | 0.2353 |
| Right Corner 3 | 3,977 | 35.9% | 38.9% | 0.2326 |
| Above the Break 3 | 22,351 | 34.9% | 35.6% | 0.2270 |
| Backcourt | 13 | 69.2% | 5.4% | 0.6281 (13 shots: not meaningful) |
| Regular Season | 68,778 | 46.1% | 47.0% | 0.2264 |
| Playoffs | 2,953 | 43.6% | 47.1% | 0.2245 |

## Known issues (measured, not yet fixed)

1. **The model over-predicts the current season by about 1 point.** In the test
   fold the actual make rate is 46.0% but the mean prediction is 47.0%, and it
   over-predicts in every zone except the 13 backcourt shots. Make rate by fold:
   train 46.8%, tuning 46.8%, calibration 47.5%, test 46.0%. The calibration
   fold has the highest make rate and is 28% playoff shots (other folds: 0–4.4%).
   This is consistent with (but does not prove) the calibrator being fit on an
   unrepresentative period. Effect in the app: for 2026-27 so far, actual 46.1%
   vs expected 47.0%, so a raw "actual − expected" would make the average
   player look about 0.9 points below expectation. This also explains why the
   model's calibration error (0.0135) is worse than the baseline's (0.0077).
2. **Most shots are scored in-sample.** Shots dated up to 2026-05-15 were used
   to fit, select or calibrate this model, so their `xfg` values are not
   out-of-sample predictions. On those periods mean prediction ≈ actual
   (e.g. 2025-26 regular season: 47.1% actual, 47.1% predicted).
3. **Not comparable with the old app's model numbers.** The old v2 model
   reported Brier 0.2244 / AUC 0.662 on a different test period and dataset.
   The test periods differ, so the two sets of numbers cannot be used to say
   which model is better.
4. **Limited signal.** AUC ≈ 0.65 means location and shot type explain only a
   modest part of whether a shot goes in; the old project reached a similar
   ceiling with the same features.

## How the app uses it: league-adjusted comparison (decision 2026-12-17)

Because of known issue 1, the app does **not** show a raw "actual − expected".
It shows each player relative to the whole league against the same model, in
the same season and season type:

```
player_gap = (player makes − Σ player xfg) / player shots
league_gap = (league makes − Σ league xfg) / league shots     -- same season + season type
shown      = player_gap − league_gap                          -- in percentage points
```

A league-average shooter therefore shows 0, whatever the model's overall
bias is that season. For 2026-27 at training time, league_gap = 46.1% − 47.0%
≈ −0.9 points. League sums come from the `league_zone_totals` table, which the
pipeline rebuilds after every scoring pass, so the adjustment updates itself
after every refresh and needs no retraining. Code:
`app/src/server/services/model.ts` (`adjustedGap`).

- **Overall number:** player gap minus the league's overall gap for that season
  and season type.
- **Per-zone numbers:** player gap in a zone minus the league's gap **in that
  same zone**, so zone-level model bias (see the slice table) is also removed
  from the zone breakdown. The overall number does not do this per zone.
- **95% interval:** adjusted ± 1.96 · √(Σ xfg·(1−xfg)) / shots. It covers only
  the chance in whether each shot goes in, treating each `xfg` as exact; it
  ignores model error and the (small) uncertainty of the league gap. With few
  shots the interval is wide, which is the honest signal to show.

What this does and does not do: it removes the model's season-wide (and, in the
zone breakdown, zone-level) bias from player comparisons. It does not fix the
model's per-shot probabilities. The model's own error stays reported above.

Example measured on the real data (2026-12-17): Luka Dončić, 2025-26 regular
season, 1,457 shots: 47.6% actual vs 40.9% expected, league gap 0.0 →
**+6.6 points** (95% CI +4.2 to +9.1). 2026-27 so far, 531 shots: raw gap +4.9,
league gap −0.9 → **+5.8 points** (95% CI +1.8 to +9.9).

Weight: the saved model is 1.1 MB. The web app never loads it: it only reads
the `xfg` column already written to each shot, so serving needs no ML library.

## How to reproduce

```
cd pipeline
uv run nba-pipeline refresh   # data
uv run nba-pipeline train     # train, evaluate, gate; if it passes: activate + score all shots
uv run nba-pipeline status    # shows every model's metrics and which one is active
```

Training is deterministic given the same database (seed 42), but the database
changes on every current-season refresh, so the fold dates and numbers will move.
