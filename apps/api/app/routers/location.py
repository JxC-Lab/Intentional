"""L4 — hangout improvisé : partages de position et WebSocket (§8)."""
import uuid
from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, Response, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from app import models, schemas, security
from app.database import get_db
from app.deps import current_user
from app.errors import ApiError
from app.schemas import iso
from app.services import friends as friendships
from app.services import push
from app.services.location import Position, haversine_m, hub, round100

router = APIRouter(tags=["L4 — improvisé"])


def _active(db: Session):
    now = models.utcnow()
    return db.query(models.LocationShare).filter(models.LocationShare.stopped_at.is_(None), models.LocationShare.expires_at > now)


def _out(share: models.LocationShare) -> dict:
    return {"id": share.id, "recipient_ids": [r.recipient_id for r in share.recipients], "started_at": share.started_at, "expires_at": share.expires_at}


@router.post("/location/shares", response_model=schemas.LocationShareOut, status_code=201)
def start_share(body: schemas.ShareCreate, background: BackgroundTasks, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Partage ma position avec des ami·es acceptés, de 15 min à 4 h. Ils et elles reçoivent un push."""
    recipients = list(dict.fromkeys(body.recipient_ids))
    friends = friendships.accepted_ids(db, me.id)
    if any(r not in friends for r in recipients):
        raise ApiError(422, "not_a_friend", "On ne partage sa position qu'avec des ami·es")
    now = models.utcnow()
    share = models.LocationShare(user_id=me.id, started_at=now, expires_at=now + timedelta(minutes=body.duration_min))
    share.recipients = [models.LocationShareRecipient(recipient_id=r) for r in recipients]
    db.add(share)
    db.commit()
    background.add_task(push.notify, recipients, "Hangout improvisé", f"{me.display_name} partage sa position avec toi", {"share_id": str(share.id)})
    return _out(share)


@router.delete("/location/shares/{share_id}", status_code=204, response_class=Response)
def stop_share(share_id: uuid.UUID, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    share = db.get(models.LocationShare, share_id)
    if share is None or share.user_id != me.id:
        raise ApiError(404, "share_not_found", "Partage introuvable")
    if share.stopped_at is None:
        share.stopped_at = models.utcnow()
        db.commit()
    if _active(db).filter(models.LocationShare.user_id == me.id).count() == 0:
        hub.forget(me.id)  # plus aucun partage : la position est effacée tout de suite


class PositionIn(BaseModel):
    type: str = "position"
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    accuracy: float | None = None
    ts: str | None = None


def _update(share: models.LocationShare, sharer: models.User, a: Position, b: Position) -> dict:
    return {"share_id": str(share.id), "user": {"id": str(sharer.id), "display_name": sharer.display_name, "avatar_url": sharer.avatar_url},
            "distance_m": round100(haversine_m(a, b)), "place_name": None, "ts": iso(models.utcnow())}


@router.websocket("/ws/location")
async def location_socket(ws: WebSocket, token: str, db: Session = Depends(get_db)):
    """`wss://…/api/v1/ws/location?token=<access_token>`.

    J'envoie `{"type": "position", "lat", "lng"}` ; je reçois des `LocationUpdate` pour les partages
    dont je suis destinataire, et mes destinataires reçoivent ma distance. Il faut que les deux côtés
    aient envoyé une position pour qu'une distance existe."""
    try:
        user_id = security.decode_access_token(token)
    except ApiError:
        await ws.close(code=4401)
        return
    me = db.get(models.User, user_id)
    if me is None or me.deleted_at is not None:
        await ws.close(code=4401)
        return
    await ws.accept()
    await hub.join(me.id, ws)
    try:
        while True:
            try:
                msg = PositionIn.model_validate(await ws.receive_json())
            except (ValidationError, ValueError):
                continue
            db.expire_all()
            mine_shares = _active(db).filter(models.LocationShare.user_id == me.id).all()
            to_me = _active(db).join(models.LocationShareRecipient).filter(models.LocationShareRecipient.recipient_id == me.id).all()
            if not mine_shares and not to_me:
                continue  # aucune raison de garder ma position
            hub.set_position(me.id, msg.lat, msg.lng)
            mine = hub.position(me.id)
            for share in mine_shares:
                for r in share.recipients:
                    theirs = hub.position(r.recipient_id)
                    if theirs:
                        await hub.send(r.recipient_id, _update(share, me, mine, theirs))
            for share in to_me:
                sharer_pos = hub.position(share.user_id)
                if sharer_pos:
                    sharer = db.get(models.User, share.user_id)
                    await hub.send(me.id, _update(share, sharer, sharer_pos, mine))
    except WebSocketDisconnect:
        pass
    finally:
        await hub.leave(me.id, ws)

