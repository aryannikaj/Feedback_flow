from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator


class DateRange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    start_date: date | None = Field(
        None, description="Inclusive first UTC date (YYYY-MM-DD)"
    )
    end_date: date | None = Field(
        None, description="Inclusive last UTC date (YYYY-MM-DD)"
    )

    @model_validator(mode="after")
    def ordered(self) -> Self:
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("start_date must not exceed end_date")
        return self


class Pagination(DateRange):
    page: int = Field(1, ge=1, le=2147483647, description="One-based page number")
    page_size: int = Field(20, ge=1, le=100, description="Rows per page")
    sort_by: Literal["created_at", "updated_at", "urgency"] = Field(
        "created_at",
        description="Urgency descending puts urgent first. Nulls always last.",
    )
    sort_order: Literal["asc", "desc"] = Field("desc", description="Sort direction")
