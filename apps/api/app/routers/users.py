"""L1 — profil et droits RGPD (§10)."""
from fastapi import APIRouter, Depends, Response
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app import models, schemas, security, serialize
from app.database import get_db
from app.deps import current_user
from app.schemas import iso

router = APIRouter(prefix="/users", tags=["L1 — comptes et ami·es"])


@router.get("/me", response_model=schemas.Me)
def get_me(user: models.User = Depends(current_user)):
    return serialize.me(user)


@router.patch("/me", response_model=schemas.Me)
def patch_me(body: schemas.MePatch, db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    for field in body.model_fields_set:
        setattr(user, field, getattr(body, field))
    db.commit()
    return serialize.me(user)


@router.delete("/me", status_code=204, response_class=Response)
def delete_me(db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    """Suppression logique : le compte est inaccessible tout de suite, les sessions sont révoquées,
    et `scripts/purge_deleted.py` efface les données au bout de 30 jours."""
    user.deleted_at = models.utcnow()
    security.revoke_all(db, user.id)
    db.query(models.DeviceToken).filter(models.DeviceToken.user_id == user.id).delete()
    db.commit()


@router.get("/me/export")
def export_me(db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    """Toutes mes données personnelles, en JSON."""
    def dt(v):
        return iso(v) if v else None

    participations = db.query(models.HangoutParticipant).filter(models.HangoutParticipant.user_id == user.id).all()
    created = db.query(models.Hangout).filter(models.Hangout.creator_id == user.id).all()
    friendships = db.query(models.Friendship).filter(or_(models.Friendship.user_id == user.id, models.Friendship.friend_id == user.id)).all()
    availabilities = db.query(models.Availability).filter(models.Availability.user_id == user.id).all()
    return {
        "user": {**serialize.me(user), "id": str(user.id), "created_at": dt(user.created_at)},
        "friendships": [
            {"user_id": str(f.user_id), "friend_id": str(f.friend_id), "status": f.status, "circle": f.circle if f.user_id == user.id else None, "created_at": dt(f.created_at)}
            for f in friendships
        ],
        "hangouts_created": [serialize.hangout(h).model_dump(mode="json") for h in created],
        "participations": [{"hangout_id": str(p.hangout_id), "status": p.status, "responded_at": dt(p.responded_at)} for p in participations],
        "availabilities": [{"hangout_id": str(a.hangout_id) if a.hangout_id else None, "slot_start": dt(a.slot_start), "slot_end": dt(a.slot_end)} for a in availabilities],
        "devices": [{"platform": d.platform, "updated_at": dt(d.updated_at)} for d in db.query(models.DeviceToken).filter(models.DeviceToken.user_id == user.id)],
        "purchases": [{"product": p.product, "created_at": dt(p.created_at)} for p in db.query(models.Purchase).filter(models.Purchase.user_id == user.id)],
    }
