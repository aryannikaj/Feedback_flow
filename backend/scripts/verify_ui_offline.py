"""Start an isolated model-free server for the frontend outage test."""

import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import uvicorn
from alembic.config import Config

from alembic import command


def main():
    with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
        path = Path(tmp) / "feedback.db"
        os.environ["DATABASE_URL"] = "sqlite:///" + path.as_posix()
        live = "--live" in sys.argv
        if not live:
            os.environ["ML_MODEL_DIRECTORY"] = str(Path(tmp) / "missing")
        from app.db.session import engine
        from app.main import app

        assert Path(engine.url.database) == path
        command.upgrade(Config("alembic.ini"), "head")
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(app, access_log=False))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]})
        thread.start()
        try:
            for _ in range(300):
                if server.started:
                    break
                time.sleep(0.05)
            assert server.started
            if live:
                from app.db.session import SessionLocal
                from scripts.seed_feedback import seed

                assert app.state.predictor
                with SessionLocal.begin() as db:
                    seed(db)
                subprocess.run(
                    ["node", "tests/live.mjs", str(sock.getsockname()[1])],
                    cwd="../frontend",
                    check=True,
                )
                return
            assert app.state.predictor is None
            subprocess.run(
                ["node", "tests/offline.mjs", str(sock.getsockname()[1])],
                cwd="../frontend",
                check=True,
            )
            from app.core.config import ROOT, settings
            from app.ml.model_loader import load_predictor

            settings.ml_model_directory = ROOT.parent / "ml/models"
            app.state.predictor = load_predictor()
            subprocess.run(
                ["node", "tests/offline.mjs", str(sock.getsockname()[1]), "recover"],
                cwd="../frontend",
                check=True,
            )
        finally:
            server.should_exit = True
            thread.join()
            engine.dispose()


if __name__ == "__main__":
    main()
