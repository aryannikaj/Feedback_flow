import json
import platform
import time
from importlib.metadata import version
import numpy as np
import pandas as pd
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from .config import REPORT, FIG, MODELS, SPLITS, RAW, ROOT, LABELS, save, digest
from .training import scores
from .predict import load_models, predict_feedback, load

LIMITS = "Synthetic English only, repeated clauses, few independent scenarios, no calibration or production validation. Human review required."


def figure(name):
    plt.tight_layout()
    plt.savefig(FIG / (name + ".png"), dpi=160, bbox_inches="tight")
    plt.close()


def render(lines):
    return (
        "\n".join(
            line
            if " | " in line and not line.startswith("#") or line.startswith("---")
            else "\n" + line + "\n"
            for line in lines
        ).strip()
        + "\n"
    )


def evaluate():
    FIG.mkdir(exist_ok=True, parents=True)
    runs = {k: json.loads((REPORT / f"{k}.json").read_text()) for k in LABELS}
    splits = json.loads((REPORT / "splits.json").read_text())
    meta = dict(
        model_version="1.0.0",
        training_timestamp=max(r["timestamp"] for r in runs.values()),
        labels=LABELS,
        sizes={k: splits[k]["rows"] for k in ["train", "validation", "test"]},
        provenance="FeedbackFlow synthetic scenarios.txt, seed 407",
        raw_sha256=digest(RAW),
        dependencies={
            k: version(k)
            for k in [
                line.split("==")[0]
                for line in (ROOT / "requirements.txt")
                .read_text(encoding="utf-8-sig")
                .splitlines()
            ]
        },
        python=platform.python_version(),
        limitations=LIMITS,
        urgency_threshold=runs["urgency"]["selected"]["threshold"],
        checksums={k + "_classifier.joblib": r["checksum"] for k, r in runs.items()},
        models={
            k: {p: r["selected"][p] for p in ("algorithm", "tfidf", "params", "name")}
            for k, r in runs.items()
        },
    )
    models = load_models(meta)
    test = pd.read_csv(SPLITS / "test.csv")
    metrics = {}
    sns.set_theme(style="white")
    lines = [
        "# FeedbackFlow | Held-out evaluation",
        LIMITS,
        f"{len(test)} messages from {test.scenario_group.nunique()} unseen scenarios. Rows are actual labels, columns are predictions in the listed order.",
    ]
    for k, m in models.items():
        if k == "category":
            pred = m.predict(test.text)
        else:
            prob = m.predict_proba(test.text)[:, list(m.classes_).index("Urgent")]
            pred = np.where(prob >= meta["urgency_threshold"], "Urgent", "Normal")
        s = scores(k, test[k], pred)
        metrics[k] = s
        labels = LABELS[k]
        plt.figure(figsize=(7, 4))
        sns.heatmap(
            s["matrix"],
            annot=True,
            fmt="d",
            cmap="Blues",
            xticklabels=labels,
            yticklabels=labels,
            cbar=False,
        )
        plt.title("Held-out synthetic feedback • " + k)
        plt.xlabel("Predicted")
        plt.ylabel("Actual")
        figure(k + "_confusion_matrix")
        lines.extend(
            [
                f"## {k.title()} | {runs[k]['selected']['name']}",
                f"Accuracy {s['accuracy']:.2%}. Matrix {s['matrix']}",
                "Label | Precision | Recall | F1 | Support",
                "---|---:|---:|---:|---:",
            ]
        )
        for key in labels + ["macro avg"]:
            row = s[key]
            lines.append(
                f"{key} | {row['precision']:.3f} | {row['recall']:.3f} | {row['f1-score']:.3f} | {row['support']:.0f}"
            )
        if k == "urgency":
            lines.extend(
                [
                    "",
                    f"Cutoff {meta['urgency_threshold']}. False positives {s['fp']}, false negatives {s['fn']}, urgent F2 {s['f2']:.3f}.",
                ]
            )
        errors = test.assign(predicted=pred).loc[test[k] != pred]
        errors.to_csv(REPORT / f"{k}_errors.csv", index=False)
        lines.append("### Examples of errors")
        for _, e in errors.drop_duplicates("scenario_group").head(6).iterrows():
            lines.append(f"- {e[k]} → {e.predicted} • {e.text}")
    meta["metrics"] = metrics
    save(MODELS / "model_metadata.json", meta)
    load.cache_clear()
    predict_feedback(test.text.iloc[0])
    times = []
    for text in test.text:
        start = time.perf_counter_ns()
        predict_feedback(text)
        times.append((time.perf_counter_ns() - start) / 1e6)
    latency = dict(
        median_ms=float(np.median(times)),
        p95_ms=float(np.percentile(times, 95)),
        n=len(times),
    )
    save(REPORT / "metrics.json", dict(test=metrics, validation=runs, latency=latency))
    lines.extend(
        [
            "## Local CPU",
            f"Warm single-message prediction, both pipelines, median {latency['median_ms']:.3f} ms and p95 {latency['p95_ms']:.3f} ms across {len(times)} calls.",
            "## Interpretation",
            (ROOT / "analysis.md").read_text(encoding="utf-8-sig"),
        ]
    )
    (REPORT / "evaluation_report.md").write_text(render(lines), encoding="utf8")
    _, axes = plt.subplots(1, 2, figsize=(11, 4))
    for ax, (task, run) in zip(axes, runs.items()):
        best = pd.DataFrame(run["candidates"]).groupby("algorithm").objective.max()
        ax.bar(
            ["Majority", "Logistic", "Naive Bayes"],
            best,
            color=["#94A3B8", "#227396", "#118575"],
        )
        ax.set(
            title="Validation • "
            + ("category macro F1" if task == "category" else "urgent F2"),
            ylim=(0, 1),
        )
        ax.bar_label(ax.containers[0], fmt="%.3f")
    figure("model_comparison")


if __name__ == "__main__":
    evaluate()
