from datetime import timedelta

from app.core.enums import ClassificationStatus as State
from app.core.enums import FeedbackCategory as Category
from app.core.enums import FeedbackSource, ReviewStatus
from app.core.enums import FeedbackUrgency as Urgency
from app.core.exceptions import TrendRangeError
from app.models.feedback import Feedback
from app.repositories.feedback_repository import FeedbackRepository
from app.schemas.analytics import (
    AnalyticsResponse,
    Distribution,
    Period,
    Share,
    TrendQuery,
    Trends,
)
from app.schemas.pagination import DateRange


def percentage(n, total):
    return round(n * 100 / total, 2) if total else 0


def shares(labels, counts, total):
    return {
        k: Share(count=counts[k], percentage=percentage(counts[k], total))
        for k in labels
    }


def floor_period(d, unit):
    if unit == "month":
        return d.replace(day=1)
    if unit == "week":
        return d - timedelta(days=d.weekday())
    return d


class AnalyticsService:
    def __init__(self, repo: FeedbackRepository):
        self.repo = repo

    def summary(self, q: DateRange):
        r = self.repo.summary(q)
        return AnalyticsResponse(
            classified_feedback=r.urgent + r.normal,
            manual_review_required=r.review,
            classifications_by_model_version={
                version or "unknown": n
                for state, version, n in self.repo.grouped(
                    q, Feedback.classification_status, Feedback.model_version
                )
                if state == State.CLASSIFIED
            },
            average_category_confidence=r.cat_avg,
            model_category_confidence=r.model_cat_avg,
            model_urgency_confidence=r.model_urg_avg,
            average_urgency_confidence=r.urg_avg,
            total_feedback=r.total,
            urgent_feedback=r.urgent,
            normal_feedback=r.normal,
            pending_classification=r.pending,
            failed_classification=r.failed,
            bug_reports=r.bug_reports,
            feature_requests=r.feature_requests,
            general_praise=r.general_praise,
            new_feedback=r.new_feedback,
            in_review_feedback=r.in_review_feedback,
            resolved_feedback=r.resolved_feedback,
            unresolved_urgent_feedback=r.unresolved_urgent_feedback,
            resolution_rate=percentage(r.resolved_feedback, r.total),
        )

    def trends(self, q: TrendQuery):
        first, last = self.repo.bounds(q)
        start = q.start_date or (first and first.date())
        end = q.end_date or (last and last.date())
        if not start or not end:
            return Trends(items=[])
        if (end - start).days >= 3660:
            raise TrendRangeError()
        unit = q.granularity
        current = floor_period(start, unit)
        final = floor_period(end, unit)
        counts = {r["period"]: Period.model_validate(r) for r in self.repo.periods(q)}
        items = []
        while True:
            items.append(counts.get(current.isoformat(), Period(period=current)))
            if current == final:
                break
            days = {"day": 1, "week": 7, "month": 32}[unit]
            current = floor_period(current + timedelta(days=days), unit)
        return Trends(items=items)

    def distribution(self, q: DateRange):
        matrix = {c: dict.fromkeys(Urgency, 0) for c in Category}
        states = dict.fromkeys(State, 0)
        for state, category, urgency, n in self.repo.grouped(
            q, Feedback.classification_status, Feedback.category, Feedback.urgency
        ):
            states[state] += n
            if state == State.CLASSIFIED:
                matrix[category][urgency] = n
        classified = states[State.CLASSIFIED]
        total = sum(states.values())
        categories = {c: sum(matrix[c].values()) for c in Category}
        urgencies = {u: sum(row[u] for row in matrix.values()) for u in Urgency}

        def all_shares(labels, column):
            counts = dict.fromkeys(labels, 0)
            counts.update(self.repo.grouped(q, column))
            return shares(labels, counts, total)

        return Distribution(
            classified=classified,
            pending=states[State.PENDING],
            failed=states[State.FAILED],
            category_vs_urgency=matrix,
            category=shares(Category, categories, classified),
            urgency=shares(Urgency, urgencies, classified),
            status=all_shares(ReviewStatus, Feedback.status),
            source=all_shares(FeedbackSource, Feedback.source),
        )
