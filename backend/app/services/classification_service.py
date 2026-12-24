from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import or_, select, update
from sqlalchemy.exc import SQLAlchemyError

from app.core.enums import ClassificationStatus as State
from app.core.logging import logger
from app.ml.exceptions import InferenceError
from app.models.feedback import Feedback as F
from app.schemas.prediction import Summary
from app.services.feedback_service import FeedbackService
from app.utils.datetime import utc_now


def available(predictor):
    if predictor is None:
        raise HTTPException(503, "Classification unavailable")
    return predictor


def unlocked(now):
    return or_(
        F.classification_claim.is_(None),
        F.classification_claim < now - timedelta(minutes=2),
    )


class ClassificationService:
    def __init__(self, repo, predictor):
        self.feedback = FeedbackService(repo)
        self.db = repo.db
        self.predictor = predictor

    def submit(self, body):
        row = self.feedback.submit(body)
        key = row.id
        self.db.commit()
        if self.predictor is None:
            logger.warning("ML unavailable feedback_id=%s", key)
            return row
        try:
            self.run(key, [State.PENDING])
        except SQLAlchemyError:
            self.db.rollback()
            logger.error("Prediction write failed feedback_id=%s", key)
        return self.feedback.get(key)

    def retry(self, key):
        self.feedback.get(key)
        available(self.predictor)
        outcome = self.run(key)
        if outcome == "skipped":
            raise HTTPException(409, "Classification already running")
        if outcome == "failed":
            raise HTTPException(500, "Classification failed")
        return self.feedback.get(key)

    def batch(self, body):
        available(self.predictor)
        states = [State.PENDING]
        if body.include_failed:
            states.append(State.FAILED)
        ids = self.db.scalars(
            select(F.id)
            .where(F.classification_status.in_(states), unlocked(utc_now()))
            .order_by(F.id)
            .limit(body.limit)
        ).all()
        self.db.commit()
        result = Summary()
        for key in ids:
            try:
                outcome = self.run(key, states)
            except SQLAlchemyError:
                self.db.rollback()
                logger.error("Batch database failure feedback_id=%s", key)
                outcome = "failed"
            setattr(result, outcome, getattr(result, outcome) + 1)
        result.processed = result.failed + result.classified
        return result

    def run(self, key, eligible=None):
        # Atomic lease across workers. A crashed worker cannot block retries forever.
        stamp = utc_now()
        stmt = update(F).where(F.id == key, unlocked(stamp))
        if eligible:
            stmt = stmt.where(F.classification_status.in_(eligible))
        row = self.db.execute(
            stmt.values(classification_claim=stamp, updated_at=F.updated_at)
            .returning(F.text, F.classification_status)
            .execution_options(synchronize_session=False)
        ).first()
        self.db.commit()
        if row is None:
            return "skipped"
        owned = (
            update(F)
            .where(F.id == key, F.classification_claim == stamp)
            .execution_options(synchronize_session=False)
        )
        values = dict(
            classification_attempts=F.classification_attempts + 1,
            classification_claim=None,
        )
        try:
            prediction = self.predictor.predict(row.text, key)
            values.update(
                **prediction.model_dump(),
                classified_at=utc_now(),
                classification_status=State.CLASSIFIED,
                last_classification_error=None,
            )
            outcome = "classified"
        except InferenceError:
            values.update(last_classification_error="Inference failed")
            if row.classification_status != State.CLASSIFIED:
                values.update(classification_status=State.FAILED)
            outcome = "failed"
        try:
            changed = self.db.execute(owned.values(**values)).rowcount
            self.db.commit()
            self.db.expire_all()
            return outcome if changed else "skipped"
        except SQLAlchemyError:
            self.db.rollback()
            self.db.execute(
                owned.values(classification_claim=None, updated_at=F.updated_at)
            )
            self.db.commit()
            raise
