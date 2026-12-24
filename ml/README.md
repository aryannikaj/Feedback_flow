# FeedbackFlow • Offline triage

Two independent CPU classifiers take the same normalized English message. One predicts the dominant category and the other estimates urgency. Only text reaches the models. Neither pipeline reads SQLite or calls the API.

## Reproduce on Windows

From feedbackflow/ml with Python 3.12 available through uv, use PowerShell. The Windows lock file records the full tested environment. requirements.txt pins the main packages for a fresh resolution on other platforms.

```powershell
uv venv --python 3.12
uv pip install -r requirements-windows.lock
$env:Path="$PWD\.venv\Scripts;$env:Path"
python -m src.generate_dataset
python -m src.validate_dataset
python -m nbconvert --execute --inplace --to notebook notebooks/01*.ipynb
python -m src.split_dataset
python -m src.train_category
python -m src.train_urgency
python -m nbconvert --execute --inplace --to notebook notebooks/02*.ipynb
python -m src.evaluate
python -m pytest -q
python -m src.predict --text "Money was deducted but the payment failed."
```

Use `jupyter notebook` to explore interactively. The second notebook reads the validation experiments without touching the test set. Evaluation writes metadata required by prediction. Rebuild both models together and restart any long-lived Python process after replacing them. The generated datasets and models are local and ignored by Git.

## Synthetic corpus and labeling guide

[scenarios.txt](scenarios.txt) contains 105 authored situations. Each line gives a group key, three descriptions and three impact or context clauses. The first two letters encode category (B, F, P) and priority (U, N). Never use the key as a model feature. The generator combines the clauses in three styles, including reordered messages, device or time context and informal endings. Seed 407 controls context, case, spelling transpositions and randomly assigned backend source. Each situation yields 27 variations. These 2,835 records share language and do not represent customer frequencies. No database fixtures or private messages were used.

Each CSV contains a positive integer id, text, category, urgency, source and scenario_group. The raw file lives in datasets/raw, the cleaned copy in datasets/processed and partitions in datasets/splits.

- **Bug Report** covers broken or unexpected behavior. A clipped icon is a normal bug even if the writer is angry.
- **Feature Request** asks for a new capability or improvement. An urgent filter is a routine suggestion. A request to freeze an account during active theft is urgent.
- **General Praise** expresses predominantly positive sentiment. Thanking support for a fully restored account is normal when no danger remains.
- **Urgent** requires serious current harm or credible immediate risk, such as exposed data, possible financial loss, destructive edits or a widespread outage. Polite wording can describe severe impact.
- **Normal** covers routine ideas, minor defects and praise. Anger, deadlines without serious consequences and the word urgent alone are insufficient.

For mixed intent label the dominant actionable need. Praise followed by a report that payment took money without creating an order is a Bug Report. Assess any separate serious incident independently for urgency. Check negation, scope, timing and resolution. Set aside unexplained remarks like “something seems odd”, unrelated content, spam and unresolved annotation disagreements for manual review. The CLI always chooses among the supported labels for valid text and cannot implement that human judgment.

## Cleaning and evaluation design

Validation rejects schema errors, invalid values, missing or blank messages, malformed groups, repeated IDs, normalized duplicates and conflicting labels. NFKC normalization, case folding and whitespace cleanup retain punctuation and negation. No stop words are removed. See reports/validation.json.

Within each category and urgency pair, shuffle whole scenarios with seed 407 and reserve roughly 15% each for validation and testing. There are 73/16/16 groups and 1,971/432/432 rows. One of three urgent request groups goes into each partition, which affects class balance. Pairwise ID, group and normalized text overlap is zero. Stateless hashed character four-gram cosine similarity found no pairs at or above 0.85 across partitions. This check can miss semantic similarity. See reports/splits.json.

TF-IDF converts text to numeric vectors, weighting terms by frequency within a message and discounting terms common across documents. Bigrams represent adjacent words such as “not working”. Character fragments can tolerate typos. Each scikit-learn pipeline learns its vocabulary and inverse document frequencies exclusively from training messages. Validation selects settings and cutoff. Test scores are reported only after selection.

Logistic regression learns a weighted sum of term features per class and converts scores to probabilities. Multinomial Naive Bayes combines class frequencies and smoothed term likelihoods under a conditional independence assumption. The majority dummy ignores the text.

## Results for version 1.0.0

Best validation scores by family across 13 configurations per task

Family | Category macro F1 | Urgent F2
---|---:|---:
Majority | 0.2222 | 0
Logistic regression | 0.8057 | 0.8831
Multinomial Naive Bayes | 0.7793 | 0.8929

Category uses balanced logistic regression with C=4, unigrams and bigrams, minimum document frequency 2, sublinear term frequency and up to 15,000 features. Urgency uses word unigrams and Naive Bayes with alpha=1. Exact objective ties favor the simpler Naive Bayes model. [Metrics](reports/metrics.json) include per-class results, confusion matrices, parameters and cutoff sweeps.

Precision measures how often a predicted label is right. Recall measures how many true cases were found. F1 balances both and macro averaging weights categories equally. F2 emphasizes recall with four times the weight on missed positives versus false positives in its count formula. We chose a validation precision floor of 60% to limit review load and maximized F2 among eligible choices. The 0.15 cutoff reduced validation misses from 56 to 5 compared with 0.50, raising false alerts from 1 to 58.

See the [test report](reports/evaluation_report.md) and [validation chart](reports/figures/model_comparison.png). The urgency classifier caught 135 of 135 urgent messages but created 90 false alerts. Five urgent test situations provide little evidence about real-world recall. The model can mistake resolved issues for ongoing harm and miss negation. Validate with new human-labeled messages before operational use. The interpretation in analysis.md describes this run and should be reviewed for any new corpus.

## Phase 5 backend integration

The backend installs this source as feedbackflow_ml in editable mode. Its own requirements pin inference packages only. Keep all three trusted artifacts in models and restart FastAPI after changes. See the [integration guide](../docs/architecture/ml-integration.md) for startup validation, prediction and retry examples, monitoring, persistence and limitations. The API flags either score below 0.60 by default for human review. This is independent of the learned urgency decision policy.

## Prediction contract

From ml, import `predict_feedback` from `src.predict`. Pass 5–5,000 normalized characters. The CLI above returned Bug Report (0.822) and Urgent (0.843). Additional independent examples from the same run follow.

Message | Category | Priority
---|---|---
The icon next to settings is slightly crooked. | Bug Report | Normal
Could you add a way to schedule reports? | Feature Request | Urgent (false alert)
Love how fast the new inbox feels! | General Praise | Normal
My debit card was not charged twice. | Bug Report | Urgent (negation error)
Something seems odd here. | Bug Report | Normal (manual review needed)

The cached loader verifies SHA-256 checksums against models/model_metadata.json before loading models/category_classifier.joblib and models/urgency_classifier.joblib. Trust only files produced together by the local scripts. Checksums cannot establish origin if metadata is also replaced. Each artifact contains both TF-IDF and an estimator. The module looks up scores by class name. Urgent wins at or above the stored threshold even below 0.5. Both confidence fields report the selected label's estimated probability. They are uncalibrated.

The offline CLI remains independent of FastAPI and SQLite.
