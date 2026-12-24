# FeedbackFlow — Intelligent Customer Feedback Triage Platform

**Domain** · Customer support analytics and applied NLP

**Stack** · React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, Recharts, FastAPI, Pydantic, SQLAlchemy, SQLite, Alembic, scikit-learn, pandas, NumPy, joblib, pytest, Playwright, Docker Compose, Nginx and GitHub Actions.

A local portfolio application that saves customer messages, predicts a dominant category and urgency, and helps reviewers manage a queue and track outcomes.

## Resume

- Built a ten-screen React and FastAPI application with searchable feedback, SQL analytics, persistent review status and retryable classification.
- Evaluated two TF-IDF pipelines on 432 held-out synthetic examples, achieving 83.87% category macro F1 and 100% urgent recall at 60% precision.
- Automated API, ML and browser checks using isolated SQLite databases and verified that classified feedback survived a Docker Compose restart.

## GitHub description

Customer feedback triage with FastAPI, React and scikit-learn. Includes a review queue, model evaluation, interactive analytics and a local Docker Compose setup.

## LinkedIn description

I built FeedbackFlow to explore how product teams might identify serious incidents in a mixed feedback inbox. I separated category from urgency and tested a recovery path that preserves messages when classifiers are offline. The most instructive result was the cost of high recall. On synthetic test data, the urgency classifier found 135 urgent examples and also raised 90 false alerts. I would validate the decision policy on human-labeled reports before recommending operational use.

## Talking points

Scenario-group splitting, sparse text features, asymmetric decision thresholds, SQL aggregates, transaction boundaries, model integrity checks, browser automation and persistent container storage. The [local benchmark](performance-report.md) measured a 3.847 ms median for prediction and 24.455 ms for submission in an in-process test. These timings exclude network and browser overhead.
