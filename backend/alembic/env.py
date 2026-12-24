from alembic import context
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine
from app.models.feedback import Feedback  # noqa: F401

target_metadata = Base.metadata


def migrate(**options):
    context.configure(target_metadata=target_metadata, render_as_batch=True, **options)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    migrate(url=settings.url, literal_binds=True)
elif context.config.attributes.get("connection") is not None:
    migrate(connection=context.config.attributes["connection"])
else:
    with engine.connect() as connection:
        migrate(connection=connection)
