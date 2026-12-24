import numpy as np

from app.core.enums import FeedbackCategory, FeedbackUrgency


def test_predict(api):
    url = "/api/v1/predict"
    assert api.post(url, json={"text": "   "}).status_code == 422
    p = api.post(url, json={"text": "The payment failed after debit."}).json()
    assert p["category"] in FeedbackCategory and p["urgency"] in FeedbackUrgency
    for k in ("category_confidence", "urgency_confidence"):
        assert 0 <= p[k] <= 1
    assert api.get("/api/v1/feedback").json()["total"] == 0


def test_cutoff(api, monkeypatch):
    class Ordered:
        classes_ = np.array(["Urgent", "Normal"])

        def predict_proba(self, x):
            return [[0.2, 0.8]]

    p = api.app.state.predictor
    monkeypatch.setitem(p.pipelines, "urgency", Ordered())
    monkeypatch.setattr(p.info, "urgency_threshold", 0.2)
    assert (out := p.predict("hello")).urgency == "Urgent"
    assert out.requires_manual_review and out.urgency_confidence == 0.2
    monkeypatch.setattr(p.info, "urgency_threshold", 0.21)
    assert p.predict("hello").urgency_confidence == 0.8
