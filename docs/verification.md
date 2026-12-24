# Phase 7 verification record

## Local evidence

- Python 3.12.13 on Windows. Backend pytest passed 82 cases with one Starlette TestClient warning about an AnyIO alias. ML pytest passed 20 cases using local generated data and version 1.0.0. Ruff passed. Both Python environments passed uv pip check.
- 13 browser tests with mocked HTTP passed, including literal markup rendering, 404 navigation, keyboard theme selection, failed and pending outcomes, loading and retry. ESLint and the production build including TypeScript passed.
- [Live Chromium script](../frontend/tests/live.mjs) forwarded requests to actual Uvicorn on a temporary port. It verified creation, details, listing, pagination, sorting, search with category and urgency, urgent review with reload, reclassification, Playground without storage, model metadata and analytics controls. The last request was deliberately aborted to test connectivity messaging.
- Ten routes loaded at widths 1440, 1280, 768 and 390 with no detected horizontal document overflow. No page exceptions or error console messages were recorded before the deliberate failure. This checks route rendering and core workflows. It does not exhaustively verify every control, browser, visual overlap or accessibility requirement.
- [Outage test](../backend/scripts/verify_ui_offline.py) used missing model files in a temporary directory, then restored a real predictor, processed the pending record and checked averages. Backend tests cover unavailable database, inference exception, rollback, invalid input, CORS and missing IDs.
- Fresh migrations and a previous-revision row upgraded to 5ac1f9074b32. Alembic found no pending schema operations. A read-only snapshot of the existing database retained all 62 rows at head and passed SQLite integrity_check. No development feedback was added by these checks.
- Docker Compose config, build, up and ps succeeded. Both containers were healthy. [Browser smoke test](../frontend/tests/compose.mjs) submitted one payment example through Nginx and reopened ID 1 after restarting both services. The demo volume retains this row. To check it again from frontend, use node tests/compose.mjs 1. Omitting the ID adds a record.
- [Performance and probe results](performance-report.md) describe a small local workload. Submission includes multiple durable transactions. Preserving the message before inference takes priority over reducing commit counts. No speedup claim.
- GitHub Actions YAML parsed locally. Hosted execution remains unverified. No coverage percentage was collected.

## Audit findings and scope

Shared Pydantic validation checks the normalized model input before accepting either kind of request, retains original trimmed content and rejects embedded nulls. The UI checks collapsed whitespace and caps search length. Unicode case folding in Python can differ from browser normalization, so the API remains authoritative.

The repository uses bound SQLAlchemy expressions and bounded pagination. The urgent/status composite index and creation timestamp index support common filters and sorting. Substring search may scan rows. The dashboard uses aggregate queries and small lists. Query keys share reads and search is debounced. Model loading occurs at application startup with dependency, label, checksum and smoke checks.

Local CORS permits the two development origins. Docker disables cross-origin access and publishes the frontend on loopback. CORS cannot authorize users. Treat model files and metadata as trusted executable inputs. Keep environment files, data, browser logs and local artifacts out of Git. Access logging is disabled in the container to avoid recording search terms. Use invented feedback only. The checks here do not establish public deployment readiness.
