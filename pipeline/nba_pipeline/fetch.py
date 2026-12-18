"""The only module that talks to stats.nba.com.

Rules learned the hard way (see docs): never pass custom headers (they get
blackholed), keep ~0.65 s between calls, retry transient failures a few times.
"""

import logging
import time
from collections.abc import Callable
from typing import Any

log = logging.getLogger(__name__)

SPACING_SECONDS = 0.65
TIMEOUT_SECONDS = 60
MAX_ATTEMPTS = 3

_last_call = 0.0


def _call(endpoint_cls: Any, parse: Callable[[Any], Any], **params: Any) -> Any:
    global _last_call
    last_error: Exception | None = None
    for attempt in range(1, MAX_ATTEMPTS + 1):
        wait = SPACING_SECONDS - (time.monotonic() - _last_call)
        if wait > 0:
            time.sleep(wait)
        _last_call = time.monotonic()
        try:
            return parse(endpoint_cls(**params, timeout=TIMEOUT_SECONDS))
        except Exception as err:  # nba_api raises plain requests/JSON errors
            last_error = err
            log.warning("%s failed (attempt %d/%d): %s",
                        endpoint_cls.__name__, attempt, MAX_ATTEMPTS, err)
            if attempt < MAX_ATTEMPTS:
                time.sleep(2 * attempt)
    raise RuntimeError(f"{endpoint_cls.__name__} failed after {MAX_ATTEMPTS} attempts") from last_error


def fetch(endpoint_cls: Any, **params: Any) -> dict[str, list[dict[str, Any]]]:
    """Call one nba_api endpoint and return {result_set_name: [row dicts]}."""
    return _call(endpoint_cls, lambda ep: ep.get_normalized_dict(), **params)


def fetch_raw(endpoint_cls: Any, **params: Any) -> dict[str, Any]:
    """Call one nba_api endpoint and return NBA.com's JSON as-is.

    Needed for newer endpoints such as ScheduleLeagueV2, whose normalized
    output is empty (checked 2026-12-17) while the raw JSON holds the data.
    """
    return _call(endpoint_cls, lambda ep: ep.get_dict(), **params)
