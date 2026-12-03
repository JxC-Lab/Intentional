"""Agenda (routes proposées par le design v2) : disponibilités générales, libre / occupé des ami·es,
aperçu du matching pendant la création d'un hangout."""
import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app import matching, models, schemas
from app.database import get_db
from app.deps import current_user
from app.errors import ApiError
from app.routers.hangouts import availability_of, check_invitees
from app.schemas import to_utc
from app.services import friends as friendships

router = APIRouter(tags=["Agenda (proposé)"])
MAX_RANGE = timedelta(days=31)


def _range(start: datetime, end: datetime) -> tuple[datetime, datetime]:
    start, end = to_utc(start), to_utc(end)
    if start >= end or end - start > MAX_RANGE:
        raise ApiError(422, "invalid_range", "Période invalide (31 jours au plus)")
    return start, end


def _out(slots: list[matching.Interval]) -> list[dict]:
    return [{"slot_start": s, "slot_end": e} for s, e in matching._merge(slots)]


@router.get("/me/availability", response_model=list[schemas.AvailabilityOut])
def get_my_availability(from_: datetime = Query(alias="from"), to: datetime = Query(), db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    start, end = _range(from_, to)
    return _out(availability_of(db, me.id, None, start, end))


@router.put("/me/availability", status_code=204, response_class=Response)
def put_my_availability(body: schemas.WeekAvailability, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Remplace tout ce qui était dans [from, to[ ; ce qui déborde de la période est conservé."""
    start, end = body.from_, body.to
    overlapping = db.query(models.Availability).filter(
        models.Availability.user_id == me.id, models.Availability.hangout_id.is_(None),
        models.Availability.slot_end > start, models.Availability.slot_start < end,
    ).all()
    kept: list[matching.Interval] = []
    for a in overlapping:
        if a.slot_start < start:
            kept.append((a.slot_start, start))
        if a.slot_end > end:
            kept.append((end, a.slot_end))
        db.delete(a)
    for s, e in matching._merge(kept + [(x.slot_start, x.slot_end) for x in body.slots]):
        db.add(models.Availability(user_id=me.id, hangout_id=None, slot_start=s, slot_end=e))
    db.commit()


@router.get("/friends/availability", response_model=dict[uuid.UUID, list[schemas.AvailabilityOut]])
def get_friends_availability(ids: str = Query(description="Identifiants séparés par des virgules (15 au plus)"),
                             from_: datetime = Query(alias="from"), to: datetime = Query(),
                             db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Libre / occupé uniquement, et uniquement pour des ami·es accepté·es : les autres
    identifiants sont ignorés."""
    start, end = _range(from_, to)
    try:
        wanted = list(dict.fromkeys(uuid.UUID(x) for x in ids.split(",") if x.strip()))
    except ValueError:
        raise ApiError(422, "invalid_ids", "Identifiants invalides")
    if len(wanted) > 15:
        raise ApiError(422, "too_many_ids", "15 ami·es au plus")
    friends = friendships.accepted_ids(db, me.id)
    return {uid: _out(availability_of(db, uid, None, start, end)) for uid in wanted if uid in friends}


@router.post("/matching/preview", response_model=schemas.MatchingResult, tags=["L2 — hangouts et matching"])
def preview(body: schemas.MatchingPreview, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Créneau commun calculé sur les disponibilités générales, pendant la saisie du formulaire."""
    invitees = check_invitees(db, me, body.invitee_ids)
    start = max(body.search_from, models.utcnow())
    data = {}
    for uid in [me.id, *(u.id for u in invitees)]:
        slots = availability_of(db, uid, None, start, body.search_to)
        if slots:
            data[uid] = slots
    expected = 1 + len(invitees)
    r = matching.match(data, body.duration_min) if data else matching.MatchResult([], [], False)
    return {"slots": [{"start": s, "end": e} for s, e in r.slots], "participant_ids": r.participant_ids,
            "complete": r.complete and len(r.participant_ids) == expected}
