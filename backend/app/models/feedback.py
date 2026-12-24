from datetime import datetime

from sqlalchemy import CheckConstraint, Enum, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.enums import (
    ClassificationStatus,
    FeedbackCategory,
    FeedbackSource,
    FeedbackUrgency,
    ReviewStatus,
)
from app.db.base import Base
from app.utils.datetime import utc_now


def choices(cls):
    return Enum(
        cls,
        values_callable=lambda members: [m.value for m in members],
        native_enum=False,
        create_constraint=True,
        validate_strings=True,
    )


class Feedback(Base):
    __tablename__ = "feedback"
    __table_args__ = (
        CheckConstraint("length(trim(text)) BETWEEN 5 AND 5000", name="text_length"),
        CheckConstraint("category_confidence BETWEEN 0 AND 1", name="category_range"),
        CheckConstraint("urgency_confidence BETWEEN 0 AND 1", name="urgency_range"),
        CheckConstraint(
            "(classification_status = 'Classified' AND category IS NOT NULL "
            "AND urgency IS NOT NULL AND category_confidence IS NOT NULL "
            "AND urgency_confidence IS NOT NULL) OR "
            "(classification_status IN ('Pending','Failed') AND category IS NULL "
            "AND urgency IS NULL AND category_confidence IS NULL "
            "AND urgency_confidence IS NULL)",
            name="prediction_state",
        ),
        CheckConstraint("classification_attempts >= 0", name="valid_attempts"),
        CheckConstraint("requires_manual_review IN (0,1)", name="valid_review"),
        Index("ix_feedback_urgency_status", "urgency", "status"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    text: Mapped[str] = mapped_column(Text)
    source: Mapped[FeedbackSource] = mapped_column(choices(FeedbackSource))
    category: Mapped[FeedbackCategory | None] = mapped_column(
        choices(FeedbackCategory), index=True
    )
    urgency: Mapped[FeedbackUrgency | None] = mapped_column(choices(FeedbackUrgency))
    category_confidence: Mapped[float | None]
    urgency_confidence: Mapped[float | None]
    classification_status: Mapped[ClassificationStatus] = mapped_column(
        choices(ClassificationStatus),
        server_default=ClassificationStatus.PENDING.value,
        index=True,
    )
    status: Mapped[ReviewStatus] = mapped_column(
        choices(ReviewStatus), server_default=ReviewStatus.NEW.value, index=True
    )
    model_version: Mapped[str | None] = mapped_column(String(64))
    classified_at: Mapped[datetime | None]
    classification_claim: Mapped[datetime | None]
    requires_manual_review: Mapped[bool] = mapped_column(server_default="0")
    classification_attempts: Mapped[int] = mapped_column(server_default="0")
    last_classification_error: Mapped[str | None] = mapped_column(String(160))
    created_at: Mapped[datetime] = mapped_column(default=utc_now, index=True)
    updated_at: Mapped[datetime] = mapped_column(default=utc_now, onupdate=utc_now)
