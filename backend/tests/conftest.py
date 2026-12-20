import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.db import get_session
from app.main import app
from app.models import Exercise, ExerciseKind


@pytest.fixture
def session():
    # A fresh in-memory database per test, so tests never touch gym.db.
    # StaticPool shares one connection; each new one would be an empty database.
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


@pytest.fixture
def client(session):
    # Make the API use the test database instead of the real one.
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def bench(session) -> int:
    return add_exercise(session, "Bench Press", ExerciseKind.STRENGTH)


@pytest.fixture
def run(session) -> int:
    return add_exercise(session, "Treadmill Run", ExerciseKind.CARDIO)


def add_exercise(session, name, kind) -> int:
    exercise = Exercise(name=name, kind=kind)
    session.add(exercise)
    session.commit()
    return exercise.id
