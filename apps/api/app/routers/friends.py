"""L1 — ami·es, cercles et import de contacts hashés."""
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload

from app import models, rate_limit, schemas, serialize
from app.database import get_db
from app.deps import current_user
from app.errors import ApiError

router = APIRouter(tags=["L1 — comptes et ami·es"])


def _ago(days: int) -> str:
    if days < 1:
        return "aujourd’hui"
    if days < 7:
        return f"il y a {days} jour{'s' if days > 1 else ''}"
    if days < 60:
        weeks = days // 7
        return f"il y a {weeks} semaine{'s' if weeks > 1 else ''}"
    return f"il y a {days // 30} mois"


def _last_hangout_notes(db: Session, me: models.User) -> dict[uuid.UUID, str]:
    """« Dernier hangout il y a 2 semaines » pour chaque ami·e avec qui j'ai fait un hangout."""
    now = models.utcnow()
    mine = (
        db.query(models.Hangout)
        .join(models.HangoutParticipant)
        .filter(models.HangoutParticipant.user_id == me.id, models.HangoutParticipant.status == "accepted",
                models.Hangout.status == "confirmed", models.Hangout.confirmed_end < now)
        .options(selectinload(models.Hangout.participants))
        .all()
    )
    last: dict[uuid.UUID, models.Hangout] = {}
    for h in mine:
        for p in h.participants:
            if p.user_id and p.user_id != me.id and p.status == "accepted":
                if p.user_id not in last or last[p.user_id].confirmed_start < h.confirmed_start:
                    last[p.user_id] = h
    return {uid: f"Dernier hangout {_ago((now - h.confirmed_end).days)}" for uid, h in last.items()}


def _friend(user: models.User, status: str, circle: str, note: str | None) -> dict:
    return {**serialize.public_user(user), "status": status, "circle": circle, "note": note}


@router.get("/friends", response_model=list[schemas.Friend])
def list_friends(db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Ami·es accepté·es, demandes envoyées (`pending`), demandes reçues (`pending`, cercle `large`
    par défaut) et personnes bloquées. Les comptes supprimés n'apparaissent pas."""
    notes = _last_hangout_notes(db, me)
    out = []
    mine = db.query(models.Friendship).filter(models.Friendship.user_id == me.id).options(selectinload(models.Friendship.friend)).all()
    seen = set()
    for f in mine:
        seen.add(f.friend_id)
        if f.friend.deleted_at is None:
            out.append(_friend(f.friend, f.status, f.circle, notes.get(f.friend_id)))
    incoming = (
        db.query(models.Friendship)
        .filter(models.Friendship.friend_id == me.id, models.Friendship.status == "pending")
        .all()
    )
    for f in incoming:
        requester = db.get(models.User, f.user_id)
        if f.user_id not in seen and requester and requester.deleted_at is None:
            out.append(_friend(requester, "pending", "large", None))
    out.sort(key=lambda x: ({"accepted": 0, "pending": 1, "blocked": 2}[x["status"]], x["display_name"].lower()))
    return out


@router.post("/friends/requests", response_model=schemas.Friend, status_code=201)
def request_friend(body: schemas.FriendRequestCreate, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Demande d'ami·e. Si l'autre personne m'avait déjà fait une demande, on devient ami·es."""
    rate_limit.check(f"friends:request:{me.id}", limit=60, window_s=3600)
    other = db.get(models.User, body.user_id)
    if other is None or other.deleted_at is not None or other.id == me.id:
        raise ApiError(404, "user_not_found", "Utilisateur·rice introuvable")
    theirs = db.get(models.Friendship, (other.id, me.id))
    if theirs is not None and theirs.status == "blocked":
        # On ne révèle pas le blocage.
        raise ApiError(404, "user_not_found", "Utilisateur·rice introuvable")
    if db.get(models.Friendship, (me.id, other.id)) is not None:
        raise ApiError(409, "already_requested", "Demande déjà envoyée ou relation existante")
    circle = body.circle or "proche"
    if theirs is not None and theirs.status == "pending":
        theirs.status = "accepted"
        db.add(models.Friendship(user_id=me.id, friend_id=other.id, status="accepted", circle=circle))
        status = "accepted"
    else:
        db.add(models.Friendship(user_id=me.id, friend_id=other.id, status="pending", circle=circle))
        status = "pending"
    db.commit()
    return _friend(other, status, circle, None)


@router.patch("/friends/requests/{user_id}", response_model=schemas.Friend)
def answer_request(user_id: uuid.UUID, body: schemas.FriendRequestPatch, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """`{user_id}` est l'identifiant de l'autre personne.

    - `accepted` / `declined` : répondre à sa demande ;
    - `blocked` : la bloquer (sa demande ou notre amitié disparaît, elle ne peut plus en refaire) ;
    - `circle` seul : ranger un·e ami·e dans un autre cercle (vu de mon côté uniquement).
    """
    other = db.get(models.User, user_id)
    if other is None or other.deleted_at is not None:
        raise ApiError(404, "request_not_found", "Demande introuvable")
    theirs = db.get(models.Friendship, (other.id, me.id))
    mine = db.get(models.Friendship, (me.id, other.id))

    if body.status in ("accepted", "declined"):
        if theirs is None or theirs.status != "pending":
            raise ApiError(404, "request_not_found", "Demande introuvable")
        if body.status == "declined":
            db.delete(theirs)
            db.commit()
            return _friend(other, "pending", body.circle or "large", None)
        theirs.status = "accepted"
        if mine is None:
            mine = models.Friendship(user_id=me.id, friend_id=other.id)
            db.add(mine)
        mine.status = "accepted"
        mine.circle = body.circle or mine.circle or "proche"
    elif body.status == "blocked":
        if theirs is not None:
            db.delete(theirs)
        if mine is None:
            mine = models.Friendship(user_id=me.id, friend_id=other.id, circle=body.circle or "large")
            db.add(mine)
        mine.status = "blocked"
    else:
        if mine is None or mine.status != "accepted":
            raise ApiError(404, "friend_not_found", "Ami·e introuvable")
        mine.circle = body.circle
    db.commit()
    return _friend(other, mine.status, mine.circle, None)


@router.post("/contacts/match", response_model=list[schemas.ContactMatch])
def match_contacts(body: schemas.ContactMatchBody, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Reçoit des hashes de numéros (SHA-256 salé, E.164) et renvoie les inscrit·es correspondant·es.
    Les hashes reçus ne sont ni journalisés ni conservés."""
    rate_limit.check(f"contacts:{me.id}", limit=10, window_s=3600)
    hashes = set(body.phone_hashes)
    if not hashes:
        return []
    users = db.query(models.User).filter(models.User.phone_hash.in_(hashes), models.User.deleted_at.is_(None), models.User.id != me.id).all()
    return [{"phone_hash": u.phone_hash, "user": serialize.public_user(u)} for u in users]
