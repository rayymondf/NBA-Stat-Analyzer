"""Command-line entry point: `uv run nba-pipeline <command>`."""

import argparse
import logging

from .db import connect, db_path
from .seasons import recent_seasons


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="nba-pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    refresh = sub.add_parser("refresh", help="Fetch NBA data into data/nba.db")
    refresh.add_argument("--seasons", type=int, default=3,
                         help="How many seasons to keep, counting the current one (default 3)")
    refresh.add_argument("--season", action="append",
                         help="Refresh only this season, e.g. 2025-26 (repeatable)")
    refresh.add_argument("--force", action="store_true",
                         help="Re-fetch past seasons even if already stored")
    sub.add_parser("train", help="Train the xFG model")
    sub.add_parser("score", help="Write xFG for every shot")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")

    if args.command == "refresh":
        from .refresh import Refresher  # imports nba_api; keep CLI startup light

        seasons = args.season or recent_seasons(args.seasons)
        logging.info("Refreshing %s into %s", ", ".join(seasons), db_path())
        conn = connect()
        try:
            Refresher(conn, force=args.force).run(seasons)
        finally:
            conn.close()
        return 0

    print(f"{args.command}: not implemented yet")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
