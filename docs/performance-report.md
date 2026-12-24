# Local performance and prediction checks

Windows 11, AMD64, 8 logical CPUs, Python 3.12.13, models 1.0.0.
One TestClient startup including model load took 414.4 ms after imports and migrations. Serial in-process ASGI calls include validation and SQLite but exclude network and browser time. Each row excludes three warmups and measures 50 calls. Nearest-rank p95. Reads precede writes on 60 temporary fixtures. Writes append 53 rows. Timings include TF-IDF and predict_proba on the first example, excluding normalization. Serial only.

Operation | Median ms | p95 ms
---|---:|---:
health | 1.351 | 2.200
feedback?page_size=10 | 6.550 | 7.930
analytics/summary | 6.177 | 7.916
analytics/distribution | 5.615 | 6.875
analytics/trends | 6.147 | 7.568
predict | 3.847 | 4.839
feedback POST | 24.455 | 29.088
category | 0.492 | 0.789
urgency | 0.709 | 1.120

## Manually composed probes

Observations on new wording, without scored ground truth. Scores are selected-label probabilities. Long input repeats the opening sentence 90 times.

Message | Category | Priority | Review
---|---|---|---
The terminal debited my wallet twice and the merchant received nothing. | Bug Report 0.638 | Urgent 0.597 | True
The little grey arrow overlaps the date by one pixel. | Bug Report 0.512 | Normal 0.943 | True
Nobody on my team can sign in to approve payroll. | Bug Report 0.863 | Urgent 0.932 | False
Please add per-project keyboard shortcuts. | Feature Request 0.983 | Urgent 0.186 | True
Lovely work on the new search, it saves me clicks! | General Praise 0.611 | Normal 0.943 | False
No money was lost and checkout never failed. | Bug Report 0.908 | Urgent 0.909 | False
Love the colors but every checkout attempt erases my basket. | General Praise 0.895 | Urgent 0.228 | True
Paymnt dedcted twce pls hlp. | Bug Report 0.674 | Urgent 0.247 | True
Borked? | Bug Report 0.674 | Urgent 0.247 | True
I checked every tab and refreshed the page.... My files are disappearing. | Bug Report 0.756 | Urgent 0.468 | True
I HATE THE CROOKED BORDER ON THAT TINY BADGE! | Bug Report 0.792 | Normal 0.868 | False
Would you kindly help? Strangers are viewing my private statements. | Bug Report 0.639 | Urgent 0.687 | False
