from typing import Annotated

from fastapi import APIRouter, Path, Query

from app.api.v1.dependencies import ML, Repo
from app.schemas.error import errors, missing
from app.schemas.feedback import (
    FeedbackCreate,
    FeedbackFilters,
    FeedbackResponse,
    FeedbackStatusUpdate,
    PaginatedFeedbackResponse,
)
from app.schemas.prediction import Batch, Summary
from app.services.classification_service import ClassificationService
from app.services.feedback_service import FeedbackService

router = APIRouter(prefix="/feedback", tags=["Feedback"], responses=errors)
RecordId = Annotated[
    int, Path(alias="id", gt=0, le=2**63 - 1, description="Numeric feedback ID")
]


@router.post("", status_code=201)
def submit(body: FeedbackCreate, repo: Repo, ml: ML) -> FeedbackResponse:
    """Save first, then classify when the models are available."""
    return ClassificationService(repo, ml).submit(body)


@router.post("/classify-pending")
def batch(repo: Repo, ml: ML, body: Batch = Batch()) -> Summary:
    return ClassificationService(repo, ml).batch(body)


@router.post("/{id}/reclassify", responses={**missing, 409: {"description": "Busy"}})
def retry(record_id: RecordId, repo: Repo, ml: ML) -> FeedbackResponse:
    return ClassificationService(repo, ml).retry(record_id)


@router.get("")
def list_feedback(
    filters: Annotated[FeedbackFilters, Query()], repo: Repo
) -> PaginatedFeedbackResponse:
    """Filter by inclusive UTC dates, sort and page matching feedback."""
    return FeedbackService(repo).listing(filters)


@router.get("/{id}", responses=missing)
def get_feedback(record_id: RecordId, repo: Repo) -> FeedbackResponse:
    """Retrieve the complete submission and its current classification state."""
    return FeedbackService(repo).get(record_id)


@router.patch("/{id}/status", responses=missing)
def update_status(
    record_id: RecordId, body: FeedbackStatusUpdate, repo: Repo
) -> FeedbackResponse:
    """Change only the review status. Resolved items may be reopened."""
    return FeedbackService(repo).review(record_id, body.status)
