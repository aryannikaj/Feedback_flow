import json
import shutil

import pytest

from app.core.config import settings
from app.ml.model_loader import load_predictor


@pytest.mark.parametrize(
    "case",
    [
        "missing",
        "checksum",
        "metadata",
        "category",
        "urgency",
        "threshold",
        "dependency",
    ],
)
def test_invalid(tmp_path, monkeypatch, case):
    folder = tmp_path / "models"
    shutil.copytree(settings.ml_model_directory, folder)
    monkeypatch.setattr(settings, "ml_model_directory", folder)
    path = folder / "model_metadata.json"
    m = json.loads(path.read_text())
    if case == "missing":
        (folder / "urgency_classifier.joblib").unlink()
    if case == "checksum":
        (folder / "category_classifier.joblib").write_bytes(b"invalid")
    if case in ("category", "urgency"):
        m["labels"][case] = ["unknown"]
    if case == "threshold":
        m["urgency_threshold"] = 1.5
    if case == "dependency":
        m["dependencies"]["numpy"] = "0"
    path.write_text("{" if case == "metadata" else json.dumps(m))
    with pytest.raises((FileNotFoundError, ValueError)):
        load_predictor()


def test_loaded():
    p = load_predictor()
    assert p.info.available and len(p.pipelines) == 2
