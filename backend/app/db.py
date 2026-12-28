"""Database setup.

Locally we use a SQLite file. In production, set DATABASE_URL to the
Neon Postgres connection string and SQLModel/SQLAlchemy handles the rest.
"""

import os
import sqlite3
from typing import Annotated

from fastapi import Depends
from sqlalchemy import event, inspect, text
from sqlalchemy.engine import Engine
from sqlmodel import Session, SQLModel, create_engine

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./gym.db")

# SQLite needs this flag because FastAPI may use the connection from
# a different thread than the one that created it.
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)


@event.listens_for(Engine, "connect")
def enforce_foreign_keys(connection, _record) -> None:
    # SQLite ignores foreign keys unless asked. Postgres always enforces them,
    # so turning this on means mistakes show up locally, not in production.
    if isinstance(connection, sqlite3.Connection):
        connection.execute("PRAGMA foreign_keys=ON")


# (table, column, SQL type) for columns added after the first release.
NEW_COLUMNS = [
    ("usersettings", "default_rest_seconds", "INTEGER NOT NULL DEFAULT 120"),
    # Older sets keep NULL: nobody knows when they were logged.
    ("workoutset", "logged_at", "DATETIME"),
    # The exercise guide.
    ("exercise", "difficulty", "VARCHAR"),
    ("exercise", "primary_muscles", "JSON NOT NULL DEFAULT '[]'"),
    ("exercise", "secondary_muscles", "JSON NOT NULL DEFAULT '[]'"),
    ("exercise", "equipment_list", "JSON NOT NULL DEFAULT '[]'"),
    ("exercise", "how_to", "VARCHAR"),
    ("exercise", "form_tips", "JSON NOT NULL DEFAULT '[]'"),
    ("exercise", "common_mistakes", "JSON NOT NULL DEFAULT '[]'"),
    ("exercise", "injury_risks", "JSON NOT NULL DEFAULT '[]'"),
    # Sync marks the library's own exercises as not custom.
    ("exercise", "is_custom", "BOOLEAN NOT NULL DEFAULT 1"),
]


def add_missing_columns(engine: Engine) -> None:
    """Add columns that are newer than an existing local database.

    A stopgap for SQLite only, because create_all never changes a table that
    already exists. Alembic migrations replace this before we deploy.
    """
    if engine.dialect.name != "sqlite":
        return
    inspector = inspect(engine)
    for table, column, sql_type in NEW_COLUMNS:
        if not inspector.has_table(table):
            continue
        if column not in {c["name"] for c in inspector.get_columns(table)}:
            with engine.begin() as connection:
                connection.execute(
                    text(f"ALTER TABLE {table} ADD COLUMN {column} {sql_type}")
                )


def create_db_and_tables() -> None:
    """Create any missing tables.

    create_all only adds tables that don't exist; it never alters existing
    ones. Before deploying to Neon we'll switch to Alembic migrations so
    schema changes can be applied without losing data.
    """
    import app.models  # noqa: F401  (registers the tables on SQLModel.metadata)

    SQLModel.metadata.create_all(engine)
    add_missing_columns(engine)

    from app.library import sync_library

    with Session(engine) as session:
        sync_library(session)


def get_session():
    """FastAPI dependency that yields a database session per request."""
    with Session(engine) as session:
        yield session


# Routes take `session: SessionDep` and FastAPI supplies the session.
SessionDep = Annotated[Session, Depends(get_session)]
