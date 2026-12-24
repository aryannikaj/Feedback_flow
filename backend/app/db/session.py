from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.core.config import settings


def build_engine(url):
    engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 3})

    @event.listens_for(engine, "do_connect")
    def ensure_directory(*args):
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)

    @event.listens_for(engine, "connect")
    def enable_keys(connection, _):
        connection.create_function("casefold", 1, str.casefold, deterministic=True)
        connection.execute("PRAGMA foreign_keys=ON")

    return engine


engine = build_engine(settings.url)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def get_db():
    with SessionLocal() as session:
        yield session
        session.commit()
