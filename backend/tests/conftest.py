from datetime import datetime

import pytest
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import URL
from sqlalchemy.orm import sessionmaker

from alembic import command
from app.core.config import ROOT
from app.db.session import build_engine, get_db
from app.main import app
from app.models.feedback import Feedback


@pytest.fixture
def sessions(tmp_path):
    engine = build_engine(URL.create("sqlite", database=str(tmp_path / "feedback.db")))
    config = Config(str(ROOT / "alembic.ini"))
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "head")
    try:
        yield sessionmaker(engine)
    finally:
        engine.dispose()


@pytest.fixture
def api(sessions):
    def temporary():
        with sessions(expire_on_commit=False) as db:
            yield db
            db.commit()

    app.dependency_overrides[get_db] = temporary
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.pop(get_db)


@pytest.fixture
def records(sessions):
    with sessions.begin() as db:
        for i, (day, category, urgency, status, state) in enumerate(
            [
                ("2026-11-30", "Bug Report", "Urgent", "New", "Classified"),
                ("2026-12-02", "General Praise", "Normal", "Resolved", "Classified"),
                ("2026-12-02", None, None, "In Review", "Pending"),
                ("2026-12-07", None, None, "New", "Failed"),
            ]
        ):
            stamp = datetime.fromisoformat(day + "T23:59:59.999999")
            db.add(
                Feedback(
                    text=["Payment failed", "Wonderful app", "My café", "Login broken"][
                        i
                    ],
                    source="Web" if i < 2 else "Email",
                    created_at=stamp,
                    updated_at=stamp,
                    status=status,
                    category=category,
                    urgency=urgency,
                    classification_status=state,
                    category_confidence=0.97 if category else None,
                    urgency_confidence=0.84 if urgency else None,
                )
            )
