import pandas as pd
import pytest
from src.config import CLEAN, RAW, SPLITS
from src.validate_dataset import validate
from src.split_dataset import audit, split


def sample():
    return pd.read_csv(RAW, nrows=2)


@pytest.mark.parametrize(
    "field,value",
    [
        ("text", None),
        ("text", "   "),
        ("text", 12),
        ("urgency", "urgent"),
        ("category", "Complaint"),
        ("scenario_group", "?"),
        ("source", "Phone"),
        ("id", 0),
    ],
)
def test_invalid(field, value):
    d = sample()
    d[field] = value
    with pytest.raises(ValueError):
        validate(d)


def test_required():
    with pytest.raises(ValueError):
        validate(sample().drop(columns="id"))


@pytest.mark.parametrize("conflict", [False, True])
def test_duplicates(conflict):
    d = sample()
    d.loc[1, "text"] = " " + d.text[0].upper()
    if conflict:
        d.loc[1, "urgency"] = "Normal"
    with pytest.raises(ValueError, match="Conflicting" if conflict else "Duplicate"):
        validate(d)
    with pytest.raises(ValueError):
        validate(sample().assign(id=1))


def test_isolation():
    clean = validate(pd.read_csv(RAW))
    pd.testing.assert_frame_equal(clean, pd.read_csv(CLEAN))
    parts = split(clean)
    assert sum(map(len, parts.values())) == len(clean)
    for k, d in parts.items():
        pd.testing.assert_frame_equal(
            d.reset_index(drop=True), pd.read_csv(SPLITS / f"{k}.csv")
        )
    assert not any(r["cosine_ge_085"] for r in audit(parts).values())
    with pytest.raises(ValueError):
        audit(dict(a=clean.head(), b=clean.head()))
