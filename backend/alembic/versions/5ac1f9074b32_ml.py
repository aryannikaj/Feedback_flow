"""Add prediction provenance and an expiring classification claim."""

from alembic import op

revision = "5ac1f9074b32"
down_revision = "2855df6d3af2"

# SQLite supports inline checks when adding columns. Preserve rows and indexes.
columns = {
    "model_version": "VARCHAR(64)",
    "classified_at": "DATETIME",
    "requires_manual_review": (
        "BOOLEAN NOT NULL DEFAULT 0 CONSTRAINT valid_review "
        "CHECK (requires_manual_review IN (0,1))"
    ),
    "classification_attempts": (
        "INTEGER NOT NULL DEFAULT 0 CONSTRAINT valid_attempts "
        "CHECK (classification_attempts >= 0)"
    ),
    "last_classification_error": "VARCHAR(160)",
    "classification_claim": "DATETIME",
}


def upgrade():
    for name, definition in columns.items():
        op.execute(f"ALTER TABLE feedback ADD COLUMN {name} {definition}")


def downgrade():
    for name in reversed(columns):
        op.drop_column("feedback", name)
