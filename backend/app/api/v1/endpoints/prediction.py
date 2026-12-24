from fastapi import APIRouter, HTTPException, Response

from app.api.v1.dependencies import ML
from app.ml.exceptions import InferenceError
from app.schemas.model_info import ModelInfo
from app.schemas.prediction import Prediction, PredictionInput
from app.services.classification_service import available

router = APIRouter(tags=["Machine learning"])


@router.post(
    "/predict",
    responses={
        503: {"description": "Models unavailable"},
        500: {"description": "Inference failed"},
    },
)
def predict(body: PredictionInput, ml: ML) -> Prediction:
    """Run both classifiers without storing feedback."""
    try:
        return available(ml).predict(body.text)
    except InferenceError as exc:
        raise HTTPException(500, "Classification failed") from exc


@router.get("/health/ml", responses={503: {"description": "Models unavailable"}})
def health(ml: ML, response: Response):
    if ml is None:
        response.status_code = 503
        return dict(
            status="unhealthy",
            category_model="unavailable",
            urgency_model="unavailable",
        )
    return dict(
        status="healthy",
        category_model="loaded",
        urgency_model="loaded",
        model_version=ml.info.model_version,
    )


@router.get("/models/info")
def info(ml: ML) -> ModelInfo | dict[str, bool]:
    """Held-out synthetic results do not estimate production performance."""
    return ml.info if ml else {"available": False}
