# FeedbackFlow interview guide

## 1. Thirty seconds

A support inbox mixes urgent incidents with small bugs, suggestions and compliments. I built FeedbackFlow to save every valid report, estimate its category and urgency independently and let a reviewer track it through resolution. I tested what happens when the model goes offline, and I measured the cost of prioritizing recall. On synthetic test data the system found every urgent example but produced 90 false alerts.

## 2. Two minutes

Imagine receiving a politely phrased payment failure and an angry complaint about an icon. Tone alone is a poor way to decide which report needs attention first. I wanted the queue to reflect the likely impact while leaving a person responsible for the decision.

I built a React dashboard backed by a FastAPI service. When someone submits a report, the API validates it and commits the original text and source to SQLite. It then calls two classifiers. The first estimates the main category. The second answers whether the issue should be treated as urgent. The result page shows both scores and flags uncertain cases. Reviewers can filter the inbox, open the urgent queue and change the workflow status without changing the model outputs.

I created 105 scenarios and generated variations. I kept every variation of a scenario in one partition so the test would involve new situations. On validation data I chose a low urgency cutoff to favor recall. The held-out results show the tradeoff. Of 225 urgent alerts, 135 matched urgent labels. The other 90 would consume review time.

I also tested failure paths. If models are missing, the message stays Pending and can be processed after recovery. I verified storage through a Docker restart and used a separate test database for browser automation. Before relying on this with real customers, I would collect representative labeled data, investigate errors by impact and add identity and access controls.

## 3. Architecture

