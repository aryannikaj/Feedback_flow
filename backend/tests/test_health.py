from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import URL, text
from sqlalchemy.orm import sessionmaker

from app.db.session import build_engine, get_db
from app.main import app


@pytest.fixture
def client(tmp_path):
    path = tmp_path / "isolated.db"
    engine = build_engine(URL.create("sqlite", database=str(path)))
    sessions = sessionmaker(engine)

    def temporary_db():
        with sessions.begin() as db:
            yield db

    app.dependency_overrides[get_db] = temporary_db
    try:
        with TestClient(app) as http:
            yield http, path, engine
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def check(response, expected, code=200):
    assert response.status_code == code
    data = response.json()
    assert datetime.fromisoformat(data.pop("timestamp")).utcoffset() == timedelta()
    assert data == expected


def test_application(client):
    http, path, _ = client
    response = http.get("/")
    assert response.status_code == 200
    assert response.json() == {
        "name": "FeedbackFlow API",
        "version": "0.1.0",
        "status": "running",
        "documentation": "/docs",
    }
    check(
        http.get("/api/v1/health"),
        {"service": "feedbackflow-api", "status": "healthy", "version": "0.1.0"},
    )
    assert not path.exists()


def test_sqlite(client):
    http, path, engine = client
    check(
        http.get("/api/v1/health/database"),
        {"status": "healthy", "database": "connected"},
    )
    assert path.is_file()
    with engine.connect() as connection:
        assert connection.scalar(text("PRAGMA foreign_keys")) == 1
    check(http.get("/api/v1/health/ready"), {"status": "ready"})


def test_unavailable(client):
    http, path, _ = client
    path.mkdir()  # SQLite cannot open a directory as a database file.
    check(
        http.get("/api/v1/health/database"),
        {"status": "unhealthy", "database": "disconnected"},
        503,
    )
    check(http.get("/api/v1/health/ready"), {"status": "unavailable"}, 503)
    assert http.get("/api/v1/health").status_code == 200


@pytest.mark.parametrize(
    "origin,allowed",
    [
        ("http://localhost:5173", True),
        ("http://127.0.0.1:5173", True),
        ("https://example.org", False),
    ],
)
def test_cors(client, origin, allowed):
    response = client[0].get("/api/v1/health", headers={"Origin": origin})
    assert response.headers.get("access-control-allow-origin") == (
        origin if allowed else None
    )
