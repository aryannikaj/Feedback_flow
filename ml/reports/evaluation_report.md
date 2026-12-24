# FeedbackFlow | Held-out evaluation

Synthetic English only, repeated clauses, few independent scenarios, no calibration or production validation. Human review required.

432 messages from 16 unseen scenarios. Rows are actual labels, columns are predictions in the listed order.

## Category | LR pairs C=4 balanced

Accuracy 86.11%. Matrix [[203, 3, 10], [18, 117, 0], [29, 0, 52]]

Label | Precision | Recall | F1 | Support
---|---:|---:|---:|---:
Bug Report | 0.812 | 0.940 | 0.871 | 216
Feature Request | 0.975 | 0.867 | 0.918 | 135
General Praise | 0.839 | 0.642 | 0.727 | 81
macro avg | 0.875 | 0.816 | 0.839 | 432

### Examples of errors

- General Praise → Bug Report • sync works perfectly now. everything is in place.

- Feature Request → Bug Report • on my work pc, can you enable bulk backup today — all our data is about to disappear

- Bug Report → Feature Request • guests have administrator rights. please disable access immediately.

- Bug Report → General Praise • shopping still works... recommendations repeat the same item! hope this helps

- General Praise → Bug Report • searching is brilliant. found everything instantly.

- Feature Request → Bug Report • i want an urgent priority badge. no rush on this.

## Urgency | NB words alpha=1

Accuracy 79.17%. Matrix [[207, 90], [0, 135]]

Label | Precision | Recall | F1 | Support
---|---:|---:|---:|---:
Normal | 1.000 | 0.697 | 0.821 | 297
Urgent | 0.600 | 1.000 | 0.750 | 135
macro avg | 0.800 | 0.848 | 0.786 | 432



Cutoff 0.15. False positives 90, false negatives 0, urgent F2 0.882.

### Examples of errors

- Normal → Urgent • since monday, thanks for restoring my documents — all files are back

- Normal → Urgent • access was fully restored... great repsonse to the breach! happy to share details

- Normal → Urgent • please add undo for edits. just a suggestion.

- Normal → Urgent • signup shows a typo. account creation works.

- Normal → Urgent • on android, product carousel repeats itself — watses space

- Normal → Urgent • since monday, can you support hindi — heplful for new users

## Local CPU

Warm single-message prediction, both pipelines, median 1.107 ms and p95 1.886 ms across 432 calls.

## Interpretation

The threshold favors recall. Validation at 0.15 missed 5 urgent messages and flagged 58 normal ones. At 0.50 the counts were 56 and 1. A missed incident may cost more than a manual review. This assumption needs confirmation before deployment.

Of 81 praise messages, 29 became bug reports. Short statements such as “sync works perfectly now” use the same nouns as failures. The word-based urgency classifier also raised alarms for restored documents and resolved breaches. It can recognize incident vocabulary without recognizing that danger has passed. The low cutoff compounds this effect, including for routine requests. Only five test scenarios were urgent, so perfect recall on their variants is weak evidence for future incidents.

Collect independently reviewed, anonymized examples of resolved versus active incidents, negated charges, and underrepresented urgent requests. Evaluate calibration and reviewer workload on fresh grouped data before deployment.
