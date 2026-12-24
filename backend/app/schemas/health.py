from datetime import UTC, datetime
from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field


class Info(BaseModel):
    name: str
    version: str
    status: Literal["running"] = "running"
    documentation: str = "/docs"


class Check(BaseModel):
    timestamp: AwareDatetime = Field(default_factory=lambda: datetime.now(UTC))


class Health(Check):
    status: Literal["healthy"] = "healthy"
    service: str = "feedbackflow-api"
    version: str


class Database(Check):
    status: Literal["healthy", "unhealthy"]
    database: Literal["connected", "disconnected"]


class Readiness(Check):
    status: Literal["ready", "unavailable"]
