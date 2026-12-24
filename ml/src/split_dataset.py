import itertools
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import HashingVectorizer
from .config import CLEAN, SEED, SPLITS, REPORT, save, LABELS
from .validate_dataset import validate


def split(df):
    rng = np.random.default_rng(SEED)
    groups = df.drop_duplicates("scenario_group")
    if (df.groupby("scenario_group")[list(LABELS)].nunique() > 1).any().any():
        raise ValueError("Mixed group")
    names = ["train", "validation", "test"]
    assigned = {n: [] for n in names}
    for _, rows in groups.groupby(list(LABELS)):
        k = max(1, round(len(rows) * 0.15))
        for n, chunk in zip(
            names,
            np.split(rng.permutation(rows.scenario_group), [-2 * k, -k]),
            strict=True,
        ):
            assigned[n].extend(chunk)
    return {
        n: df[df.scenario_group.isin(ids)].sample(frac=1, random_state=SEED)
        for n, ids in assigned.items()
    }


def audit(parts):
    # Stateless character hashing for similarity only. No vocabulary or IDF is learned.
    h = HashingVectorizer(analyzer="char", ngram_range=(4, 4), alternate_sign=False)
    vectors = {n: h.transform(d.text) for n, d in parts.items()}
    result = {}
    for a, b in itertools.combinations(parts, 2):
        overlap = {
            k: len(set(parts[a][k]) & set(parts[b][k]))
            for k in ["id", "text", "scenario_group"]
        }
        if any(overlap.values()):
            raise ValueError(overlap)
        sim = (vectors[a] @ vectors[b].T).data
        result[a + "-" + b] = dict(
            **overlap,
            cosine_ge_085=int((sim >= 0.85).sum()),
            max_similarity=float(sim.max(initial=0)),
        )
    return result


if __name__ == "__main__":
    parts = split(validate(pd.read_csv(CLEAN)))
    info = {"overlaps": audit(parts)}
    SPLITS.mkdir(exist_ok=True)
    for n, d in parts.items():
        d.to_csv(SPLITS / (n + ".csv"), index=False, lineterminator="\n")
        info[n] = dict(
            rows=len(d),
            groups=d.scenario_group.nunique(),
            **{k: d[k].value_counts().to_dict() for k in LABELS},
        )
    save(REPORT / "splits.json", info)
    print(info)
