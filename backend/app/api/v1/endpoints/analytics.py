from typing import Annotated

from fastapi import APIRouter, Query

from app.api.v1.dependencies import Repo
from app.schemas.analytics import AnalyticsResponse, Distribution, TrendQuery, Trends
from app.schemas.error import errors
from app.schemas.pagination import DateRange
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics"], responses=errors)
Dates = Annotated[DateRange, Query()]


@router.get("/summary")
def summary(filters: Dates, repo: Repo) -> AnalyticsResponse:
    """Count feedback by creation date. Resolution rate is percent of all matches."""
    return AnalyticsService(repo).summary(filters)


@router.get("/trends")
def trends(filters: Annotated[TrendQuery, Query()], repo: Repo) -> Trends:
    """UTC periods with zero-filled gaps. Inclusive range, maximum 3660 days."""
    return AnalyticsService(repo).trends(filters)


@router.get("/distribution")
def distribution(filters: Dates, repo: Repo) -> Distribution:
    """Category and urgency use classified totals. Status and source use all matches."""
    return AnalyticsService(repo).distribution(filters)
