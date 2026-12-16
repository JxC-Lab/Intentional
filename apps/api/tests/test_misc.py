from datetime import datetime, timedelta

from app import models
from test_hangouts import A, B

from conftest import API


def test_enregistrement_appareil(client, login):
    a, b = login(A), login(B)
    body = {"token": "ExponentPushToken[abcdefghij]", "platform": "ios"}
    assert client.post(f"{API}/devices", json=body, headers=a).status_code == 204
    assert client.post(f"{API}/devices", json=body, headers=b).status_code == 204  # réattribué
    assert client.post(f"{API}/devices", json={**body, "platform": "windows"}, headers=a).status_code == 422


def test_code_ensemble_utilisable_une_fois(client, login):
    a, b = login(A), login(B)
    assert client.post(f"{API}/purchases/verify", json={"kind": "physical_code", "value": "faux"}, headers=a).json()["error"]["code"] == "invalid_code"
    r = client.post(f"{API}/purchases/verify", json={"kind": "physical_code", "value": " ensemble-2026 "}, headers=a)
    assert r.status_code == 200 and r.json()["ensemble_unlocked"] is True
    assert client.post(f"{API}/purchases/verify", json={"kind": "physical_code", "value": "ENSEMBLE-2026"}, headers=b).json()["error"]["code"] == "code_already_used"
    assert client.post(f"{API}/purchases/verify", json={"kind": "store_receipt", "value": "x"}, headers=b).status_code == 501


def _event(db, organizer_id, title, lat, lng, days, **kw):
    start = models.utcnow() + timedelta(days=days)
    e = models.Event(organizer_id=organizer_id, title=title, city="Lille", lat=lat, lng=lng, starts_at=start, **kw)
    db.add(e)
    return e


def test_evenements_a_proximite_et_inscription(client, login, me_id, session_factory):
    a = login(A, "Chloé")
    db = session_factory()
    org = db.get(models.User, __import__("uuid").UUID(me_id(a)))
    near = _event(db, org.id, "Dîner découverte", 50.637, 3.063, 2, capacity=1)
    _event(db, org.id, "Plus tard", 50.640, 3.060, 5)
    _event(db, org.id, "Paris", 48.8566, 2.3522, 1)
    _event(db, org.id, "Passé", 50.637, 3.063, -3)
    _event(db, org.id, "Privé", 50.637, 3.063, 1, is_public=False)
    db.commit()
    near_id = str(near.id)
    db.close()

    r = client.get(f"{API}/events", params={"lat": 50.6366, "lng": 3.0635, "radius": 5000}, headers=a)
    assert [e["title"] for e in r.json()] == ["Dîner découverte", "Plus tard"]
    assert r.json()[0]["organizer"]["display_name"] == "Chloé" and r.json()[0]["joined"] is False

    assert client.post(f"{API}/events/{near_id}/join", headers=a).json()["joined"] is True
    b = login(B)
    assert client.post(f"{API}/events/{near_id}/join", headers=b).json()["error"]["code"] == "event_full"
    assert client.post(f"{API}/events/{near_id}/join", headers=a).json()["joined"] is False


def test_sante(client):
    assert client.get("/health").json() == {"status": "ok"}
