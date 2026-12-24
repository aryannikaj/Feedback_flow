# Feedback and analytics API

Start the migrated backend and visit [Swagger](http://localhost:8000/docs). Expand an operation, select **Try it out**, supply the parameters or JSON body and select **Execute**. The base URL below is `http://localhost:8000/api/v1`. No authentication is implemented. Keep the development server local.

See [automatic classification](../architecture/ml-integration.md) for the model endpoints, retries, response metadata and confidence analytics. Pending examples below illustrate unavailable models.

## Submit and review

| Method and path | Success | Behavior |
| --- | --- | --- |
| POST /feedback | 201 | Store text and source. Status starts at New and classification starts at Pending, then inference runs when available. |
| GET /feedback | 200 | Return items, total, page, page_size and total_pages. |
| GET /feedback/{id} | 200 | Return one complete record by positive numeric ID. |
| PATCH /feedback/{id}/status | 200 | Accept only status. Changing it updates updated_at. Reopening is allowed. |

PowerShell examples use the ID returned by the server.

```powershell
$base = 'http://localhost:8000/api/v1'
$body = @{text='The payment page freezes after confirmation.'; source='Mobile Application'} | ConvertTo-Json
$item = Invoke-RestMethod "$base/feedback" -Method Post -ContentType application/json -Body $body
curl.exe "$base/feedback/$($item.id)"
Invoke-RestMethod "$base/feedback/$($item.id)/status" -Method Patch -ContentType application/json -Body '{"status":"In Review"}'
curl.exe "$base/feedback?search=payment&source=Mobile%20Application&classification_status=Pending&page=1&page_size=10"
curl.exe "$base/feedback?urgency=Urgent&category=Bug%20Report&status=New&sort_by=updated_at&sort_order=desc"
```

Example creation response

```json
{
  "id": 62,
  "text": "The payment page freezes after confirmation.",
  "source": "Mobile Application",
  "category": null,
  "urgency": null,
  "category_confidence": null,
  "urgency_confidence": null,
  "classification_status": "Pending",
  "status": "New",
  "created_at": "2026-12-22T12:00:00Z",
  "updated_at": "2026-12-22T12:00:00Z"
}
```

Only text and source are accepted on creation. After stripping outer whitespace the message must contain 5–5000 characters. Extra request fields are rejected. See the [schema](../architecture/database-schema.md) for exact enum spellings.

## List filters

All filters combine with AND. A search term matches a case-insensitive literal text substring or an exact numeric ID. Percent and underscore are literal. Use category, urgency, status, classification_status and source for exact enum matches. All date filters apply to created_at. start_date and end_date include the full UTC dates, in YYYY-MM-DD format.

Page numbering starts at 1. page_size defaults to 20 and accepts 1–100. The matching total is independent of pagination. No matches gives an empty items array and zero total_pages. A page past the end retains the actual total.

sort_by supports created_at (default), updated_at and urgency. sort_order accepts asc and desc (default). Descending urgency puts Urgent ahead of Normal. Ascending reverses them. Missing predictions always sort last. Ties use descending ID.

## Analytics

Every operation returns HTTP 200 on success and accepts the same optional UTC date bounds.

```powershell
curl.exe "$base/analytics/summary"
curl.exe "$base/analytics/trends?start_date=2026-12-01&end_date=2026-12-21&granularity=week"
curl.exe "$base/analytics/distribution?start_date=2026-12-01"
```

- **GET /analytics/summary** counts all submissions, both urgency levels, all three categories, pending and failed classifications, each review status and unresolved urgent items. Resolution rate is resolved divided by all matches times 100, rounded to two decimals or zero when empty.
- **GET /analytics/trends** accepts granularity day (default), week or month. Each item contains period, total, urgent, normal, pending and failed. Labels are UTC start dates, with Monday starting the week and day one starting the month. Partial periods count only matching records. Missing bounds use the earliest or latest matching submission. Explicit bounds produce zero-filled periods even when no records match. Without enough bounds and no matches, items is empty. The maximum effective span is 3,660 inclusive days.
- **GET /analytics/distribution** returns classified, pending and failed counts, category, urgency, status and source maps, and a category_vs_urgency matrix of counts. Each map entry contains count and percentage. Category and urgency use only classified matches as denominator. Status and source use all matches. Zero denominators yield zero percentages. Empty labels remain present. Rounding can make percentages sum to slightly less or more than 100.

Example daily trend

```json
{"items":[{"period":"2026-12-01","total":3,"urgent":1,"normal":1,"pending":1,"failed":0}]}
```

## Errors

New endpoints use a code and message. Missing IDs return 404, invalid parameters or bodies return 422, unavailable storage returns 503 and unexpected failures return 500. Example

```json
{"code":"FEEDBACK_NOT_FOUND","message":"Feedback record was not found."}
```

## Phase 6 browser contract

Use snake_case responses directly. Numeric IDs display as FB-0001. The frontend sends 5–5,000 trimmed characters. Unclassified values remain null. GET /feedback accepts unresolved_first and unresolved_only booleans. GET /analytics/trends includes bugs and resolved counts by submission period. GET /analytics/summary adds model_category_confidence and model_urgency_confidence for versioned records only. GET /models/info includes held-out urgent_recall. See the [integration flow](../architecture/frontend-backend-integration.md).
