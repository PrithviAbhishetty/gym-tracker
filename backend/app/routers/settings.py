from fastapi import APIRouter
from sqlmodel import select

from app.db import SessionDep
from app.models import UserSettings
from app.schemas import Settings

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("", response_model=Settings)
def read_settings(session: SessionDep):
    # A new database has no settings row yet, so fall back to the defaults.
    return session.exec(select(UserSettings)).first() or UserSettings()


@router.patch("", response_model=Settings)
def update_settings(changes: Settings, session: SessionDep):
    settings = session.exec(select(UserSettings)).first() or UserSettings()
    settings.preferred_unit = changes.preferred_unit
    session.add(settings)
    session.commit()
    session.refresh(settings)
    return settings
