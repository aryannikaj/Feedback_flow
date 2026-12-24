from datetime import datetime, time

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.core.enums import ClassificationStatus as State
from app.core.enums import FeedbackCategory as Category
from app.core.enums import FeedbackUrgency as Urgency
from app.core.enums import ReviewStatus as Status
from app.models.feedback import Feedback as F
from app.schemas.analytics import TrendQuery
from app.schemas.feedback import FeedbackFilters
from app.schemas.pagination import DateRange


def dates(q: DateRange):
    clauses = []
    if q.start_date:
        clauses.append(F.created_at >= datetime.combine(q.start_date, time.min))
    if q.end_date:
        clauses.append(F.created_at <= datetime.combine(q.end_date, time.max))
    return clauses


def conditions(q: FeedbackFilters):
    clauses = dates(q)
    for key in ("category", "urgency", "status", "classification_status", "source"):
        value = getattr(q, key)
        if value is not None:
            clauses.append(getattr(F, key) == value)
    if q.unresolved_only:
        clauses.append(F.status != Status.RESOLVED)
    term = (q.search or "").strip()
    if term:
        match = func.instr(func.casefold(F.text), term.casefold()) > 0
        if term.isdecimal() and len(term) <= 19 and int(term) <= 2**63 - 1:
            match = or_(match, F.id == int(term))
        clauses.append(match)
    return clauses


def count_if(condition):
    return func.count().filter(condition)


def measures():
    return (
        func.count().label("total"),
        count_if(F.urgency == Urgency.URGENT).label("urgent"),
        count_if(F.urgency == Urgency.NORMAL).label("normal"),
        count_if(F.classification_status == State.PENDING).label("pending"),
        count_if(F.classification_status == State.FAILED).label("failed"),
    )


class FeedbackRepository:
    def __init__(self, session: Session):
        self.db = session

    def insert(self, row: F) -> F:
        self.db.add(row)
        self.db.flush()
        return row

    def get(self, record_id: int) -> F | None:
        return self.db.get(F, record_id)

    def set_status(self, row: F, status: Status) -> F:
        row.status = status
        self.db.flush()
        return row

    def page(self, q: FeedbackFilters):
        clauses = conditions(q)
        total = self.db.scalar(select(func.count()).select_from(F).where(*clauses))
        if q.sort_by == "urgency":
            key = case(
                (F.urgency == Urgency.URGENT, 1), (F.urgency == Urgency.NORMAL, 0)
            )
        else:
            key = getattr(F, q.sort_by)
        direction = key.desc() if q.sort_order == "desc" else key.asc()
        stmt = (
            select(F)
            .where(*clauses)
            .order_by(
                *([F.status == Status.RESOLVED] if q.unresolved_first else []),
                direction.nulls_last(),
                F.id.desc(),
            )
            .offset((q.page - 1) * q.page_size)
            .limit(q.page_size)
        )
        return self.db.scalars(stmt).all(), total

    def summary(self, q: DateRange):
        stmt = select(
            *measures(),
            count_if(F.requires_manual_review).label("review"),
            func.avg(F.category_confidence)
            .filter(F.classification_status == State.CLASSIFIED)
            .label("cat_avg"),
            func.avg(F.urgency_confidence)
            .filter(F.classification_status == State.CLASSIFIED)
            .label("urg_avg"),
            func.avg(F.category_confidence)
            .filter(
                F.classification_status == State.CLASSIFIED,
                F.model_version.is_not(None),
            )
            .label("model_cat_avg"),
            func.avg(F.urgency_confidence)
            .filter(
                F.classification_status == State.CLASSIFIED,
                F.model_version.is_not(None),
            )
            .label("model_urg_avg"),
            count_if(F.category == Category.BUG).label("bug_reports"),
            count_if(F.category == Category.FEATURE).label("feature_requests"),
            count_if(F.category == Category.PRAISE).label("general_praise"),
            count_if(F.status == Status.NEW).label("new_feedback"),
            count_if(F.status == Status.REVIEW).label("in_review_feedback"),
            count_if(F.status == Status.RESOLVED).label("resolved_feedback"),
            count_if(
                (F.urgency == Urgency.URGENT) & (F.status != Status.RESOLVED)
            ).label("unresolved_urgent_feedback"),
        ).where(*dates(q))
        return self.db.execute(stmt).one()

    def grouped(self, q: DateRange, *columns):
        stmt = select(*columns, func.count()).where(*dates(q)).group_by(*columns)
        return self.db.execute(stmt).all()

    def bounds(self, q: DateRange):
        return self.db.execute(
            select(func.min(F.created_at), func.max(F.created_at)).where(*dates(q))
        ).one()

    def periods(self, q: TrendQuery):
        # Truncate the timestamp before SQLite date arithmetic to avoid ms rounding.
        day = func.substr(F.created_at, 1, 10)
        period = day
        if q.granularity == "month":
            period = func.substr(day, 1, 7) + "-01"
        elif q.granularity == "week":
            period = func.date(day, "-6 days", "weekday 1")
        stmt = (
            select(
                period.label("period"),
                *measures(),
                count_if(F.category == Category.BUG).label("bugs"),
                count_if(F.status == Status.RESOLVED).label("resolved"),
            )
            .where(*dates(q))
            .group_by(period)
        )
        return self.db.execute(stmt).mappings().all()
