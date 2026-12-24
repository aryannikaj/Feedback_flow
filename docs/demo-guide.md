# Five-minute placement demo

## Before the call

Use only invented feedback. Follow [first-time setup](../README.md#generate-missing-artifacts-once) if needed. For the tested Docker workflow, start in feedbackflow and run:

```powershell
docker compose up -d --build --wait
docker compose ps
```

Open [Overview](http://127.0.0.1:8080/dashboard), [System Status](http://127.0.0.1:8080/system-status) and [Swagger](http://127.0.0.1:8080/docs). Check ML health before presenting. The Docker volume is independent of development data. An empty inbox is normal on a new volume. Submit a few invented examples first if you want populated charts.

For local development with dependencies installed, use two PowerShell terminals from the repository root.

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --no-access-log
```

```powershell
Set-Location frontend
npm.cmd run dev
```

Use [local Overview](http://localhost:5173/dashboard) and [local Swagger](http://127.0.0.1:8000/docs). Navigation paths below work on either frontend. Stay on one installation throughout.

## Walkthrough

- **0:00–0:35** Explain how payment failures compete for attention with praise and routine requests. On Overview, read the current total and unresolved urgent count. Open Feedback Inbox and show source and status filters.
- **0:35–1:25** Open Submit Feedback. Choose Mobile Application and enter “Money was deducted but the payment failed.” Submit once. Read the returned labels, probabilities and review flag. Version 1.0.0 returned Bug Report at 82.2% and Urgent at 84.3% during verification. Explain that these are estimates for this message.
- **1:25–2:10** Click the saved ID. Refresh to show persistence. Find the ID in the inbox, then open Urgent Queue if classified Urgent. Set In Review, reload and point out that In Review remains unresolved. If appropriate, mark this demo item Resolved to show the unresolved count change.
- **2:10–2:45** Open Analytics. Select All time and compare totals and category distribution. Switch between day and week. Mention that older illustrative fixtures are excluded from model confidence averages.
- **2:45–3:35** Open AI Playground. Invite a new invented example. Analyze once, then return to Overview and verify that the saved count did not increase.
- **3:35–4:15** Open Model Insights. Explain the 0.15 cutoff, 90 false alerts and five urgent test scenarios. Try the negation example below to show a limitation.
- **4:15–5:00** Show Swagger GET /api/v1/models/info and POST /api/v1/predict. Trace React → FastAPI → SQLite and the loaded classifiers. Close with what you would evaluate on real labeled data.

## Spare examples

- Nobody on my team can sign in to approve payroll.
- The little grey arrow overlaps the date by one pixel.
- Please add per-project keyboard shortcuts.
- Lovely work on the new search, it saves me clicks!
- No money was lost and checkout never failed.
- Love the colors but every checkout attempt erases my basket.

Answers can be wrong. If model health is unavailable, demonstrate Pending storage, explain the read-only mount, restore trusted files and restart the backend before retrying. Avoid bulk processing an existing personal inbox during a demo.
