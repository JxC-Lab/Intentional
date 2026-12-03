import uuid

from sqlalchemy.orm import Session

from app import models


def accepted_ids(db: Session, user_id: uuid.UUID) -> set[uuid.UUID]:
    rows = db.query(models.Friendship.friend_id).filter(models.Friendship.user_id == user_id, models.Friendship.status == "accepted").all()
    return {r[0] for r in rows}


def are_friends(db: Session, a: uuid.UUID, b: uuid.UUID) -> bool:
    row = db.get(models.Friendship, (a, b))
    return row is not None and row.status == "accepted"
