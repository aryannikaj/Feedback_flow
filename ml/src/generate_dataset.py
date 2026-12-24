"""Cross independent phrasings within a scenario, never across labels."""

import random
import itertools
import pandas as pd
from .config import ROOT, RAW, SEED, SOURCES, LABELS


def generate():
    rng = random.Random(SEED)
    rows = []
    for line in (ROOT / "scenarios.txt").read_text(encoding="utf-8-sig").splitlines():
        if not line:
            continue
        key, events, effects = line.split("|")
        category = LABELS["category"]["BFP".index(key[0])]
        urgency = LABELS["urgency"][int(key[1] == "U")]
        for a, b, style in itertools.product(
            events.split("/"), effects.split("/"), range(3)
        ):
            if style == 0:
                text = f"{a}. {b}."
            elif style == 1:
                prefix = rng.choice(
                    [
                        "After the update",
                        "On my phone",
                        "In our office",
                        "On the web",
                        "Since Monday",
                        "While travelling",
                        "On my laptop",
                        "This morning",
                        "On Android",
                        "Using a tablet",
                        "In Chrome",
                        "On my work PC",
                    ]
                )
                text = f"{prefix}, {a[0].lower() + a[1:]} — {b}"
            else:
                suffix = rng.choice(
                    [
                        "any thoughts?",
                        "sent from my phone",
                        "hope this helps",
                        "thanks for reading",
                        "happy to share details",
                        "can send a screenshot",
                        "just wanted to mention it",
                        "thought you should know",
                        "FYI",
                        "thats my experience",
                        "sharing this here",
                    ]
                )
                text = f"{b}... {a}! {suffix}"
            if rng.random() < 0.14:
                text = text.lower()
            if rng.random() < 0.04:
                text = text.upper()
            if rng.random() < 0.12:
                words = text.split()
                options = [i for i, w in enumerate(words) if len(w) > 5 and w.isalpha()]
                if options:
                    i = rng.choice(options)
                    w = words[i]
                    words[i] = w[:2] + w[3] + w[2] + w[4:]
                    text = " ".join(words)
            rows.append(
                [len(rows) + 1, text, category, urgency, rng.choice(SOURCES), key]
            )
    RAW.parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(
        rows, columns="id text category urgency source scenario_group".split()
    ).to_csv(RAW, index=False, lineterminator="\n")


if __name__ == "__main__":
    generate()
