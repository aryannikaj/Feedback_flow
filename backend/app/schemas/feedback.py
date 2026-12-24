from datetime import datetime
from typing import Annotated

from feedbackflow_ml.preprocess import normalize
from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
)

from app.core.enums import (
    ClassificationStatus,
    FeedbackCategory,
    FeedbackSource,
    FeedbackUrgency,
    ReviewStatus,
)
from app.schemas.pagination import Pagination
from app.utils.datetime import as_utc


def validate_message(value: str) -> str:
    if "\x00" in value:
        raise ValueError("Remove null characters")
    normalize(value)
    return value


Message = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=5, max_length=5000),
    AfterValidator(validate_message),
]


class FeedbackCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: Message = Field(examples=["Payment freezes on the confirmation page."])
    source: FeedbackSource = Field(examples=["Web"])


class FeedbackStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: ReviewStatus = Field(examples=["In Review"])


Timestamp = Annotated[
    AwareDatetime,
    BeforeValidator(lambda v: as_utc(v) if isinstance(v, datetime) else v),
]
Score = Annotated[float, Field(ge=0, le=1)]


class FeedbackResponse(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "examples": [
                {
                    "id": 1,
                    "text": "Payment freezes on the confirmation page.",
                    "source": "Web",
                    "category": None,
                    "urgency": None,
                    "category_confidence": None,
                    "urgency_confidence": None,
                    "classification_status": "Pending",
                    "model_version": None,
                    "classified_at": None,
                    "requires_manual_review": False,
                    "classification_attempts": 0,
                    "status": "New",
                    "created_at": "2026-12-01T12:00:00Z",
                    "updated_at": "2026-12-01T12:00:00Z",
                }
            ]
        },
    )
    id: int
    text: str
    source: FeedbackSource
    category: FeedbackCategory | None
    urgency: FeedbackUrgency | None
    category_confidence: Score | None
    urgency_confidence: Score | None
    classification_status: ClassificationStatus
    status: ReviewStatus
    model_version: str | None
    classified_at: Timestamp | None
    requires_manual_review: bool
    classification_attempts: int
    created_at: Timestamp
    updated_at: Timestamp


class FeedbackFilters(Pagination):
    unresolved_only: bool = False
    unresolved_first: bool = False
    search: str | None = Field(
        None, max_length=5000, description="Text substring or numeric ID"
    )
    category: FeedbackCategory | None = Field(None, description="Predicted category")
    urgency: FeedbackUrgency | None = Field(None, description="Predicted priority")
    status: ReviewStatus | None = Field(None, description="Current review status")
    classification_status: ClassificationStatus | None = Field(
        None, description="Prediction state"
    )
    source: FeedbackSource | None = Field(None, description="Submission channel")


class PaginatedFeedbackResponse(BaseModel):
    items: list[FeedbackResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
