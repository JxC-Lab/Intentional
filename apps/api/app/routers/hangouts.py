"""L2 — hangouts, disponibilités, matching (§7) et confirmation."""
import uuid
from datetime import timedelta
from typing import Literal, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Response
from sqlalchemy.orm import Session, selectinload

from app import matching, models, rate_limit, schemas, serialize
from app.database import get_db
from app.deps import current_user
from app.errors import ApiError
from app.services import friends as friendships
from app.services import push

router = APIRouter(prefix="/hangouts", tags=["L2 — hangouts et matching"])


def load(db: Session, hangout_id: uuid.UUID) -> Optional[models.Hangout]:
    return (
        db.query(models.Hangout)
        .options(selectinload(models.Hangout.participants).selectinload(models.HangoutParticipant.user), selectinload(models.Hangout.creator))
        .filter(models.Hangout.id == hangout_id)
        .first()
    )


def get_mine(db: Session, hangout_id: uuid.UUID, me: models.User) -> tuple[models.Hangout, Optional[models.HangoutParticipant]]:
    """Le hangout et ma ligne de participation. 404 si je n'en fais pas partie : on ne révèle pas
    l'existence d'un hangout aux autres (§10, IDOR)."""
    h = load(db, hangout_id)
    mine = next((p for p in h.participants if p.user_id == me.id), None) if h else None
    if h is None or (mine is None and h.creator_id != me.id):
        raise ApiError(404, "hangout_not_found", "Hangout introuvable")
    return h, mine


def require_creator(h: models.Hangout, me: models.User, action: str) -> None:
    if h.creator_id != me.id:
        raise ApiError(403, "not_creator", f"Seule la personne qui a créé le hangout peut {action}")


def require_status(h: models.Hangout, *allowed: str) -> None:
    status = serialize.effective_status(h)
    if status not in allowed:
        labels = {"cancelled": "annulé", "confirmed": "confirmé", "done": "terminé", "pending": "en attente", "draft": "brouillon"}
        raise ApiError(409, f"hangout_{status}", f"Ce hangout est {labels.get(status, status)}")


def check_invitees(db: Session, me: models.User, ids: list[uuid.UUID]) -> list[models.User]:
    unique = list(dict.fromkeys(ids))
    if me.id in unique:
        raise ApiError(422, "invalid_invitee", "Tu ne peux pas t'inviter toi-même")
    if len(unique) > models.MAX_INVITEES:
        raise ApiError(422, "too_many_invitees", f"{models.MAX_INVITEES} invité·es au maximum")
    friends = friendships.accepted_ids(db, me.id)
    users = {u.id: u for u in db.query(models.User).filter(models.User.id.in_(unique), models.User.deleted_at.is_(None))}
    for uid in unique:
        if uid not in users or uid not in friends:
            raise ApiError(422, "not_a_friend", "On ne peut inviter que des ami·es")
    return [users[uid] for uid in unique]


