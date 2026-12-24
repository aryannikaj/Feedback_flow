from datetime import UTC, datetime


def utc_now() -> datetime:
    # SQLite DATETIME has no offset. All stored wall times are UTC.
    return datetime.now(UTC).replace(tzinfo=None)


def as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)
