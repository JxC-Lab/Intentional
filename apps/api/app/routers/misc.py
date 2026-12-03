"""L5 — appareils (push), L6 — déblocage #Ensemble, L7 — évènements à proximité."""
import math
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session, selectinload

from app import config, models, rate_limit, schemas, serialize
from app.database import get_db
from app.deps import current_user
from app.errors import ApiError
from app.schemas import to_utc
from app.security import sha256

router = APIRouter()


# ---------- L5 ----------

@router.post("/devices", status_code=204, response_class=Response, tags=["L5 — notifications"])
def register_device(body: schemas.DeviceIn, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Enregistre (ou réattribue) un jeton push. Un même téléphone ne notifie qu'un compte."""
    row = db.get(models.DeviceToken, body.token)
    if row is None:
        db.add(models.DeviceToken(token=body.token, user_id=me.id, platform=body.platform))
    else:
        row.user_id, row.platform, row.updated_at = me.id, body.platform, models.utcnow()
    db.commit()


# ---------- L6 ----------

@router.post("/purchases/verify", response_model=schemas.Me, tags=["L6 — #Ensemble"])
def verify_purchase(body: schemas.PurchaseVerify, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Débloque #Ensemble.

    - `physical_code` : code imprimé dans la version physique (`ENSEMBLE_CODES`), utilisable une fois.
    - `store_receipt` : la vérification serveur des reçus App Store / Google Play demande des
      identifiants de magasin ; tant qu'ils ne sont pas configurés, la route répond 501.
    """
    rate_limit.check(f"purchases:{me.id}", limit=10, window_s=3600)
    if me.ensemble_unlocked:
        return serialize.me(me)
    if body.kind == "store_receipt":
        raise ApiError(501, "store_verification_unavailable", "La vérification des achats intégrés n'est pas encore configurée")
    code = body.value.strip().upper()
    if code not in config.ENSEMBLE_CODES:
        raise ApiError(422, "invalid_code", "Code non reconnu")
    ref = f"physical:{sha256(code)[:40]}"
    if db.query(models.Purchase).filter(models.Purchase.provider_ref == ref).first():
        raise ApiError(409, "code_already_used", "Ce code a déjà été utilisé")
    db.add(models.Purchase(user_id=me.id, product="ensemble_physical", amount_cents=None, provider_ref=ref))
    me.ensemble_unlocked = True
    db.commit()
    return serialize.me(me)


# ---------- L7 ----------

def _distance_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    return 2 * 6_371_000 * math.asin(math.sqrt(h))


def _event(e: models.Event, joined: set[uuid.UUID]) -> dict:
    return {
        "id": e.id, "organizer": serialize.public_user(e.organizer), "title": e.title, "description": e.description,
        "city": e.city, "place_name": e.place_name, "starts_at": e.starts_at, "ends_at": e.ends_at, "capacity": e.capacity,
        "is_paid": e.is_paid, "is_public": e.is_public, "image_url": e.image_url, "joined": e.id in joined,
    }


def _joined(db: Session, me: models.User, ids: list[uuid.UUID]) -> set[uuid.UUID]:
    if not ids:
        return set()
    return {r[0] for r in db.query(models.EventAttendee.event_id).filter(models.EventAttendee.user_id == me.id, models.EventAttendee.event_id.in_(ids))}


@router.get("/events", response_model=list[schemas.EventItem], tags=["L7 — évènements"])
def list_events(lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180), radius: int = Query(ge=1, le=100_000),
                from_: Optional[datetime] = Query(None, alias="from"), db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Évènements publics dans un rayon (mètres), à partir de `from` (maintenant par défaut), par date."""
    start = to_utc(from_) if from_ else models.utcnow()
    dlat = radius / 111_320
    dlng = radius / (111_320 * max(math.cos(math.radians(lat)), 0.01))
    candidates = (
        db.query(models.Event)
        .options(selectinload(models.Event.organizer))
        .filter(models.Event.is_public.is_(True), models.Event.lat.between(lat - dlat, lat + dlat), models.Event.lng.between(lng - dlng, lng + dlng))
        .filter((models.Event.ends_at >= start) | (models.Event.starts_at >= start))
        .order_by(models.Event.starts_at)
        .limit(500)
        .all()
    )
    events = [e for e in candidates if _distance_m(lat, lng, e.lat, e.lng) <= radius][:100]
    joined = _joined(db, me, [e.id for e in events])
    return [_event(e, joined) for e in events]


@router.post("/events/{event_id}/join", response_model=schemas.EventItem, tags=["L7 — évènements"])
def join_event(event_id: uuid.UUID, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Rejoindre ; un second appel me désinscrit (comme dans les maquettes). 409 si complet."""
    e = db.query(models.Event).options(selectinload(models.Event.organizer)).filter(models.Event.id == event_id).first()
    if e is None or (not e.is_public and e.organizer_id != me.id):
        raise ApiError(404, "event_not_found", "Évènement introuvable")
    row = db.get(models.EventAttendee, (e.id, me.id))
    if row is not None:
        db.delete(row)
    else:
        if e.capacity is not None and db.query(models.EventAttendee).filter(models.EventAttendee.event_id == e.id).count() >= e.capacity:
            raise ApiError(409, "event_full", "Cet évènement est complet")
        db.add(models.EventAttendee(event_id=e.id, user_id=me.id))
    db.commit()
    return _event(e, _joined(db, me, [e.id]))
