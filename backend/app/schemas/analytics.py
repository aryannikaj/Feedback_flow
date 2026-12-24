from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.core.enums import (
    FeedbackCategory,
    FeedbackSource,
    FeedbackUrgency,
    ReviewStatus,
)
from app.schemas.pagination import DateRange


class TrendQuery(DateRange):
    granularity: Literal["day", "week", "month"] = Field(
        "day", description="UTC periods starting on the day, Monday or first of month"
    )


class AnalyticsResponse(BaseModel):
    model_category_confidence: float | None
    model_urgency_confidence: float | None
    classified_feedback: int
    manual_review_required: int
    classifications_by_model_version: dict[str, int]
    average_category_confidence: float | None
    average_urgency_confidence: float | None
    total_feedback: int
    urgent_feedback: int
    normal_feedback: int
    pending_classification: int
    failed_classification: int
    bug_reports: int
    feature_requests: int
    general_praise: int
    new_feedback: int
    in_review_feedback: int
    resolved_feedback: int
    unresolved_urgent_feedback: int
    resolution_rate: float


class Period(BaseModel):
    period: date
    bugs: int = 0
    resolved: int = 0
    total: int = 0
    urgent: int = 0
    normal: int = 0
    pending: int = 0
    failed: int = 0


class Trends(BaseModel):
    items: list[Period]


class Share(BaseModel):
    count: int
    percentage: float


class Distribution(BaseModel):
    classified: int
    pending: int
    failed: int
    category: dict[FeedbackCategory, Share]
    urgency: dict[FeedbackUrgency, Share]
    status: dict[ReviewStatus, Share]
    source: dict[FeedbackSource, Share]
    category_vs_urgency: dict[FeedbackCategory, dict[FeedbackUrgency, int]]
