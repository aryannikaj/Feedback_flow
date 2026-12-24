# From feedback to a saved prediction

The browser sends one message to FastAPI. SQLite owns the record, including the review decision. The React app displays the saved response and requests fresh lists and totals.

```mermaid
sequenceDiagram
    actor C as Customer
    participant R as React Frontend
    participant A as FastAPI
    participant M as ML Inference Service
    participant D as SQLite Database
    C->>R: Enter message and select source
    R->>A: POST /api/v1/feedback
    A->>D: Commit Pending record
    D-->>A: Numeric ID
    alt Both models available
        A->>D: Claim record and commit
        A->>M: Classify original text
        alt Prediction succeeds
            M-->>A: Labels, scores, version and review flag
            A->>D: Commit Classified record
        else Prediction fails
            M-->>A: Failure
            A->>D: Commit Failed status and attempt
        end
    else Models unavailable
        Note over A,D: Original submission stays Pending
    end
    A-->>R: 201 and saved record
    R-->>C: Show status, available predictions and details link
    R->>A: Refresh active feedback and analytics queries
    A->>D: Read pages and aggregates
    D-->>A: Matching rows and counts
    A-->>R: Updated JSON
```

## Browser design

React Router shares the workspace layout and TanStack Query cache. The client in frontend/src/services/api.ts uses the configured API origin, encodes filters, aborts obsolete reads and maps HTTP errors to safe messages. Health requests time out after six seconds, others after fifteen. Mutations never retry automatically. An interrupted response may follow a committed insert. Search the inbox before resubmitting.

The hooks in frontend/src/hooks/live.ts key queries by resource, path and parameters. Cached results stay fresh for 30 seconds. Writes invalidate feedback and analytics. Playground predictions do not invalidate either. Search waits 300 ms and converts FB-0062 to 62. URLs use numeric IDs. Filters and pagination run in SQL. The urgent queue passes urgency=Urgent and unresolved_first=true so unresolved records come first across pages. Notifications use unresolved_only=true. Counts come from the summary across all pages.

Date ranges use inclusive UTC calendar days. Trends count bugs and currently resolved records by submission period. Category and urgency shares use classified records. Other distributions use all matching submissions. Versioned confidence averages exclude legacy scores. Test accuracy in Model Insights comes from the synthetic held-out evaluation.

## Operational behavior

- A 201 confirms storage. Pending or Failed records offer a retry in details. Batch processing takes 1–50 eligible rows across the inbox in ascending ID order, independent of visible filters. It runs only on request.
- New, In Review and Resolved are human workflow states. A low score leaves the prediction intact and recommends manual review. Reclassification preserves human status and retains the last good result on failure.
- AI Playground sends text to POST /predict without creating a record. Example buttons only populate the input. Changing the input clears prior results.
- System Status polls liveness, SQLite and ML every 30 seconds while open. Unreachable API means unknown dependencies. Model downtime leaves the inbox and storage usable.
- The old feedbackflow.demo.v2 browser entry is left in place. Only supported preferences can carry over to feedbackflow.preferences. Browser submissions are never imported or used as an offline fallback.

See [ML integration](ml-integration.md) for artifact trust, dependencies and failure handling.
