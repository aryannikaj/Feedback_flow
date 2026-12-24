"""Measure the local ASGI application with real inference and temporary storage."""

import logging
import math
import os
import platform
import statistics
import tempfile
from pathlib import Path
from time import perf_counter

from alembic.config import Config
from fastapi.testclient import TestClient

from alembic import command

cases = [
    "The terminal debited my wallet twice and the merchant received nothing.",
    "The little grey arrow overlaps the date by one pixel.",
    "Nobody on my team can sign in to approve payroll.",
    "Please add per-project keyboard shortcuts.",
    "Lovely work on the new search, it saves me clicks!",
    "No money was lost and checkout never failed.",
    "Love the colors but every checkout attempt erases my basket.",
    "Paymnt dedcted twce pls hlp.",
    "Borked?",
    "I checked every tab and refreshed the page. " * 90 + "My files are disappearing.",
    "I HATE THE CROOKED BORDER ON THAT TINY BADGE!",
    "Would you kindly help? Strangers are viewing my private statements.",
]


def measure(name, run):
    times = []
    for i in range(53):
        start = perf_counter()
        run()
        if i >= 3:
            times.append((perf_counter() - start) * 1000)
    p95 = sorted(times)[math.ceil(len(times) * 0.95) - 1]
    return f"{name} | {statistics.median(times):.3f} | {p95:.3f}"


def main():
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "bench.db"
        os.environ["DATABASE_URL"] = "sqlite:///" + path.as_posix()
        from app.db.session import SessionLocal, engine
        from app.main import app
        from scripts.seed_feedback import seed

        assert Path(engine.url.database) == path
        command.upgrade(Config("alembic.ini"), "head")
        with SessionLocal.begin() as session:
            seed(session)
        logging.disable(logging.INFO)
        start = perf_counter()
        with TestClient(app) as client:
            startup = (perf_counter() - start) * 1000
            predictor = app.state.predictor
            report = [
                "# Local performance and prediction checks",
                "",
                f"{platform.system()} {platform.release()}, {platform.machine()}, "
                f"{os.cpu_count()} logical CPUs, Python {platform.python_version()}, "
                f"models {predictor.info.model_version}.",
                f"One TestClient startup including model load took {startup:.1f} ms "
                "after imports and migrations. Serial in-process ASGI calls include "
                "validation and SQLite but exclude network and browser time. "
                "Each row excludes three warmups and measures 50 calls. "
                "Nearest-rank p95. Reads precede writes on 60 temporary fixtures. "
                "Writes append 53 rows. Timings include TF-IDF and predict_proba "
                "on the first example, excluding normalization. Serial only.",
                "",
                "Operation | Median ms | p95 ms",
                "---|---:|---:",
            ]

            def request(endpoint, body=None):
                method = "POST" if body else "GET"
                client.request(
                    method, "/api/v1/" + endpoint, json=body
                ).raise_for_status()

            for endpoint in (
                "health",
                "feedback?page_size=10",
                "analytics/summary",
                "analytics/distribution",
                "analytics/trends",
            ):
                report.append(measure(endpoint, lambda e=endpoint: request(e)))
            body = {"text": cases[0]}
            report.append(measure("predict", lambda: request("predict", body)))
            report.append(
                measure(
                    "feedback POST",
                    lambda: request("feedback", dict(body, source="Web")),
                )
            )
            for name, model in predictor.pipelines.items():
                report.append(
                    measure(name, lambda m=model: m.predict_proba([cases[0].lower()]))
                )
            report.extend(
                [
                    "",
                    "## Manually composed probes",
                    "",
                    "Observations on new wording, without scored ground truth. "
                    "Scores are selected-label probabilities. "
                    "Long input repeats the opening sentence 90 times.",
                    "",
                    "Message | Category | Priority | Review",
                    "---|---|---|---",
                ]
            )
            corpus = Path("../ml/datasets/raw/feedback_raw.csv").read_text(
                encoding="utf8"
            )
            for message in cases:
                assert message.casefold() not in corpus.casefold()
                p = predictor.predict(message)
                short = (
                    message
                    if len(message) < 100
                    else message[:43] + "... " + message[-26:]
                )
                report.append(
                    f"{short} | {p.category.value} {p.category_confidence:.3f} | "
                    f"{p.urgency.value} {p.urgency_confidence:.3f} | "
                    f"{p.requires_manual_review}"
                )
            Path("../docs/performance-report.md").write_text(
                "\n".join(report) + "\n", encoding="utf8"
            )
        engine.dispose()


if __name__ == "__main__":
    main()
