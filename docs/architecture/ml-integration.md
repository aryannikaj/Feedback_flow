# FeedbackFlow • FastAPI and local ML

A feedback submission and a classification are separate operations. The customer message survives even when the classifier cannot answer.

```mermaid
flowchart TD
    A[Feedback API] --> S[Classification Service]
    S -->|save first, update later| DB[SQLAlchemy]
    DB --> Q[(SQLite)]
    L[Model Loader] -->|validated at startup| P[Shared predictor]
    S -->|after commit| P
    T[POST /predict] --> P
    P --> C[Category Pipeline]
    P --> U[Urgency Pipeline]
    C --> R[Labels, selected scores and review flag]
    U --> R
    R --> S
```

## Setup and readiness

Use Python 3.12. From backend, install with `uv pip install -r requirements.txt` or requirements-dev.txt for tests. The editable ../ml package exposes the same normalization, label selection and artifact reader as the CLI. Runtime pins scikit-learn 1.7.2, NumPy 2.2.6, SciPy 1.18.1, Joblib 1.5.2 and threadpoolctl 3.8.0. Training and notebook tools belong in the separate [ML environment](../../ml/README.md).

Use category_classifier.joblib, urgency_classifier.joblib and model_metadata.json together from a trusted local training run. Generated files are ignored by Git. On a fresh checkout follow the linked reproduction steps through evaluation before integration tests. ML_MODEL_DIRECTORY defaults to ../ml/models relative to backend. The loader accepts an absolute directory too. Never replace the files with untrusted downloads. Joblib can execute code. SHA-256 checks detect changes relative to trusted metadata but cannot authenticate a replaced bundle.

Run `python -m alembic upgrade head` and `python -m uvicorn app.main:app --port 8000` inside the backend environment. Lifespan loads once per process on a worker thread. It checks runtime versions, labels, threshold, checksums and pipeline interfaces, then runs a smoke prediction. Restart after replacing artifacts. Missing or invalid artifacts disable inference. GET /health/ml reports 503 independently of /health and /health/ready. GET /models/info reports availability and, when loaded, version, algorithms, training details, labels, cutoff and synthetic test metrics.

## Request lifecycle

1. POST /feedback validates text and source. SQLAlchemy commits the original message with classification Pending and review status New.
2. A conditional SQLite update claims a record and commits before CPU work. A competing retry receives 409. Claims expire after two minutes. Only the matching timestamp owner may write the result, so stale workers cannot overwrite newer results.
3. Synchronous routes run in FastAPI's thread pool. Each pipeline transforms the normalized text with its saved TF-IDF vocabulary. Category uses the highest probability. Urgency uses the metadata cutoff, currently 0.15. The code looks up scores by class name.
4. A second short write saves both labels, both scores, model version, UTC classification time, attempt count and review recommendation. HTTP 201 means storage succeeded. Check classification_status for inference success.
5. If either selected score falls below ML_LOW_CONFIDENCE_THRESHOLD (default 0.60), requires_manual_review becomes true. This local review policy never changes labels or review status. A score of 0.153 can qualify as Urgent while still requiring review. Neither a high score nor a false review flag guarantees correctness.

Unavailable models leave submissions Pending with zero attempts. A failed inference increments attempts, stores a generic internal error and marks an unclassified row Failed. A failed retry of a classified row preserves its prior successful result and returns 500. A failed prediction write rolls back without losing the initial message. A later success clears the internal error. Logs contain outcome, version, duration and optional ID, without customer text.

## Try the API

Use [Swagger](http://127.0.0.1:8000/docs) or PowerShell. The first three requests and standalone prediction do not modify feedback. The remaining commands create or update records. Use an isolated database for experiments.

```powershell
$base = 'http://127.0.0.1:8000/api/v1'
Invoke-RestMethod "$base/health/ml"
Invoke-RestMethod "$base/models/info"
Invoke-RestMethod "$base/analytics/summary"
$msg = @{text='Money was deducted but the payment failed.'}
Invoke-RestMethod "$base/predict" -Method Post -ContentType application/json -Body ($msg | ConvertTo-Json)
$msg.source = 'Web'
$row = Invoke-RestMethod "$base/feedback" -Method Post -ContentType application/json -Body ($msg | ConvertTo-Json)
Invoke-RestMethod "$base/feedback/$($row.id)/reclassify" -Method Post
Invoke-RestMethod "$base/feedback/classify-pending" -Method Post -ContentType application/json -Body '{"limit":20,"include_failed":true}'
```

Retries preserve message, source, creation time and human status. Batch calls take the lowest eligible IDs first, defaulting to 20 and including failures, maximum 50. Each record commits independently. Processed equals classified plus failed. Records lost to concurrent claims are skipped. No background queue runs. Prediction-only and retry calls return 503 when models are offline.

GET /analytics/summary includes review recommendations, confidence averages and classified counts by version. Unknown includes earlier demo classifications. Averages include all successfully classified records, including illustrative demo scores. They measure confidence, never accuracy. Category percentages use classified rows only. Urgent counts use stored urgency.

## Verification and limits

Run `python -m pytest -q` and `python -m scripts.verify_ml` from backend with dev requirements. The latter starts a loopback server on an ephemeral port, migrates a temporary SQLite database and compares HTTP output with stored values.

The [test report](../../ml/reports/evaluation_report.md) covers 432 synthetic messages in 16 groups. Urgent precision was 60% and recall was 100% across only five urgent scenarios. Negation, resolved incidents and routine requests can trigger false alerts. Check predictions with human reviewers before relying on them.
