"""NBA season labels like '2025-26'. A new season starts in October."""

from datetime import date


def current_season(today: date | None = None) -> str:
    today = today or date.today()
    start = today.year if today.month >= 10 else today.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


def previous_season(season: str) -> str:
    start = int(season[:4]) - 1
    return f"{start}-{str(start + 1)[-2:]}"


def recent_seasons(count: int, today: date | None = None) -> list[str]:
    """Current season first, then the `count - 1` seasons before it."""
    seasons = [current_season(today)]
    while len(seasons) < count:
        seasons.append(previous_season(seasons[-1]))
    return seasons
