"""All timestamps are stored as naive UTC; store-facing times ("tonight") use Atlantic time."""
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

ATLANTIC = ZoneInfo("America/Halifax")


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def local_now() -> datetime:
    return datetime.now(ATLANTIC)


def to_utc_naive(dt: datetime) -> datetime:
    return dt.astimezone(timezone.utc).replace(tzinfo=None)


def iso(dt: datetime | None) -> str | None:
    """Naive UTC -> ISO string with Z so browsers convert to local time."""
    return dt.isoformat(timespec="seconds") + "Z" if dt else None
