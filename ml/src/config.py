from pathlib import Path
import json
import hashlib

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "datasets"
RAW = DATA / "raw/feedback_raw.csv"
CLEAN = DATA / "processed/feedback_cleaned.csv"
SPLITS = DATA / "splits"
MODELS = ROOT / "models"
REPORT = ROOT / "reports"
FIG = REPORT / "figures"
LABELS = {
    "category": ["Bug Report", "Feature Request", "General Praise"],
    "urgency": ["Normal", "Urgent"],
}
SOURCES = ["Web", "Mobile Application", "Email", "Customer Support"]
SEED = 407


def save(path, obj):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(obj, indent=2, allow_nan=False), encoding="utf8")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
