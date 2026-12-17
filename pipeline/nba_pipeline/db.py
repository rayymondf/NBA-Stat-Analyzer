"""SQLite helpers. The schema lives in db/schema.sql at the repo root."""

import os
import sqlite3
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
SCHEMA_PATH = REPO_ROOT / "db" / "schema.sql"
DEFAULT_DB_PATH = REPO_ROOT / "data" / "nba.db"


def db_path() -> Path:
    return Path(os.environ.get("NBA_DB_PATH", DEFAULT_DB_PATH))


def connect(path: Path | str | None = None) -> sqlite3.Connection:
    """Open the database and make sure every table exists."""
    target = Path(path) if path else db_path()
    if str(target) != ":memory:":
        target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
    return conn


def replace_rows(
    conn: sqlite3.Connection,
    table: str,
    where: dict[str, Any],
    rows: Sequence[dict[str, Any]],
) -> None:
    """Delete the rows matching `where`, then insert `rows` (caller owns the transaction)."""
    clause = " AND ".join(f"{col} = ?" for col in where)
    conn.execute(f"DELETE FROM {table} WHERE {clause}", tuple(where.values()))
    if not rows:
        return
    cols = list(rows[0].keys())
    sql = (f"INSERT OR REPLACE INTO {table} ({', '.join(cols)}) "
           f"VALUES ({', '.join('?' for _ in cols)})")
    conn.executemany(sql, [tuple(r[c] for c in cols) for r in rows])


def log_unit(conn: sqlite3.Connection, dataset: str, season: str, season_type: str,
             scope: str, rows: int) -> None:
    conn.execute(
        "INSERT OR REPLACE INTO refresh_log VALUES (?, ?, ?, ?, ?, ?)",
        (dataset, season, season_type, scope, rows, datetime.now(UTC).isoformat(timespec="seconds")),
    )


def unit_done(conn: sqlite3.Connection, dataset: str, season: str, season_type: str,
              scope: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM refresh_log WHERE dataset=? AND season=? AND season_type=? AND scope=?",
        (dataset, season, season_type, scope),
    ).fetchone()
    return row is not None
