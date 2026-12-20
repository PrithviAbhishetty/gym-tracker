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


def add_missing_columns(engine: Engine) -> None:
    """Add columns that are newer than an existing local database.

    A stopgap for SQLite only, because create_all never changes a table that
    already exists. Alembic migrations replace this before we deploy.
    """
    if engine.dialect.name != "sqlite":
        return
    columns = {c["name"] for c in inspect(engine).get_columns("usersettings")}
    if "default_rest_seconds" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE usersettings "
                    "ADD COLUMN default_rest_seconds INTEGER NOT NULL DEFAULT 120"
                )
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


def get_session():
    """FastAPI dependency that yields a database session per request."""
    with Session(engine) as session:
        yield session


# Routes take `session: SessionDep` and FastAPI supplies the session.
SessionDep = Annotated[Session, Depends(get_session)]
