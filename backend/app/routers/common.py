from fastapi import HTTPException
from sqlmodel import Session, SQLModel


def get_or_404[T: SQLModel](session: Session, model: type[T], id: int) -> T:
    row = session.get(model, id)
    if row is None:
        raise HTTPException(404, f"{model.__name__} {id} not found")
    return row
