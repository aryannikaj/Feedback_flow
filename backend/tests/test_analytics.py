import pytest

url = "/api/v1/analytics/"


def test_empty(api):
    assert not any(api.get(url + "summary").json().values())
    assert api.get(url + "trends").json() == {"items": []}
    dist = api.get(url + "distribution").json()
    assert len(dist["category"]) == 3
    assert dist["urgency"]["Urgent"] == {"count": 0, "percentage": 0}
    assert (
        len(
            api.get(url + "trends?start_date=2026-01-01&end_date=2026-01-03").json()[
                "items"
            ]
        )
        == 3
    )


def test_summary(api, records):
    assert api.get(url + "summary").json() == {
        "total_feedback": 4,
        "model_category_confidence": None,
        "model_urgency_confidence": None,
        "classified_feedback": 2,
        "manual_review_required": 0,
        "classifications_by_model_version": {"unknown": 2},
        "average_category_confidence": 0.97,
        "average_urgency_confidence": 0.84,
        "urgent_feedback": 1,
        "normal_feedback": 1,
        "pending_classification": 1,
        "failed_classification": 1,
        "bug_reports": 1,
        "feature_requests": 0,
        "general_praise": 1,
        "new_feedback": 2,
        "in_review_feedback": 1,
        "resolved_feedback": 1,
        "unresolved_urgent_feedback": 1,
        "resolution_rate": 25,
    }
    r = api.get(url + "summary?end_date=2026-12-02").json()
    assert r["resolution_rate"] == 33.33 and r["total_feedback"] == 3


def test_distribution(api, records):
    d = api.get(url + "distribution").json()
    assert d["classified"] == 2 and d["pending"] == d["failed"] == 1
    assert d["category"]["Bug Report"] == {"count": 1, "percentage": 50}
    assert d["category"]["Feature Request"]["count"] == 0
    assert d["urgency"]["Normal"]["percentage"] == 50
    assert d["status"]["New"]["count"] == 2
    assert d["source"]["Email"]["percentage"] == 50
    assert d["category_vs_urgency"]["Bug Report"] == {"Urgent": 1, "Normal": 0}
    assert api.get(url + "distribution?start_date=2026-12-01").json()["classified"] == 1


@pytest.mark.parametrize(
    ("unit", "counts"),
    [("day", [1, 0, 2, 0, 0, 0, 0, 1]), ("week", [3, 1]), ("month", [1, 3])],
)
def test_trends(api, records, unit, counts):
    items = api.get(url + "trends?granularity=" + unit).json()["items"]
    assert [p["total"] for p in items] == counts
    assert [p["period"] for p in items] == sorted(p["period"] for p in items)
    for k in ("pending", "failed", "urgent", "normal"):
        assert sum(p[k] for p in items) == 1


@pytest.mark.parametrize(
    "query",
    [
        "granularity=year",
        "start_date=2026-12-02&end_date=2026-11-30",
        "start_date=1900-01-01&end_date=2026-11-30",
    ],
)
def test_invalid(api, query):
    assert api.get(url + "trends?" + query).status_code == 422
