"""Exercise migrations on temporary files, including a read-only local snapshot."""
import os
import sqlite3
import tempfile
from pathlib import Path

from alembic.config import Config

from alembic import command


def main():
    with tempfile.TemporaryDirectory() as tmp:
        target = Path(tmp) / "check.db"
        os.environ["DATABASE_URL"] = "sqlite:///" + target.as_posix()
        from app.db.session import engine

        assert Path(engine.url.database) == target
        cfg = Config("alembic.ini")
        command.upgrade(cfg, "2855df6d3af2")
        with engine.begin() as db:
            db.exec_driver_sql(
                "INSERT INTO feedback(text,source,created_at,updated_at) "
                "VALUES ('migration check','Web',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)"
            )
        command.upgrade(cfg, "head")
        command.check(cfg)
        with engine.connect() as db:
            assert db.exec_driver_sql("select text from feedback").scalar_one() == (
                "migration check"
            )
            assert db.exec_driver_sql("pragma foreign_keys").scalar() == 1
        engine.dispose()
        local = Path("data/feedbackflow.db")
        if local.exists():
            source = sqlite3.connect(local.resolve().as_uri() + "?mode=ro", uri=True)
            copy = sqlite3.connect(target)
            try:
                source.backup(copy)
                query = "select * from feedback order by id"
                before = copy.execute(query).fetchall()
                command.upgrade(cfg, "head")
                assert copy.execute(query).fetchall() == before
                assert copy.execute("pragma integrity_check").fetchone() == ("ok",)
                print("Snapshot verified:", len(before), "records")
            finally:
                source.close()
                copy.close()
                engine.dispose()


if __name__ == "__main__":
    main()
