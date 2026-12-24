from fastapi import APIRouter, Depends, Response
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import logger
from app.db.session import get_db
from app.schemas.health import Database, Health, Readiness

router = APIRouter(prefix="/health", tags=["Health"])


def connected(db: Session) -> bool:
    try:
        return db.scalar(text("SELECT 1")) == 1
    except (SQLAlchemyError, OSError):
        db.rollback()
        logger.warning("SQLite connectivity check failed")
        return False


@router.get("")
def api_health() -> Health:
    return Health(version=settings.app_version)


@router.get("/database", responses={503: {"model": Database}})
def database_health(response: Response, db: Session = Depends(get_db)) -> Database:
    if connected(db):
        return Database(status="healthy", database="connected")
    response.status_code = 503
    return Database(status="unhealthy", database="disconnected")


@router.get("/ready", responses={503: {"model": Readiness}})
def readiness(response: Response, db: Session = Depends(get_db)) -> Readiness:
    if connected(db):
        return Readiness(status="ready")
    response.status_code = 503
    return Readiness(status="unavailable")
