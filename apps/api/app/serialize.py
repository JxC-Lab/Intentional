"""Conversion des lignes SQLAlchemy vers les schémas du contrat."""
from app import models, schemas


def public_user(u: models.User) -> dict:
    return {"id": u.id, "display_name": u.display_name, "avatar_url": u.avatar_url}


def me(u: models.User) -> dict:
    return {**public_user(u), "phone_e164": u.phone_e164, "city": u.city, "theme": u.theme, "is_private": u.is_private, "ensemble_unlocked": u.ensemble_unlocked}


def effective_status(h: models.Hangout) -> str:
    """Un hangout confirmé dont le créneau est passé est rendu comme `done`."""
    if h.status == "confirmed" and h.confirmed_end and h.confirmed_end <= models.utcnow():
        return "done"
    return h.status


def hangout(h: models.Hangout) -> schemas.Hangout:
    return schemas.Hangout(
        id=h.id, creator=public_user(h.creator), title=h.title, category=h.category, kind=h.kind,
        status=effective_status(h), duration_min=h.duration_min, search_from=h.search_from, search_to=h.search_to,
        confirmed_start=h.confirmed_start, confirmed_end=h.confirmed_end, place_name=h.place_name,
        place_geo={"lat": h.place_lat, "lng": h.place_lng} if h.place_lat is not None and h.place_lng is not None else None,
        video_url=h.video_url, description=h.description, image_url=h.image_url,
        participants=[
            {"user": public_user(p.user) if p.user else None, "invite_label": p.invite_label if p.user is None else None,
             "status": p.status, "responded_at": p.responded_at}
            for p in h.participants
        ],
        created_at=h.created_at,
    )
