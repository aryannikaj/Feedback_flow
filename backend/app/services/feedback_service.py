from app.core.enums import ClassificationStatus, ReviewStatus
from app.core.exceptions import MissingFeedback
from app.models.feedback import Feedback
from app.repositories.feedback_repository import FeedbackRepository
from app.schemas.feedback import (
    FeedbackCreate,
    FeedbackFilters,
    PaginatedFeedbackResponse,
)


class FeedbackService:
    def __init__(self, repo: FeedbackRepository):
        self.repo = repo

    def submit(self, body: FeedbackCreate):
        return self.repo.insert(
            Feedback(
                **body.model_dump(),
                status=ReviewStatus.NEW,
                classification_status=ClassificationStatus.PENDING,
            )
        )

    def get(self, record_id: int):
        row = self.repo.get(record_id)
        if row is None:
            raise MissingFeedback()
        return row

    def review(self, record_id: int, status: ReviewStatus):
        return self.repo.set_status(self.get(record_id), status)

    def listing(self, q: FeedbackFilters):
        rows, total = self.repo.page(q)
        return PaginatedFeedbackResponse(
            items=rows,
            total=total,
            page=q.page,
            page_size=q.page_size,
            total_pages=(total + q.page_size - 1) // q.page_size,
        )
