from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.ml.predictor import FeedbackPredictor
from app.repositories.feedback_repository import FeedbackRepository


# Exit the transactional dependency before FastAPI sends a success response.
def repository(db: Annotated[Session, Depends(get_db, scope="function")]):
    return FeedbackRepository(db)


def predictor(request: Request):
    return getattr(request.app.state, "predictor", None)


ML = Annotated[FeedbackPredictor | None, Depends(predictor)]
Repo = Annotated[FeedbackRepository, Depends(repository)]
