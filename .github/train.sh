#!/usr/bin/env bash
# Each job generates its own trusted files in a clean checkout.
set -eu
cd ml
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
for step in generate_dataset validate_dataset split_dataset train_category train_urgency evaluate
do
  python -m "src.$step"
done
