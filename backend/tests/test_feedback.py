from datetime import datetime, timedelta

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from app.models.feedback import Feedback
from scripts.seed_feedback import seed

url = "/api/v1/feedback"
body = {"text": "  Something  broke.  ", "source": "Web"}


def test_create(api, sessions):
    r = api.post(url, json=body)
    assert r.status_code == 201
    row = r.json()
    assert row["text"] == "Something  broke."
    assert row["classification_status"] == "Classified" and row["status"] == "New"
    for key in ("category", "urgency", "category_confidence", "urgency_confidence"):
        assert row[key] is not None
    for key in ("created_at", "updated_at"):
        assert datetime.fromisoformat(row[key]).utcoffset() == timedelta()
    with sessions() as db:
        assert db.get(Feedback, row["id"]).text == row["text"]
    assert api.get(f"{url}/{row['id']}").json() == row


@pytest.mark.parametrize(
    "invalid",
    [
        {"text": s}
        for s in [
            "",
            "   ",
            "1234",
            "a    b",
            "hi\x00there",
            "ﬃ" * 2000,
            "a" * 5001,
            None,
        ]
    ]
    + [
        {"source": "Other"},
        {"category": "Bug Report"},
        {"status": "Resolved"},
        {"urgency_confidence": 0.9},
        {"classification_status": "Classified"},
    ],
)
def test_reject(api, invalid):
    r = api.post(url, json=body | invalid)
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION_ERROR"
    assert api.get(url).json()["total"] == 0


def test_missing(api):
    for r in [
        api.get(url + "/1"),
        api.patch(url + "/1/status", json={"status": "New"}),
    ]:
        assert r.status_code == 404
        assert r.json() == {
            "code": "FEEDBACK_NOT_FOUND",
            "message": "Feedback record was not found.",
        }
    for key in ("0", "-1", "bad", "9999999999999999999999"):
        assert api.get(url + "/" + key).status_code == 422


def test_review(api, records):
    original = api.get(url + "/1").json()
    for status in ["In Review", "Resolved", "New"]:
        r = api.patch(url + "/1/status", json={"status": status})
        assert r.status_code == 200
        row = r.json()
        assert row["updated_at"] != original["updated_at"]
        assert row == original | {"status": status, "updated_at": row["updated_at"]}
        assert api.get(url + "/1").json() == row
    for invalid in [{"status": "Closed"}, {"status": "New", "text": "Changed"}]:
        assert api.patch(url + "/1/status", json=invalid).status_code == 422


@pytest.mark.parametrize(
    ("params", "ids"),
    [
        ({}, [4, 3, 2, 1]),
        ({"search": "PAYMENT"}, [1]),
        ({"search": "CAFÉ"}, [3]),
        ({"search": "%"}, []),
        ({"search": "2"}, [2]),
        ({"category": "General Praise"}, [2]),
        ({"source": "Email"}, [4, 3]),
        ({"unresolved_only": True}, [4, 3, 1]),
        ({"unresolved_first": True}, [4, 3, 1, 2]),
        ({"status": "In Review"}, [3]),
        ({"urgency": "Normal"}, [2]),
        ({"classification_status": "Failed"}, [4]),
        ({"start_date": "2026-12-02", "end_date": "2026-12-02"}, [3, 2]),
        (
            {
                "source": "Web",
                "search": "pay",
                "category": "Bug Report",
                "urgency": "Urgent",
                "status": "New",
                "classification_status": "Classified",
                "end_date": "2026-11-30",
            },
            [1],
        ),
        ({"sort_by": "updated_at", "sort_order": "asc"}, [1, 3, 2, 4]),
        ({"sort_by": "urgency"}, [1, 2, 4, 3]),
        ({"sort_by": "urgency", "sort_order": "asc"}, [2, 1, 4, 3]),
    ],
)
def test_filters(api, records, params, ids):
    page = api.get(url, params=params).json()
    assert [r["id"] for r in page["items"]] == ids
    assert page["total"] == len(ids)
    assert page["total_pages"] == int(bool(ids))
    assert page["page_size"] == 20


def test_paging(api, records):
    r = api.get(url, params={"source": "Email", "page": 2, "page_size": 1}).json()
    assert r["total"] == r["total_pages"] == r["page"] == 2
    assert [row["id"] for row in r["items"]] == [3]


@pytest.mark.parametrize(
    "query",
    [
        "page=0",
        "page_size=101",
        "sort_by=text",
        "sort_order=wrong",
        "status=closed",
        "urgency=High",
        "source=SMS",
        "category=bad",
        "unknown=true",
        "start_date=2026-12-01&end_date=2026-11-01",
    ],
)
def test_invalid_query(api, query):
    assert api.get(url + "?" + query).status_code == 422


@pytest.mark.parametrize(
    "change",
    [
        "category_confidence=1.1",
        "urgency_confidence=-1",
        "urgency=NULL",
        "classification_status='Pending'",
        "status='Invalid'",
    ],
)
def test_constraints(sessions, records, change):
    with pytest.raises(IntegrityError), sessions.begin() as db:
        db.execute(text(f"UPDATE feedback SET {change} WHERE id=1"))


def test_database_failure(api, sessions):
    with sessions.begin() as db:
        db.execute(
            text(
                "CREATE TRIGGER fail BEFORE INSERT ON feedback "
                "BEGIN SELECT RAISE(ABORT,'private'); END"
            )
        )
    response = api.post(url, json=body)
    assert response.status_code == 503
    assert "private" not in response.text
    assert api.get(url).json()["total"] == 0


def test_seed(sessions, records):
    with sessions.begin() as db:
        assert seed(db) == 60
        assert seed(db) == 0
        assert db.scalar(select(func.count()).select_from(Feedback)) == 64
