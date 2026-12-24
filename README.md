# FeedbackFlow

Intelligent Customer Feedback Triage Platform

Support teams receive bug reports, ideas and praise in the same inbox. A payment failure can get buried under routine comments. FeedbackFlow helps teams identify urgent reports and review them first.

![Overview with temporary demonstration fixtures and one live submission](docs/overview.png)

[Verification](docs/verification.md) · [Demo](docs/demo-guide.md) · [Interview preparation](docs/interview-guide.md) · [Portfolio](docs/portfolio-summary.md) · [Local measurements and 12 probes](docs/performance-report.md)

## Workspace

[Open FeedbackFlow](http://localhost:5173/) to submit, classify and review messages stored in SQLite. The [request sequence](docs/architecture/frontend-backend-integration.md) follows one submission from React through FastAPI and the two saved ML pipelines. FastAPI commits the message first, then returns its saved classification state. Successful writes refresh inbox and analytics queries. A pending or failed message can be retried.

Page | API under /api/v1
---|---
Overview and Analytics | GET analytics/summary, analytics/trends and analytics/distribution. Overview also loads recent and unresolved feedback.
Feedback Inbox and Urgent Queue | GET feedback with filters and pagination, PATCH feedback/{id}/status and POST feedback/classify-pending from the inbox
Submit Feedback | POST feedback with 5–5,000 trimmed characters and a source
Feedback details | GET feedback/{id}, PATCH feedback/{id}/status, POST feedback/{id}/reclassify
[AI Playground](http://localhost:5173/playground) | Select an example or type a message, then Analyze Feedback calls POST predict without storage
[Model Insights](http://localhost:5173/models) | GET models/info for algorithms, cutoff and synthetic evaluation metrics
Settings | Browser-only theme, default sort and table size
System Status | GET health, health/database and health/ml every 30 seconds or on request

## Automatic API classification

FastAPI loads the trusted Phase 4 models at startup. POST /api/v1/feedback saves each message before inference. POST /api/v1/predict previews labels without storage. [Integration guide and examples](docs/architecture/ml-integration.md) cover setup, retries, bounded batches, review policy, failure handling and synthetic evaluation limits. Check [ML health](http://127.0.0.1:8000/api/v1/health/ml) and [model information](http://127.0.0.1:8000/api/v1/models/info). On a fresh checkout generate the ignored artifacts using the ML instructions before integration tests. Without artifacts the API accepts Pending submissions.

## Standalone feedback triage

The [local ML workflow](ml/README.md) trains two CPU classifiers on 2,835 synthetic messages from 105 scenarios. The [held-out report](ml/reports/evaluation_report.md) covers category errors and the cost of prioritizing urgent recall. The CLI loads saved pipelines independently.

## Backend API and SQLite

FastAPI now stores feedback, supports review workflows and computes analytics in SQLite. The [feedback table](docs/architecture/database-schema.md) has an integer ID, original trimmed message, source, nullable category and urgency with confidence scores, separate classification and review statuses, and UTC creation and update times. The API validates requests and uses indexed SQL queries for filtering and pagination.

Legacy browser demo records stay untouched. Only UI preferences carry over. Existing SQLite seed labels remain marked as legacy until explicitly reclassified. The confidence chart uses versioned predictions only.

## Architecture and repository

React and TypeScript run in the browser. Vite builds the UI and Tailwind CSS styles it. FastAPI runs under Uvicorn, validates responses with Pydantic and reads configuration through Pydantic Settings. SQLAlchemy manages synchronous SQLite sessions. Alembic handles future schema changes. See the [architecture diagram and design decisions](docs/architecture/system-overview.md).

```text
frontend/
  public/       static assets
  src/          App, components, pages, services, styles and types
backend/
  app/          routes, core, db, models, schemas, repositories, services, utils
  scripts/      optional development fixtures and seed command
  alembic/      migration environment and versions
  data/         ignored local SQLite files
  tests/        isolated API tests
docs/           architecture and API documentation
ml/             synthetic data generator, notebooks, training, evaluation and prediction
```

React Router handles navigation, TanStack Query caches server state, Recharts draws trends and Lucide supplies icons. See [Compose](compose.yaml) and [CI](.github/workflows/ci.yml).

```mermaid
flowchart LR
  Browser[React SPA] -->|Docker only| Nginx
  Nginx -->|/api/v1| API[FastAPI]
  Browser -->|Local Vite development| API
  API --> Services --> Repository --> SQLite
  Services --> Predictor --> Pipelines[Two loaded pipelines]
```

```mermaid
flowchart LR
  Scenarios[105 authored scenarios] --> Generate --> Validate --> Split[Group split]
  Split --> Train[1971 train] --> TFIDF --> Candidates
  Split --> Validation[432 validation] --> Select
  Candidates --> Select --> Evaluate
  Split --> Test[432 test] --> Evaluate
  Evaluate --> Metadata[Metrics and hashes]
```

## Model results

Version 1.0.0 uses manually curated synthetic English scenarios. Split by scenario before fitting text features. For category, balanced logistic regression achieved 86.11% accuracy, 87.52% macro precision, 81.62% macro recall and 83.87% macro F1. For urgency, multinomial Naive Bayes achieved 79.17% accuracy, 80% macro precision, 84.85% macro recall and 78.57% macro F1. At 0.15 the urgent class had 60% precision, 100% recall and 75% F1 with 90 false positives and zero misses across five urgent scenarios. See [both confusion matrices](ml/reports/evaluation_report.md). A selected-label probability below 0.60 on either task suggests review. Even high scores can be wrong.

## Generate missing artifacts once

Skip generation if all three trusted files already exist. From the repository root on Windows run the following in a separate terminal. For Linux use Python 3.12 with `bash .github/train.sh` on a fresh checkout. This rebuilds artifacts and reports. Keep the two classifier joblib files and model_metadata.json together. Never load unfamiliar joblib files. Hashes only detect changes relative to trusted metadata.

```powershell
Set-Location ml
uv venv --python 3.12
uv pip install -r requirements-windows.lock
foreach ($step in 'generate_dataset','validate_dataset','split_dataset','train_category','train_urgency','evaluate') {
    .\.venv\Scripts\python.exe -m "src.$step"
    if ($LASTEXITCODE) { throw "Failed $step" }
}
```

## Docker quick start

With Docker Desktop using Linux containers, run from the repository root after model generation.

```powershell
docker compose config --quiet
docker compose build
docker compose up -d --wait
docker compose ps
```

Open [the landing page](http://127.0.0.1:8080/) or [the dashboard](http://127.0.0.1:8080/dashboard), [Swagger](http://127.0.0.1:8080/docs) and [ML status](http://127.0.0.1:8080/api/v1/health/ml). Nginx serves the SPA and proxies the API. Only loopback port 8080 is published. Backend startup migrates the feedback_data volume and reads ml/models mounted read-only. Readiness checks SQLite connectivity. Missing artifacts leave submissions Pending and ML health returns 503. Restart backend after restoring models. Use `docker compose stop` to retain data. Local and container databases are independent.

## Local setup in Windows PowerShell

Install Git, Node.js 22.13+ (22.x) with npm, and uv. The following commands use Python 3.12 through uv. Start both terminals in the feedbackflow directory.

### Backend • terminal one

```powershell
Set-Location backend
uv venv --python 3.12
uv pip install -r requirements-dev.txt -c runtime.lock
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### Frontend • terminal two

```powershell
Set-Location frontend
if (Test-Path "$HOME\.local\nodejs\node.exe") {
    $env:Path = "$HOME\.local\nodejs;$env:Path"
}
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open [Overview](http://localhost:5173/dashboard) or [System status](http://localhost:5173/system-status). Stop each process with Ctrl+C in its terminal. For subsequent starts, run the final command in each directory. Repeat the PATH adjustment in fresh frontend terminals if a Windows node.cmd shim shadows node.exe.

### Environment and SQLite

ML_MODEL_DIRECTORY overrides the artifact location and ML_LOW_CONFIDENCE_THRESHOLD defaults to 0.60. Defaults work without .env files. Backend APP_NAME and APP_VERSION identify the service. APP_ENV labels the environment and DEBUG controls logging. Keep API_V1_PREFIX at `/api/v1` for this client. CORS_ORIGINS is a JSON array of allowed browser origins. The defaults allow localhost and 127.0.0.1 on port 5173. VITE_API_BASE_URL is the public API origin, normally `http://localhost:8000`. Never put secrets in VITE_ variables. Restart the relevant server after configuration changes.

DATABASE_URL defaults to `sqlite:///data/feedbackflow.db`. Relative paths resolve from backend. The first database check creates the directory and file if missing. An empty file is expected before migrations. SQLite foreign keys are enabled per connection. Git ignores local databases and environment files.

## Optional development records

From backend, after migrating to head, run `.\.venv\Scripts\python.exe -m scripts.seed_feedback` explicitly. This adds up to 60 fixtures in development, skips existing text and source pairs and preserves existing records. It never runs on startup. Labels and confidence values are illustrative. Never use the fixtures for ML evaluation.

## API reference

Use [Swagger](http://localhost:8000/docs) or the [API guide](docs/api/feedback-api.md) for examples, errors, filters and the Phase 6 field mapping.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/v1/feedback | Save, attempt classification and return 201 |
| GET | /api/v1/feedback | Search, filter, sort and paginate |
| GET | /api/v1/feedback/{id} | Inspect one record |
| PATCH | /api/v1/feedback/{id}/status | Change review status |
| GET | /api/v1/analytics/summary | Counts and resolution percentage |
| GET | /api/v1/analytics/trends | Daily, weekly or monthly totals |
| GET | /api/v1/analytics/distribution | Counts and shares by group |

Example POST body

```json
{"text":"Checkout freezes after confirmation.","source":"Web"}
```

Example response excerpt when ML is unavailable

```json
{"id":1,"status":"New","classification_status":"Pending","category":null,"urgency":null}
```

Try [pending submissions](http://localhost:8000/api/v1/feedback?classification_status=Pending&page=1&page_size=5) or [weekly trends](http://localhost:8000/api/v1/analytics/trends?granularity=week). Date bounds include both UTC dates.

Health routes use GET on [port 8000](http://localhost:8000). Health timestamps use UTC.

| Path | HTTP 200 | HTTP 503 |
| --- | --- | --- |
| / | Name, version, status and documentation URL | — |
| /api/v1/health | API is alive independently of SQLite | — |
| /api/v1/health/database | SELECT 1 succeeded | Database disconnected |
| /api/v1/health/ready | API and database ready | Dependency unavailable |

Explore [Swagger UI](http://localhost:8000/docs), [ReDoc](http://localhost:8000/redoc) or the [OpenAPI schema](http://localhost:8000/openapi.json).

## Verification

Run from the repository root. Pytest uses HTTPX through TestClient and temporary SQLite paths.

```powershell
Set-Location backend
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m alembic current
Set-Location ../frontend
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
# Browser suites require Vite running on localhost:5173
.\node_modules\.bin\playwright-core.cmd install chromium
npm.cmd test
Set-Location ../backend
.\.venv\Scripts\python.exe -m scripts.verify_ui_offline
.\.venv\Scripts\python.exe -m scripts.verify_ui_offline --live
.\.venv\Scripts\python.exe -m scripts.check_migrations
.\.venv\Scripts\python.exe -m scripts.benchmark
Set-Location ../ml
.\.venv\Scripts\python.exe -m pytest -q
```

The mocked HTTP suite uses an isolated browser. The offline check starts temporary SQLite and FastAPI with an empty model directory. The live check needs Vite and generated models. It seeds only a temporary database, runs real FastAPI workflows and updates the overview screenshot. The benchmark also needs the generated CSV. The migration check reads the default local database through a snapshot.

## Future migrations

After adding models, import them in backend/alembic/env.py so Base.metadata contains the tables. From backend, activate the environment, generate and inspect the revision, then apply it. Skip generation while there are no schema changes.

```powershell
.\.venv\Scripts\Activate.ps1
alembic revision --autogenerate -m "migration description"
alembic upgrade head
```

## Troubleshooting

- **Classification unavailable** — check /api/v1/health/ml and the three trusted artifacts under ml/models. Restart FastAPI after restoring them, then use Classify pending in the inbox.
- **Missing browser examples** — the inbox reads SQLite only. Use the optional development seed command for fixtures.

- **API unavailable** — open the API health URL directly. Check port 8000 and the frontend base URL. If localhost resolves only to IPv6, use http://127.0.0.1:8000 in frontend/.env.
- **CORS errors** — use the exact allowed frontend origin including port. Restart FastAPI after changing the allowlist.
- **Database disconnected** — verify the configured path is a file and its parent is writable. Preserve existing data.
- **Port busy** — close the old project server in its terminal or update both ports and origins consistently.
- **PowerShell blocks activation** — invoke the executable under .venv/Scripts directly. Use npm.cmd for npm scripts.

## Limitations and roadmap

This development API has no authentication. SQLite targets local use. Trends are limited to 3,660 days. The prototype uses synthetic training data and requires human oversight. Keep this unauthenticated prototype on a trusted machine. SQLite serializes writers. Sustained concurrent updates or multiple application replicas would favor PostgreSQL.

Future work includes authentication and role-based access, PostgreSQL, real labeled data, reviewer corrections and retraining, multilingual and multi-label predictions, transformers, model monitoring, background inference, Jira or support integrations and secured cloud deployment.
