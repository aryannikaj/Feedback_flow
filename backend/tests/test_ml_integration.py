from concurrent.futures import ThreadPoolExecutor
from threading import Event

from sqlalchemy import text

from app.core.config import settings
from app.models.feedback import Feedback

base = "/api/v1/"
url = base + "feedback"
batch = url + "/classify-pending"
retry = url + "/1/reclassify"
body = {"text": "Money was deducted but the payment failed.", "source": "Email"}


def test_real(api, sessions):
    assert api.get(base + "health/ml").status_code == 200
    meta = api.get(base + "models/info").json()
    assert meta["available"] and meta["synthetic_test_metrics"]
    assert api.post(retry).status_code == 404
    saved = api.post(url, json=body).json()
    assert saved["model_version"] == meta["model_version"]
    assert saved["classified_at"].endswith("Z")
    assert saved["classification_attempts"] == 1
    with sessions() as db:
        row = db.get(Feedback, 1)
        for key in (
            "category",
            "urgency",
            "category_confidence",
            "urgency_confidence",
            "model_version",
        ):
            assert getattr(row, key) == saved[key]
    summary = api.get(base + "analytics/summary").json()
    assert summary["classifications_by_model_version"] == {saved["model_version"]: 1}
    assert summary["model_urgency_confidence"] == saved["urgency_confidence"]
    assert summary["average_category_confidence"] == saved["category_confidence"]
    assert summary["manual_review_required"] == int(saved["requires_manual_review"])
    api.patch(url + "/1/status", json={"status": "Resolved"})
    other = api.post(retry).json()
    assert other["classification_attempts"] == 2 and other["status"] == "Resolved"
    for k in ("created_at", "source", "text"):
        assert other[k] == saved[k]


def test_offline(monkeypatch, tmp_path, request):
    monkeypatch.setattr(settings, "ml_model_directory", tmp_path)
    api = request.getfixturevalue("api")
    assert api.get(base + "health/ml").status_code == 503
    assert api.get(base + "health/ready").status_code == 200
    assert api.get(base + "models/info").json() == {"available": False}
    saved = api.post(url, json=body).json()
    assert saved["classification_status"] == "Pending"
    assert saved["category"] is None and saved["classification_attempts"] == 0
    assert api.post(base + "predict", json={"text": body["text"]}).status_code == 503
    assert api.post(retry).status_code == api.post(batch).status_code == 503


def broken(*args):
    raise RuntimeError("sensitive")


def test_failure(api, monkeypatch, sessions):
    p = api.app.state.predictor
    with monkeypatch.context() as m:
        m.setattr(p.pipelines["category"], "predict_proba", broken)
        saved = api.post(url, json=body).json()
        assert saved["classification_status"] == "Failed" and saved["category"] is None
        assert saved["classification_attempts"] == 1
        assert "last_classification_error" not in saved
        assert (
            api.post(base + "predict", json={"text": body["text"]}).status_code == 500
        )
    ok = api.post(retry).json()
    with sessions() as db:
        assert db.get(Feedback, 1).last_classification_error is None
    monkeypatch.setattr(p.pipelines["urgency"], "predict_proba", broken)
    assert api.post(retry).status_code == 500
    after = api.get(url + "/1").json()
    assert after == ok | {
        "classification_attempts": 3,
        "updated_at": after["updated_at"],
    }


def test_batch(api, records):
    for n in [0, 51]:
        assert api.post(batch, json={"limit": n}).status_code == 422
    assert api.post(batch, json={"limit": 1}).json() == dict(
        processed=1, classified=1, failed=0, skipped=0
    )
    assert api.get(url + "/3").json()["classification_status"] == "Classified"
    assert api.post(batch, json={"include_failed": False}).json()["processed"] == 0
    assert api.post(batch).json()["classified"] == 1


def test_rollback(api, sessions):
    with sessions.begin() as db:
        db.execute(
            text(
                "CREATE TRIGGER reject BEFORE UPDATE OF category ON feedback "
                "BEGIN SELECT RAISE(ABORT,'error'); END"
            )
        )
    assert api.post(url, json=body).json()["classification_status"] == "Pending"
    assert api.get(url + "/1").json()["text"] == body["text"]


def test_overlap(api, records, monkeypatch):
    p = api.app.state.predictor
    predict = p.predict
    entered, release = Event(), Event()

    def slow(*args):
        entered.set()
        assert release.wait(10)
        return predict(*args)

    monkeypatch.setattr(p, "predict", slow)
    with ThreadPoolExecutor(1) as pool:
        pending = pool.submit(api.post, retry)
        try:
            assert entered.wait(5)
            assert api.post(retry).status_code == 409
        finally:
            release.set()
        assert pending.result().status_code == 200
