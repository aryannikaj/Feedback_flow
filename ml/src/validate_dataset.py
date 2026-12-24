import pandas as pd
from .config import RAW, CLEAN, REPORT, LABELS, SOURCES, save
from .preprocess import normalize


def validate(df):
    if (
        set(df) != set("id text category urgency source scenario_group".split())
        or df.empty
        or df.isna().any().any()
    ):
        raise ValueError("Missing or invalid data")
    if (
        not pd.api.types.is_integer_dtype(df.id)
        or df.id.duplicated().any()
        or (df.id < 1).any()
    ):
        raise ValueError("Invalid or duplicate ID")
    for k, allowed in dict(LABELS, source=SOURCES).items():
        if not df[k].isin(allowed).all():
            raise ValueError(k)
    if (
        not df.scenario_group.map(lambda x: isinstance(x, str)).all()
        or not df.scenario_group.str.fullmatch("[A-Za-z0-9]+(-[a-z0-9]+)*").all()
    ):
        raise ValueError("Invalid group")
    clean = df.assign(text=df.text.map(normalize))
    if clean.text.duplicated().any():
        if (clean.groupby("text")[list(LABELS)].nunique() > 1).any().any():
            raise ValueError("Conflicting labels")
        raise ValueError("Duplicate text")
    return clean


if __name__ == "__main__":
    df = pd.read_csv(RAW)
    clean = validate(df)
    CLEAN.parent.mkdir(exist_ok=True, parents=True)
    clean.to_csv(CLEAN, index=False, lineterminator="\n")
    summary = dict(
        rows=len(df),
        groups=df.scenario_group.nunique(),
        missing=int(df.isna().sum().sum()),
        duplicates=int(clean.text.duplicated().sum()),
        changed=int((clean.text != df.text).sum()),
        checks="passed",
    )
    print(summary)
    save(REPORT / "validation.json", summary)
