# FeedbackFlow architecture

```mermaid
flowchart LR
    B[Browser] --> R[React frontend]
    R -->|HTTP JSON| A[FastAPI backend]
    A -->|Session| S[SQLAlchemy]
    S -->|Queries and transactions| D[(SQLite)]
    C[Swagger or API client] --> A
    A --> V[Feedback and analytics services] --> P[Repository] --> S
    A --> M[Local classification service]
```

## Request flow today

The browser renders React, which confirms the frontend loaded. The page sends three health requests in parallel every 30 seconds or on manual refresh. A single in-flight check prevents overlapping requests. A six-second timeout limits each cycle.

The API health route runs independently of storage. The database route opens a request-scoped session and executes SELECT 1. The session commits on success, rolls back on failure and closes after the request. Readiness uses the same database probe. If the API cannot be reached, SQLite is shown as unknown. The ML check reports pipeline availability independently. The page displays the most recent refresh time.

## Interview notes

- React keeps service cards reusable. TypeScript catches inconsistent state names during development. Vite provides fast local builds and Tailwind keeps spacing and colors consistent.
- FastAPI turns Python type annotations into documented HTTP routes. Uvicorn serves requests. Pydantic checks response shapes and Pydantic Settings keeps configuration in one place.
- SQLAlchemy gives each request a clear transaction boundary. SQLite keeps local setup simple because the database is a file. Alembic shares the same engine and metadata and supports SQLite batch migrations.
- Pytest and HTTPX exercise both success and failure paths without touching local application data. Ruff and ESLint catch common coding errors.

## Phase 3 API

FastAPI validates the [API contract](../api/feedback-api.md). Services enforce submission defaults, handle missing records and calculate shares and trends. The repository runs SQL against the [feedback table](database-schema.md). Alembic manages schema changes. See the [integrated workspace](frontend-backend-integration.md) for the complete read and write paths.
