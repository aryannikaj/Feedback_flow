import pytest
import numpy as np
from sklearn.pipeline import Pipeline
from src.config import LABELS
from src.predict import load, load_models, predict_feedback, decide


@pytest.mark.parametrize("value", [None, 1, "", "  ", "a" * 5001])
def test_reject(value):
    with pytest.raises(ValueError):
        predict_feedback(value)


def test_load_and_predict(tmp_path):
    meta, models = load()
    assert load()[1] is models
    with pytest.raises(FileNotFoundError):
        load_models(meta, tmp_path)
    (tmp_path / "category_classifier.joblib").write_bytes(b"corrupt")
    with pytest.raises(ValueError, match="checksum"):
        load_models(meta, tmp_path)
    result = predict_feedback("I cannot find my recent edits.")
    assert set(result) == {
        "category",
        "urgency",
        "model_version",
        "category_confidence",
        "urgency_confidence",
    }
    assert result["model_version"] == meta["model_version"]
    for k, labels in LABELS.items():
        assert isinstance(models[k], Pipeline)
        assert result[k] in labels
        assert 0 <= result[k + "_confidence"] <= 1


def test_threshold(monkeypatch):
    class Fake:
        classes_ = np.array(["Urgent", "Normal"])

        def predict_proba(self, x):
            return np.array([[0.2, 0.8]])

    assert decide("urgency", Fake(), "hello", 0.2) == ("Urgent", 0.2)
    assert decide("urgency", Fake(), "hello", 0.21) == ("Normal", 0.8)
    monkeypatch.setattr(
        "src.predict.load",
        lambda: (
            {"urgency_threshold": 0.18, "model_version": "test"},
            {"urgency": Fake()},
        ),
    )
    assert predict_feedback("hello")["urgency_confidence"] == 0.2