@router.post("", response_model=schemas.Hangout, status_code=201)
def create_hangout(body: schemas.HangoutCreate, background: BackgroundTasks, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Crée un hangout et invite des ami·es (15 au plus, RM-02)."""
    rate_limit.check(f"hangouts:create:{me.id}", limit=30, window_s=3600)
    if body.search_to <= models.utcnow():
        raise ApiError(422, "window_in_past", "La fenêtre de recherche est déjà passée")
    invitees = check_invitees(db, me, body.invitee_ids)
    now = models.utcnow()
    h = models.Hangout(
        creator_id=me.id, title=body.title, category=body.category, kind=body.kind, status="pending",
        duration_min=body.duration_min, search_from=body.search_from, search_to=body.search_to,
        place_name=body.place_name, description=body.description, created_at=now,
    )
    h.participants.append(models.HangoutParticipant(user_id=me.id, status="accepted", responded_at=now, created_at=now))
    for u in invitees:
        h.participants.append(models.HangoutParticipant(user_id=u.id, status="invited", created_at=now))
    db.add(h)
    db.commit()
    background.add_task(push.notify, [u.id for u in invitees], "Nouvelle invitation", f"{me.display_name} t’invite : {h.title}", {"hangout_id": str(h.id)})
    return serialize.hangout(load(db, h.id))


@router.get("", response_model=list[schemas.Hangout])
def list_hangouts(status: Optional[Literal["upcoming"]] = Query(None), db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Les hangouts que j'ai créés ou auxquels je suis invité·e, du plus récent au plus ancien.
    `status=upcoming` : ni annulés ni terminés."""
    hangouts = (
        db.query(models.Hangout)
        .join(models.HangoutParticipant)
        .filter(models.HangoutParticipant.user_id == me.id)
        .options(selectinload(models.Hangout.participants).selectinload(models.HangoutParticipant.user), selectinload(models.Hangout.creator))
        .order_by(models.Hangout.created_at.desc())
        .all()
    )
    out = [serialize.hangout(h) for h in hangouts]
    if status == "upcoming":
        out = [h for h in out if h.status not in ("cancelled", "done")]
    return out


@router.get("/{hangout_id}", response_model=schemas.Hangout)
def get_hangout(hangout_id: uuid.UUID, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    h, _ = get_mine(db, hangout_id, me)
    return serialize.hangout(h)


@router.patch("/{hangout_id}", response_model=schemas.Hangout)
def patch_hangout(hangout_id: uuid.UUID, body: schemas.HangoutPatch, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    h, _ = get_mine(db, hangout_id, me)
    require_creator(h, me, "le modifier")
    require_status(h, "pending")
    for field in body.model_fields_set:
        setattr(h, field, getattr(body, field))
    if h.search_from and h.search_to and h.search_from >= h.search_to:
        raise ApiError(422, "invalid_window", "search_from doit précéder search_to")
    db.commit()
    return serialize.hangout(load(db, h.id))


@router.delete("/{hangout_id}", status_code=204, response_class=Response)
def cancel_hangout(hangout_id: uuid.UUID, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    h, _ = get_mine(db, hangout_id, me)
    require_creator(h, me, "l'annuler")
    require_status(h, "pending", "confirmed", "draft")
    h.status = "cancelled"
    db.commit()


@router.put("/{hangout_id}/availabilities", status_code=204, response_class=Response)
def put_availabilities(hangout_id: uuid.UUID, body: schemas.AvailabilitiesPut, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Remplace mes disponibilités pour ce hangout. Sans disponibilités propres au hangout, le
    matching utilise mes disponibilités générales (Agenda)."""
    h, mine = get_mine(db, hangout_id, me)
    require_status(h, "pending")
    if mine is None:
        raise ApiError(404, "hangout_not_found", "Hangout introuvable")
    db.query(models.Availability).filter(models.Availability.hangout_id == h.id, models.Availability.user_id == me.id).delete()
    for s, e in matching._merge([(x.slot_start, x.slot_end) for x in body.slots]):
        db.add(models.Availability(user_id=me.id, hangout_id=h.id, slot_start=s, slot_end=e))
    db.commit()


def availability_of(db: Session, user_id: uuid.UUID, hangout_id: Optional[uuid.UUID], start, end) -> list[matching.Interval]:
    q = db.query(models.Availability).filter(models.Availability.user_id == user_id, models.Availability.slot_end > start, models.Availability.slot_start < end)
    q = q.filter(models.Availability.hangout_id == hangout_id) if hangout_id else q.filter(models.Availability.hangout_id.is_(None))
    return matching.clip([(a.slot_start, a.slot_end) for a in q], start, end)


def compute_matching(db: Session, h: models.Hangout) -> schemas.MatchingResult:
    """Créneaux communs aux participant·es qui n'ont pas décliné. Pour chacun·e : ses disponibilités
    pour ce hangout, sinon ses disponibilités générales. `complete` est faux si le repli RM-03 a servi
    ou si quelqu'un n'a donné aucune disponibilité."""
    now = models.utcnow()
    start = max(h.search_from or now, now)
    end = h.search_to or (start + timedelta(days=14))
    expected = [p.user_id for p in h.participants if p.user_id and p.status != "declined"]
    data = {}
    for uid in expected:
        slots = availability_of(db, uid, h.id, start, end) or availability_of(db, uid, None, start, end)
        if slots:
            data[uid] = slots
    r = matching.match(data, h.duration_min) if data else matching.MatchResult([], [], False)
    complete = r.complete and len(r.participant_ids) == len(expected)
    return schemas.MatchingResult(slots=[{"start": s, "end": e} for s, e in r.slots], participant_ids=r.participant_ids, complete=complete)


@router.get("/{hangout_id}/matching", response_model=schemas.MatchingResult)
def get_matching(hangout_id: uuid.UUID, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    h, _ = get_mine(db, hangout_id, me)
    return compute_matching(db, h)


@router.post("/{hangout_id}/confirm", response_model=schemas.Hangout)
def confirm(hangout_id: uuid.UUID, body: schemas.Slot, background: BackgroundTasks, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    h, _ = get_mine(db, hangout_id, me)
    require_creator(h, me, "le confirmer")
    require_status(h, "pending")
    if body.start < models.utcnow():
        raise ApiError(422, "slot_in_past", "Ce créneau est déjà passé")
    if (h.search_from and body.start < h.search_from) or (h.search_to and body.end > h.search_to):
        raise ApiError(422, "slot_outside_window", "Ce créneau sort de la fenêtre du hangout")
    h.status, h.confirmed_start, h.confirmed_end = "confirmed", body.start, body.end
    db.commit()
    others = [p.user_id for p in h.participants if p.user_id and p.user_id != me.id and p.status != "declined"]
    background.add_task(push.notify, others, "Hangout confirmé", f"{h.title} : le créneau est fixé", {"hangout_id": str(h.id)})
    return serialize.hangout(load(db, h.id))


@router.post("/{hangout_id}/respond", response_model=schemas.Hangout)
def respond(hangout_id: uuid.UUID, body: schemas.Respond, db: Session = Depends(get_db), me: models.User = Depends(current_user)):
    """Accepter, décliner ou « peut-être ». On peut changer d'avis tant que le hangout n'est ni
    annulé ni terminé ; `maybe` après un refus annule la réponse."""
    h, mine = get_mine(db, hangout_id, me)
    if h.creator_id == me.id or mine is None:
        raise ApiError(400, "creator_cannot_respond", "La personne qui a créé le hangout n'a pas à répondre")
    require_status(h, "pending", "confirmed")
    mine.status = body.status
    mine.responded_at = models.utcnow()
    db.commit()
    return serialize.hangout(load(db, h.id))
