import joblib
import pandas as pd
import numpy as np
from datetime import datetime, timezone
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import classification_report, confusion_matrix
from threadpoolctl import threadpool_limits
from .config import LABELS, SEED, SPLITS, MODELS, REPORT, save, digest


def scores(task, y, pred):
    labels = LABELS[task]
    result = classification_report(
        y, pred, labels=labels, output_dict=True, zero_division=0
    )
    result["matrix"] = confusion_matrix(y, pred, labels=labels).tolist()
    if task == "urgency":
        (_, fp), (fn, tp) = result["matrix"]
        result.update(fp=fp, fn=fn, f2=5 * tp / max(1, 5 * tp + 4 * fn + fp))
    return result


def configs():
    yield "Majority", {}, DummyClassifier(strategy="most_frequent")
    for name, params in [
        ("words", {}),
        (
            "pairs",
            dict(ngram_range=(1, 2), min_df=2, sublinear_tf=True, max_features=15000),
        ),
        (
            "characters",
            dict(
                analyzer="char_wb",
                ngram_range=(3, 5),
                min_df=2,
                max_features=20000,
                sublinear_tf=True,
            ),
        ),
    ]:
        for c, w in [(1, None), (4, "balanced")]:
            yield (
                f"LR {name} C={c} {w}",
                params,
                LogisticRegression(
                    C=c, class_weight=w, max_iter=500, random_state=SEED
                ),
            )
        for alpha in [0.1, 1]:
            yield f"NB {name} alpha={alpha}", params, MultinomialNB(alpha=alpha)


def candidate(task, model, val):
    y = val[task]
    if task == "category":
        metrics = scores(task, y, model.predict(val.text))
        return dict(metrics, threshold=None, objective=metrics["macro avg"]["f1-score"])
    prob = model.predict_proba(val.text)[:, list(model.classes_).index("Urgent")]
    sweep = []
    for t in [
        0.15,
        0.2,
        0.25,
        0.3,
        0.35,
        0.4,
        0.45,
        0.5,
        0.55,
        0.6,
        0.65,
        0.7,
        0.75,
        0.8,
        0.85,
    ]:
        result = scores(task, y, np.where(prob >= t, "Urgent", "Normal"))
        sweep.append(
            dict(
                threshold=t,
                precision=result["Urgent"]["precision"],
                recall=result["Urgent"]["recall"],
                f2=result["f2"],
                fp=result["fp"],
                fn=result["fn"],
            )
        )
    # Prefer at least 60% precision. Break F2 ties by proximity to 0.5.
    best = max(
        sweep,
        key=lambda r: (r["precision"] >= 0.6, r["f2"], -abs(r["threshold"] - 0.5)),
    )
    t = best["threshold"]
    return dict(
        scores(task, y, np.where(prob >= t, "Urgent", "Normal")),
        threshold=t,
        objective=best["f2"],
        sweep=sweep,
    )


def train(task):
    train, val = [pd.read_csv(SPLITS / f"{n}.csv") for n in ("train", "validation")]
    candidates = []
    winner = None
    with threadpool_limits(limits=1):
        for name, params, est in configs():
            model = Pipeline(
                [("tfidf", TfidfVectorizer(**params)), ("classifier", est)]
            )
            model.fit(train.text, train[task])
            row = candidate(task, model, val)
            row.update(
                name=name,
                algorithm=type(est).__name__,
                tfidf=params,
                params=est.get_params(),
            )
            candidates.append(row)
            print(name, round(row["objective"], 4), row["threshold"])
            rank = (
                task == "category" or row["Urgent"]["precision"] >= 0.6,
                row["objective"],
                isinstance(est, MultinomialNB),
            )
            if winner is None or rank > winner:
                winner, selected, chosen = rank, row, model
    path = MODELS / f"{task}_classifier.joblib"
    MODELS.mkdir(exist_ok=True)
    joblib.dump(chosen, path, compress=3)
    save(
        REPORT / f"{task}.json",
        dict(
            timestamp=datetime.now(timezone.utc).isoformat(),
            selected=selected,
            candidates=candidates,
            checksum=digest(path),
        ),
    )
    print("Selected", selected["name"])
