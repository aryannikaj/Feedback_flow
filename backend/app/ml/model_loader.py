import json
from importlib.metadata import version

from feedbackflow_ml.predict import load_models
from sklearn.pipeline import Pipeline

from app.core.config import ROOT, settings
from app.core.enums import FeedbackCategory, FeedbackUrgency
from app.schemas.model_info import ModelInfo

from .predictor import FeedbackPredictor


def load_predictor():
    folder = (ROOT / settings.ml_model_directory).resolve()
    meta = json.loads((folder / "model_metadata.json").read_text(encoding="utf8"))
    for name in ("scikit-learn", "numpy", "scipy", "joblib"):
        if version(name) != meta["dependencies"][name]:
            raise ValueError(f"Incompatible {name} version")
    metrics = {}
    for task, labels in (("category", FeedbackCategory), ("urgency", FeedbackUrgency)):
        if sorted(meta["labels"][task]) != sorted(labels):
            raise ValueError("Unsupported labels")
        report = meta["metrics"][task]
        metrics[task] = dict(
            accuracy=report["accuracy"],
            macro={
                k: report["macro avg"][k] for k in ("precision", "recall", "f1-score")
            },
        )
    threshold = meta["urgency_threshold"]
    if type(threshold) not in (float, int) or not 0 < threshold < 1:
        raise ValueError("Invalid urgency cutoff")
    info = ModelInfo(
        model_version=meta["model_version"],
        category_algorithm=meta["models"]["category"]["algorithm"],
        urgency_algorithm=meta["models"]["urgency"]["algorithm"],
        training_timestamp=meta["training_timestamp"],
        training_size=meta["sizes"]["train"],
        dataset_provenance=meta["provenance"],
        urgency_threshold=threshold,
        urgent_recall=meta["metrics"]["urgency"]["Urgent"]["recall"],
        supported_categories=meta["labels"]["category"],
        supported_urgencies=meta["labels"]["urgency"],
        synthetic_test_metrics=metrics,
    )
    pipelines = load_models(meta, folder)
    for task, model in pipelines.items():
        if (
            not isinstance(model, Pipeline)
            or not callable(getattr(model, "predict_proba", None))
            or type(model[-1]).__name__ != meta["models"][task]["algorithm"]
        ):
            raise ValueError("Invalid pipeline")
    predictor = FeedbackPredictor(info, pipelines, settings.ml_low_confidence_threshold)
    predictor.predict("Startup readiness check")
    return predictor
