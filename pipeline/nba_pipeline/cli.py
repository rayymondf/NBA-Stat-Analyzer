"""Command-line entry point: `uv run nba-pipeline <command>`."""

import argparse


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="nba-pipeline")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("refresh", help="Fetch NBA data into data/nba.db")
    sub.add_parser("train", help="Train the xFG model")
    sub.add_parser("score", help="Write xFG for every shot")
    args = parser.parse_args(argv)
    print(f"{args.command}: not implemented yet")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
