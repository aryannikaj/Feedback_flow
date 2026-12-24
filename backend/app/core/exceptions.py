from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.core.logging import logger


class MissingFeedback(Exception):
    pass


class TrendRangeError(Exception):
    pass


def error(status, code, message):
    return JSONResponse(status_code=status, content={"code": code, "message": message})


def register_handlers(app: FastAPI):
    @app.exception_handler(MissingFeedback)
    async def missing(request, exc):
        return error(404, "FEEDBACK_NOT_FOUND", "Feedback record was not found.")

    @app.exception_handler(TrendRangeError)
    async def too_long(request, exc):
        return error(422, "INVALID_RANGE", "Trends support up to 3660 UTC days.")

    @app.exception_handler(RequestValidationError)
    async def invalid(request, exc):
        issue = exc.errors()[0]
        location = ".".join(map(str, issue["loc"]))
        return error(422, "VALIDATION_ERROR", f"{location}: {issue['msg']}")

    @app.exception_handler(SQLAlchemyError)
    @app.exception_handler(OSError)
    async def database(request, exc):
        logger.error("Database operation failed (%s)", type(exc).__name__)
        return error(503, "DATABASE_UNAVAILABLE", "Database temporarily unavailable.")

    @app.exception_handler(Exception)
    async def unexpected(request: Request, exc: Exception):
        logger.exception("Unexpected failure during %s", request.method)
        return error(500, "INTERNAL_ERROR", "Internal server error.")
