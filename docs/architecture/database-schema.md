# SQLite schema • Phase 5

The development database lives at `backend/data/feedbackflow.db`. Alembic revision `2855df6d3af2` creates the first business table. Alembic records its own revision in `alembic_version`. Startup and health checks never create the schema or seed data.

## feedback

| Column | SQLite type | Rules |
| --- | --- | --- |
| id | INTEGER | Automatically assigned primary key. The API uses positive integers. |
| text | TEXT | Required. The API strips outer whitespace, preserves internal text and accepts 5–5000 characters. SQLite also checks trimmed length. |
| source | VARCHAR | Required. Web, Mobile Application, Email or Customer Support. |
| category | VARCHAR | Bug Report, Feature Request or General Praise. Nullable. |
| urgency | VARCHAR | Urgent or Normal. Nullable. |
| category_confidence | FLOAT | Nullable, inclusive range 0–1. |
| urgency_confidence | FLOAT | Nullable, inclusive range 0–1. |
| classification_status | VARCHAR | Pending by default, Classified or Failed. |
| status | VARCHAR | New by default, In Review or Resolved. |
| created_at | DATETIME | Required UTC submission time. |
| updated_at | DATETIME | Required UTC time of last change. |

The original nine CHECK constraints enforce five permitted value sets, two score ranges, text length and the prediction state. Classified rows require both labels and both scores. Pending and Failed rows require all four to be NULL. Review status is independent of classification. A reviewer can reopen a resolved record.

## Access and indexes

SQLAlchemy maps one Feedback instance to one row. Each feedback request uses a synchronous session with a transaction that finishes before the response is sent. A failed operation rolls back the transaction. SQLite stores UTC wall times without offsets. The response schema restores the UTC offset and emits ISO 8601 timestamps with Z.

Single-column indexes cover category, status, classification_status and created_at. The composite index on (urgency, status) supports both priority-only lookups and the urgent queue. Its leading column covers urgency without another index. SQLite supplies the integer primary key lookup. Literal substring searches use Unicode case folding and may scan text.

## Classification metadata

Revision `5ac1f9074b32` adds nullable model_version and classified_at, requires_manual_review (boolean default false), classification_attempts (nonnegative default zero), private last_classification_error and an expiring classification_claim timestamp. Two extra checks enforce boolean and attempt ranges. [Classification transactions](ml-integration.md) preserve previous successful results on retry failure. The Phase 6 client will map the [API contract](../api/feedback-api.md) to its view models. Development fixtures have manually assigned demonstration labels and scores. They are unsuitable for evaluating an ML model.
