import json
from dataclasses import dataclass
from time import perf_counter

from feedbackflow_ml.predict import decide, normalize

from app.core.logging import logger
from app.schemas.model_info import ModelInfo
from app.schemas.prediction import Prediction

from .exceptions import InferenceError


@dataclass
class FeedbackPredictor:
    info: ModelInfo
    pipelines: dict
    review_threshold: float

    def predict(self, text: str, feedback_id: int | None = None) -> Prediction:
        start = perf_counter()
        success = False
        try:
            message = normalize(text)
            values = {}
            for task, model in self.pipelines.items():
                label, score = decide(task, model, message, self.info.urgency_threshold)
                values[task] = label
                values[task + "_confidence"] = score
            review = (
                min(values["category_confidence"], values["urgency_confidence"])
                < self.review_threshold
            )
            prediction = Prediction(
                **values,
                model_version=self.info.model_version,
                requires_manual_review=review,
            )
            success = True
            return prediction
        except Exception as exc:
            raise InferenceError from exc
        finally:
            logger.info(
                json.dumps(
                    dict(
                        event="inference",
                        model_version=self.info.model_version,
                        feedback_id=feedback_id,
                        success=success,
                        duration_ms=round((perf_counter() - start) * 1000, 3),
                    )
                )
            )
