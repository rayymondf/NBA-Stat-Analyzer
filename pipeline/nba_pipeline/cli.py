"""Command-line entry point: `uv run nba-pipeline <command>`."""

import argparse
import logging
import sqlite3
import sys

from .db import connect, db_path
from .seasons import recent_seasons


def status(conn: sqlite3.Connection) -> None:
    """Print what is in the database (used to write and check pipeline/DATA_CARD.md)."""
    print(f"Database: {db_path()}")
    for table in ("teams", "players", "player_games", "player_seasons", "shot_splits",
                  "on_off", "shots", "model_info", "refresh_log"):
        print(f"  {table:<15}{conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]:>10,}")
    print("Games and shots by season:")
    for r in conn.execute(
        "SELECT g.season, g.season_type, COUNT(DISTINCT g.game_id), MIN(g.game_date), "
        "MAX(g.game_date), (SELECT COUNT(*) FROM shots s WHERE s.season=g.season "
        "AND s.season_type=g.season_type), (SELECT COUNT(*) FROM shots s WHERE s.season=g.season "
        "AND s.season_type=g.season_type AND s.xfg IS NOT NULL) "
        "FROM player_games g GROUP BY 1, 2 ORDER BY 1, 2"):
        print(f"  {r[0]} {r[1]:<15} {r[2]:>5} games  {r[3]}..{r[4]}  {r[5]:>7,} shots "
              f"({r[6]:,} scored)")
    last = conn.execute("SELECT MAX(fetched_at) FROM refresh_log").fetchone()[0]
    print(f"Last refresh (UTC): {last}")
    for r in conn.execute("SELECT version, brier, baseline_brier, auc, ece, passed_gate, is_active "
                          "FROM model_info ORDER BY trained_at"):
        print(f"Model {r[0]}: Brier {r[1]:.5f} (baseline {r[2]:.5f}) AUC {r[3]:.4f} "
              f"ECE {r[4]:.4f} gate={'pass' if r[5] else 'fail'}{' ACTIVE' if r[6] else ''}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="nba-pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    refresh = sub.add_parser("refresh", help="Fetch NBA data into data/nba.db, then score new shots")
    refresh.add_argument("--seasons", type=int, default=3,
                         help="How many seasons to keep, counting the current one (default 3)")
    refresh.add_argument("--season", action="append",
                         help="Refresh only this season, e.g. 2025-26 (repeatable)")
    refresh.add_argument("--force", action="store_true",
                         help="Re-fetch past seasons even if already stored")
    sub.add_parser("train", help="Train + evaluate the xFG model; if it passes, activate and score")
    score_cmd = sub.add_parser("score", help="Write xFG for shots that have none")
    score_cmd.add_argument("--all", action="store_true", help="Re-score every shot")
    sub.add_parser("status", help="Show what is in the database")
    args = parser.parse_args(argv)

    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # player names like "Dončić" on Windows
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
    conn = connect()
    try:
        if args.command == "refresh":
            from .refresh import Refresher  # imports nba_api; keep other commands light
            from .train import score

            seasons = args.season or recent_seasons(args.seasons)
            logging.info("Refreshing %s into %s", ", ".join(seasons), db_path())
            Refresher(conn, force=args.force).run(seasons)
            score(conn)
        elif args.command == "train":
            from .train import score, train

            if train(conn)["passed"]:
                score(conn, rescore_all=True)
        elif args.command == "score":
            from .train import score

            score(conn, rescore_all=args.all)
        elif args.command == "status":
            status(conn)
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
