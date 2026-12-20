from typing import Annotated

from fastapi import APIRouter, Query
from sqlmodel import col, select

from app.db import SessionDep
from app.models import BodyMeasurement, BodySite, BodyWeight
from app.routers.common import get_or_404
from app.schemas import (
    BodyWeightCreate,
    BodyWeightRead,
    MeasurementCreate,
    MeasurementRead,
)

router = APIRouter(prefix="/body", tags=["body"])

Limit = Annotated[int, Query(ge=1, le=1000)]


@router.get("/weights", response_model=list[BodyWeightRead])
def list_body_weights(session: SessionDep, limit: Limit = 100):
    newest_first = (col(BodyWeight.measured_on).desc(), col(BodyWeight.id).desc())
    return session.exec(select(BodyWeight).order_by(*newest_first).limit(limit)).all()


@router.post("/weights", response_model=BodyWeightRead, status_code=201)
def log_body_weight(data: BodyWeightCreate, session: SessionDep):
    entry = BodyWeight.model_validate(data)
    session.add(entry)
    session.commit()
    session.refresh(entry)
    return entry


@router.delete("/weights/{entry_id}", status_code=204)
def delete_body_weight(entry_id: int, session: SessionDep):
    session.delete(get_or_404(session, BodyWeight, entry_id))
    session.commit()


@router.get("/measurements", response_model=list[MeasurementRead])
def list_measurements(
    session: SessionDep, site: BodySite | None = None, limit: Limit = 200
):
    newest_first = (
        col(BodyMeasurement.measured_on).desc(),
        col(BodyMeasurement.id).desc(),
    )
    query = select(BodyMeasurement).order_by(*newest_first).limit(limit)
    if site is not None:
        query = query.where(BodyMeasurement.site == site)
    return session.exec(query).all()


@router.post("/measurements", response_model=list[MeasurementRead], status_code=201)
def log_measurements(data: list[MeasurementCreate], session: SessionDep):
    # Takes a list because you usually measure several sites in one go. One
    # commit means they all save or none do, so retrying can't create duplicates.
    entries = [BodyMeasurement.model_validate(item) for item in data]
    session.add_all(entries)
    session.commit()
    for entry in entries:
        session.refresh(entry)
    return entries


@router.delete("/measurements/{entry_id}", status_code=204)
def delete_measurement(entry_id: int, session: SessionDep):
    session.delete(get_or_404(session, BodyMeasurement, entry_id))
    session.commit()
