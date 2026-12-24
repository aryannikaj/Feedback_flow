from pydantic import BaseModel, ConfigDict, Field

from app.core.enums import FeedbackCategory, FeedbackUrgency
from app.schemas.feedback import Message, Score


class PredictionInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: Message


class Prediction(BaseModel):
    category: FeedbackCategory
    urgency: FeedbackUrgency
    category_confidence: Score
    urgency_confidence: Score
    requires_manual_review: bool
    model_version: str = Field(min_length=1, max_length=64)


class Batch(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    limit: int = Field(20, ge=1, le=50)
    include_failed: bool = True


class Summary(BaseModel):
    processed: int = 0
    classified: int = 0
    failed: int = 0
    skipped: int = 0
