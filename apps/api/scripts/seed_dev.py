"""Données de démonstration pour développer le front contre la vraie API.

    python scripts/seed_dev.py +33612345678

Crée (ou complète) le compte de ce numéro, une dizaine d'ami·es avec leurs cercles et leurs
disponibilités de la semaine, une invitation reçue, un hangout envoyé et quelques évènements à
Lille. Relancer le script ne crée pas de doublons. **Jamais en production.**

Les images utilisent le schéma `mock://…`, que l'app résout vers ses images embarquées.
"""
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import config, models  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.security import phone_hash  # noqa: E402

PARIS = ZoneInfo("Europe/Paris")
# Créneaux de l'Agenda (heure de Paris) : M = matin, D = midi, A = aprèm, S = soir
SLOTS = {"M": (8, 12), "D": (12, 14), "A": (14, 18), "S": (18, 23)}
FRIENDS = [
    # nom, téléphone, cercle, photo, dispos du lundi au dimanche
    ("Chloé Shanone", "+33600000001", "intime", "mock://chloe", ["S", "", "S", "D", "S", "DAS", "M"]),
    ("Jaad", "+33600000002", "intime", "mock://jaad", ["", "S", "S", "D", "S", "MDAS", "MD"]),
    ("Shalom", "+33600000003", "proche", None, ["M", "M", "", "", "S", "A", "AS"]),
    ("Jules", "+33600000004", "proche", None, ["D", "D", "D", "D", "", "S", ""]),
    ("Thiery", "+33600000005", "large", None, ["", "A", "S", "", "S", "", "MDA"]),
    ("Danielle", "+33600000006", "large", None, ["MA", "", "MA", "", "", "AS", "S"]),
    ("Lilou", "+33600000007", "proche", "mock://lilou", ["", "S", "", "", "S", "DA", "MDA"]),
    ("Dan", "+33600000008", "large", "mock://dan", ["D", "", "", "S", "S", "S", ""]),
]
ME_WEEK = ["S", "S", "", "D", "S", "MDA", "MD"]


def utc(local: datetime) -> datetime:
    return local.replace(tzinfo=PARIS).astimezone(ZoneInfo("UTC")).replace(tzinfo=None)


def user(db, name: str, phone: str, avatar: str | None = None) -> models.User:
    u = db.query(models.User).filter(models.User.phone_e164 == phone).first()
    if u is None:
        u = models.User(display_name=name, phone_e164=phone, phone_hash=phone_hash(phone), avatar_url=avatar, city="Lille")
        db.add(u)
        db.flush()
    return u


def friends(db, a: models.User, b: models.User, circle_a: str, circle_b: str = "proche") -> None:
    for x, y, c in ((a, b, circle_a), (b, a, circle_b)):
        if db.get(models.Friendship, (x.id, y.id)) is None:
            db.add(models.Friendship(user_id=x.id, friend_id=y.id, status="accepted", circle=c))


def week_availability(db, u: models.User, pattern: list[str]) -> None:
    """Remplace les disponibilités générales de la semaine dernière à dans cinq semaines."""
    today = datetime.now(PARIS).replace(tzinfo=None, hour=0, minute=0, second=0, microsecond=0)
    monday = today - timedelta(days=today.weekday() + 7)
    db.query(models.Availability).filter(models.Availability.user_id == u.id, models.Availability.hangout_id.is_(None)).delete()
    for d in range(7 * 7):
        day = monday + timedelta(days=d)
        for letter in pattern[d % 7]:
            h1, h2 = SLOTS[letter]
            db.add(models.Availability(user_id=u.id, slot_start=utc(day.replace(hour=h1)), slot_end=utc(day.replace(hour=h2))))


def hangout(db, creator: models.User, title: str, category: str, image: str, guests: list[models.User], days: int, description: str) -> None:
    if db.query(models.Hangout).filter(models.Hangout.creator_id == creator.id, models.Hangout.title == title).first():
        return
    now = models.utcnow()
    tomorrow = datetime.now(PARIS).replace(tzinfo=None, hour=18, minute=0, second=0, microsecond=0) + timedelta(days=1)
    h = models.Hangout(creator_id=creator.id, title=title, category=category, image_url=image, duration_min=120, place_name="Lille",
                       search_from=utc(tomorrow), search_to=utc(tomorrow + timedelta(days=days)), description=description)
    h.participants.append(models.HangoutParticipant(user_id=creator.id, status="accepted", responded_at=now))
    for g in guests:
        h.participants.append(models.HangoutParticipant(user_id=g.id, status="invited"))
    db.add(h)


def main(phone: str) -> None:
    if config.ENV == "production":
        raise SystemExit("seed_dev.py est interdit en production.")
    db = SessionLocal()
    try:
        me = user(db, "Jordan", phone, "mock://dan")
        week_availability(db, me, ME_WEEK)
        people = {}
        for name, tel, circle, avatar, pattern in FRIENDS:
            f = user(db, name, tel, avatar)
            friends(db, me, f, circle)
            week_availability(db, f, pattern)
            people[name] = f
        db.flush()
        hangout(db, people["Chloé Shanone"], "Hangout diner", "Diner", "mock://diner", [me], 7, "Ça faisait longtemps !")
        hangout(db, me, "Hangout balade", "Balade", "mock://balade", [people["Danielle"]], 10, "On fait le tour de la Citadelle ?")
        if not db.query(models.Event).first():
            base = datetime.now(PARIS).replace(tzinfo=None, minute=0, second=0, microsecond=0)
            for title, place, lat, lng, days, hour, paid, image, desc in (
                ("The Safe Place", "Vieux-Lille", 50.6420, 3.0620, 2, 19, False, "mock://affo", "Un dîner partagé pour rencontrer du monde sans pression."),
                ("Girls Club", "Citadelle", 50.6440, 3.0440, 4, 10, False, "mock://balade", "Balade du dimanche entre filles, départ de la Citadelle."),
                ("The Forge", "Wazemmes", 50.6290, 3.0510, 5, 11, True, "mock://cafe", "Café-atelier : on parle projets autour d’un brunch."),
            ):
                db.add(models.Event(organizer_id=people["Thiery"].id, title=title, description=desc, city="Lille", place_name=place,
                                    lat=lat, lng=lng, starts_at=utc((base + timedelta(days=days)).replace(hour=hour)), capacity=30,
                                    is_paid=paid, is_public=True, image_url=image))
        db.commit()
        print(f"Données de démo prêtes pour {phone} ({len(FRIENDS)} ami·es).")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 2 or not sys.argv[1].startswith("+"):
        raise SystemExit("Usage : python scripts/seed_dev.py +33612345678")
    main(sys.argv[1])
