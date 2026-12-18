"""Database setup.

Locally we use a SQLite file. In production, set DATABASE_URL to the
Neon Postgres connection string and SQLModel/SQLAlchemy handles the rest.
"""

import os

from sqlmodel import Session, create_engine

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./gym.db")

# SQLite needs this flag because FastAPI may use the connection from
# a different thread than the one that created it.
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)


def get_session():
    """FastAPI dependency that yields a database session per request."""
    with Session(engine) as session:
        yield session
