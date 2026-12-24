"""Explicit demo fixtures. B/F/P and ! are supplied labels, never ML evaluation data."""

from datetime import timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.enums import (
    ClassificationStatus,
    FeedbackCategory,
    FeedbackSource,
    FeedbackUrgency,
    ReviewStatus,
)
from app.db.session import SessionLocal
from app.models.feedback import Feedback
from app.schemas.feedback import FeedbackCreate, FeedbackResponse
from app.utils.datetime import utc_now


def seed(db: Session) -> int:
    samples = (
        Path(__file__).with_name("samples.txt").read_text(encoding="utf-8").splitlines()
    )
    labels = dict(zip("BFP", FeedbackCategory, strict=True))
    now = utc_now()
    inserted = 0
    for i, line in enumerate(samples):
        code, text = line.split(" ", 1)
        body = FeedbackCreate(text=text, source=list(FeedbackSource)[i % 4])
        if db.scalar(select(Feedback.id).filter_by(**body.model_dump())) is not None:
            continue
        stamp = now - timedelta(hours=i * 11)
        row = Feedback(
            **body.model_dump(),
            status=list(ReviewStatus)[i % 3],
            created_at=stamp,
            updated_at=stamp,
            classification_status=ClassificationStatus.PENDING,
        )
        if i % 10 != 9:
            row.classification_status = ClassificationStatus.CLASSIFIED
            row.category = labels[code[0]]
            row.urgency = (
                FeedbackUrgency.URGENT if code.endswith("!") else FeedbackUrgency.NORMAL
            )
            row.category_confidence = 0.95
            row.urgency_confidence = 0.91
        db.add(row)
        db.flush()
        FeedbackResponse.model_validate(row)
        inserted += 1
    return inserted


if __name__ == "__main__":
    if settings.app_env != "development":
        raise SystemExit("Seeding is limited to development.")
    with SessionLocal.begin() as db:
        count = seed(db)
    print(f"Added {count} demonstration records.")
