import argparse
import json
from functools import lru_cache
import joblib
import numpy as np
from .config import MODELS, LABELS, digest
from .preprocess import normalize


def load_models(metadata, folder=MODELS):
    models = {}
    for task, labels in LABELS.items():
        path = folder / f"{task}_classifier.joblib"
        if digest(path) != metadata["checksums"][path.name]:
            raise ValueError(f"Unexpected checksum for {path.name}")
        model = joblib.load(path)
        if set(model.classes_) != set(labels):
            raise ValueError("Unexpected classes")
        models[task] = model
    return models


@lru_cache(maxsize=1)
def load():
    meta = json.loads((MODELS / "model_metadata.json").read_text())
    return meta, load_models(meta)


def decide(task, model, text, threshold):
    scores = dict(
        zip(model.classes_.tolist(), model.predict_proba([text])[0], strict=True)
    )
    if task == "urgency":
        label = "Urgent" if scores["Urgent"] >= threshold else "Normal"
    else:
        label = max(scores, key=scores.get)
    score = float(scores[label])
    if not np.isfinite(score) or not 0 <= score <= 1:
        raise ValueError("Invalid score")
    return label, score


def predict_feedback(text: str) -> dict:
    message = normalize(text)
    try:
        meta, models = load()
    except FileNotFoundError as exc:
        raise FileNotFoundError(
            "Missing ML artifacts. Run training and evaluation first."
        ) from exc
    result = {"model_version": meta["model_version"]}
    for task, model in models.items():
        result[task], result[task + "_confidence"] = decide(
            task, model, message, meta["urgency_threshold"]
        )
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--text", required=True)
    try:
        print(json.dumps(predict_feedback(parser.parse_args().text), indent=2))
    except (OSError, ValueError) as e:
        parser.error(str(e))