Follow [the system diagram](../README.md#architecture-and-repository). React Router selects the screen. The typed API wrapper sends JSON and maps failures to safe messages. TanStack Query shares reads and invalidates affected queries after writes. Nginx handles deep links and proxies API traffic in Docker. FastAPI routers validate requests with Pydantic. Services control transactions and policy. Repository queries handle filtering and aggregation. SQLAlchemy maps one feedback table. The application lifespan loads the two pipelines once per worker. Offline training has a separate environment.

## 4. Why these tools?

- React lets the inbox and urgent queue reuse components and interactions. TypeScript catches mismatches in filters, optional predictions and response shapes during development.
- FastAPI combines typed request validation, OpenAPI and direct calls into Python inference. SQLite simplifies local persistence. SQLAlchemy composes bound queries. Alembic upgrades existing installations using a revision history.
- TF-IDF is a sparse CPU-friendly representation of recurring words. Balanced logistic regression learns weighted category features. Multinomial Naive Bayes combines smoothed evidence from terms. Validation favored these respective configurations.
- Two classifiers decouple what a user wants from how quickly to respond. Only the urgency policy needs an asymmetric cutoff.
- Docker packages a consistent runtime. GitHub Actions describes repeatable checks for changes. The workflow still needs a hosted run.

## 5. Submission lifecycle

1. Trim and validate text, choose a source and submit once. The browser disables repeat submission during the request.
2. POST /api/v1/feedback rejects unknown fields and invalid lengths. A session commits a New, Pending row.
3. If available, the predictor uses a timestamp claim to coordinate concurrent requests. The service saves labels, scores, model version and review recommendation, then returns the stored record.
4. React refreshes list and analytics queries. Open the ID and move it to In Review. Reload to demonstrate the separate status write.

## 6. Training and inference

Training fits vocabularies, IDF statistics and estimators. Validation compares 13 configurations per task. Evaluation writes metadata and test metrics. Inference transforms one normalized message with frozen pipelines and maps probabilities by class name. The training scripts never run during a request.

## 7. Dataset and leakage

105 manually authored situations × 27 synthetic variants give 2,835 examples. Validation checks duplicates, fields and labels. Seed 407 groups by scenario within category and priority combinations. Train, validation and test contain 73, 16 and 16 scenarios respectively. Text, IDs and groups have no exact cross-split overlap. Similar meanings can still recur. The 432 test rows are correlated.

## 8. Reading the metrics

Accuracy counts correct decisions divided by all decisions. Precision asks how many alerts were correct. Recall asks how many actual urgent cases were caught. F1 is twice precision times recall divided by their sum. Macro averages weight each class equally. In [the matrices](../ml/reports/evaluation_report.md), rows represent truth and columns represent predictions. Read the urgency matrix as 207 true negatives, 90 false positives, zero false negatives and 135 true positives.

## 9. Threshold

Validation maximized urgent F2 subject to a 60% precision floor. F2 weights false negatives four times as heavily as false positives in its count formula. At or above 0.15 the classifier selects Urgent. A score of 0.20 therefore yields Urgent with a review recommendation. These probabilities are uncalibrated.

## 10. API and queries

GET retrieves lists and details. POST creates records or requests inference. PATCH changes just review status. The server applies whitelisted ordering, limits and offsets. Summary counts and grouped trends run in SQL, so the dashboard does not download the entire inbox. See [API examples](api/feedback-api.md).

## 11. Recovery and manual review

Missing artifacts leave Pending rows. A failed initial prediction leaves Failed. Reclassify one row or process up to 50 eligible records. Claims expire after two minutes. A separate default threshold of 0.60 on either selected-label probability suggests review. It cannot identify every wrong answer.

## 12. Limitations

Only five urgent test scenarios underpin the observed recall. Negation and mixed intent are weak points. The system can be confidently wrong. A single dominant category also loses detail. Local trust, synchronous inference and SQLite write serialization limit usage.

## 13. Scaling discussion

Start with labeled incident data and measure cost per missed incident and review load. Add role-based access and privacy controls before broader use. With sustained write contention, move storage to PostgreSQL. With slow inference, introduce a durable queue and idempotent workers. Measure drift and validate model replacements before rollout.

## 14. Practice questions

1. **What is the unit of storage?** One feedback row per accepted submission.
2. **What input reaches the classifiers?** Normalized text only.
3. **Can a feature request be urgent?** Yes. An immediate account freeze during theft is an example.
4. **Why preserve punctuation and negation during cleaning?** They may change meaning. Tokenization still limits what each pipeline uses.
5. **Why split by scenario?** Sibling phrasings would make a random row split overly optimistic.
6. **Why train IDF only on training data?** Test frequencies would leak information about unseen documents.
7. **What does C=4 control?** Inverse regularization strength in the selected logistic regression.
8. **What does alpha=1 do?** Adds smoothing to Naive Bayes feature counts.
9. **What text features won?** Word unigrams and bigrams for category, unigrams for urgency.
10. **Why macro F1?** It gives a rare category equal influence on the average.
11. **What is urgent precision?** 135 divided by 225, or 60%.
12. **What is the false positive rate?** 90 divided by 297 actual Normal examples, about 30.3%.
13. **Why avoid claiming perfect recall?** The sample covers few independent urgent situations.
14. **What if P(Urgent) is 0.10?** Normal wins with a selected-label probability of 0.90.
15. **How do you find the probability column?** Match the estimator's classes to the returned scores.
16. **Is confidence model accuracy?** No. Confidence belongs to one decision. Accuracy summarizes labeled examples.
17. **What can defeat manual review rules?** A high-confidence negation error. See [the probes](performance-report.md).
18. **Can a client submit labels?** The creation schema forbids extra fields.
19. **What happens at 5,001 characters?** Overlong trimmed text gets HTTP 422.
20. **What if the ID is absent?** The API returns 404 and the detail view links to the inbox.
21. **Why save before inference?** An inference failure should not discard the original report.
22. **How are simultaneous retries limited?** A conditional update claims the row and completion checks ownership.
23. **How do you avoid expensive full-list downloads?** Use server pagination capped at 100 and SQL aggregates.
24. **Which index supports urgent review?** The joint urgency and status index.
25. **What about substring searches?** Case-folded substring matching can scan rows as the table grows.
26. **Why use UTC?** A shared time basis keeps date filtering and trend grouping consistent.
27. **How does Playground avoid writes?** It calls the standalone prediction endpoint.
28. **Why distinguish readiness from ML health?** Storage can remain available during a model outage.
29. **Can a checksum prove model origin?** No. Replacing both metadata and model defeats that check. Trust the build source.
30. **How is browser integration isolated?** A temporary SQLite database and real Uvicorn process receive forwarded Playwright requests.
31. **What survives a restart?** SQLite records in the named volume. UI preferences belong to browser storage.
32. **How would you prove a speedup?** Repeat the same workload and environment before and after a targeted change and compare median and tail latency.
