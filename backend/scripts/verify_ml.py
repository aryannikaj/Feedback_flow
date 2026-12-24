"""Run with python -m scripts.verify_ml in a fresh process."""

import os
import socket
import sqlite3
import tempfile
import threading
import time
from contextlib import closing
from pathlib import Path

import httpx
import uvicorn
from alembic.config import Config

from alembic import command

examples = [
    "Money was deducted but the payment failed.",
    "The icon next to settings is slightly crooked.",
    "Could you add a way to schedule reports?",
    "Love how fast the new inbox feels!",
]


def exercise(client, path):
    def call(method, url, **kwargs):
        return client.request(method, url, **kwargs).raise_for_status().json()

    print(call("GET", "health/ml"), call("GET", "models/info"))
    with closing(sqlite3.connect(path)) as db:
        db.execute(
            "INSERT INTO feedback(text,source,created_at,updated_at) "
            "VALUES ('My account is locked','Web',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)"
        )
        db.commit()
        for msg in examples:
            data = call("POST", "feedback", json={"text": msg, "source": "Web"})
            assert data["classification_status"] == "Classified"
            print(data)
            fields = (
                "category,urgency,category_confidence,urgency_confidence,model_version"
            )
            persisted = db.execute(
                f"SELECT {fields} FROM feedback WHERE id=?", (data["id"],)
            ).fetchone()
            assert persisted == tuple(data[k] for k in fields.split(","))
        assert call("GET", "feedback")["total"] == 5
        urgent = call("GET", "feedback?urgency=Urgent")
        assert urgent["total"] > 0 and all(
            x["urgency"] == "Urgent" for x in urgent["items"]
        )
        assert call("POST", "predict", json={"text": examples[-1]})["model_version"]
        assert call("POST", "feedback/2/reclassify")["classification_attempts"] == 2
        print(batch := call("POST", "feedback/classify-pending", json={"limit": 1}))
        assert batch["classified"] == 1
        print(summary := call("GET", "analytics/summary"))
        assert summary["classified_feedback"] == summary["total_feedback"] == 5


def main():
    with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
        path = Path(tmp) / "verify.db"
        os.environ["DATABASE_URL"] = "sqlite:///" + path.as_posix()
        from app.db.session import engine
        from app.main import app

        assert Path(engine.url.database) == path
        command.upgrade(Config("alembic.ini"), "head")
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(app, access_log=False))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]})
        thread.start()
        try:
            for _ in range(600):
                if server.started:
                    break
                time.sleep(0.1)
            with httpx.Client(
                base_url=f"http://127.0.0.1:{sock.getsockname()[1]}/api/v1/",
                trust_env=False,
            ) as client:
                exercise(client, path)
        finally:
            server.should_exit = True
            thread.join()
            engine.dispose()


if __name__ == "__main__":
    main()
