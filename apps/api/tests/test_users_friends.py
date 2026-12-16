import hashlib

from conftest import API

A, B, C = "+33600000001", "+33600000002", "+33600000003"


def test_profil_modifiable(client, login):
    h = login(A)
    r = client.patch(f"{API}/users/me", json={"display_name": "Chloé", "city": "Lille", "theme": "dark", "is_private": False}, headers=h)
    assert r.status_code == 200
    assert {k: r.json()[k] for k in ("display_name", "city", "theme", "is_private")} == {"display_name": "Chloé", "city": "Lille", "theme": "dark", "is_private": False}
    assert client.patch(f"{API}/users/me", json={}, headers=h).status_code == 422
    assert client.patch(f"{API}/users/me", json={"theme": "rose"}, headers=h).status_code == 422
    assert client.patch(f"{API}/users/me", json={"phone_e164": "+33611111111"}, headers=h).status_code == 422


def test_suppression_puis_reactivation(client, login):
    h = login(A, "Chloé")
    assert client.delete(f"{API}/users/me", headers=h).status_code == 204
    assert client.get(f"{API}/users/me", headers=h).status_code == 401
    h2 = login(A)
    assert client.get(f"{API}/users/me", headers=h2).json()["display_name"] == "Chloé"


def test_export_rgpd(client, login, befriend):
    a, b = login(A, "Chloé"), login(B, "Jaad")
    befriend(a, b)
    data = client.get(f"{API}/users/me/export", headers=a).json()
    assert data["user"]["phone_e164"] == A
    assert len(data["friendships"]) == 2
    assert set(data) >= {"hangouts_created", "participations", "availabilities", "devices", "purchases"}


def test_demande_d_ami_acceptee_avec_cercles(client, login, befriend, me_id):
    a, b = login(A, "Chloé"), login(B, "Jaad")
    r = client.post(f"{API}/friends/requests", json={"user_id": me_id(b), "circle": "intime"}, headers=a)
    assert r.status_code == 201 and r.json()["status"] == "pending"
    incoming = client.get(f"{API}/friends", headers=b).json()
    assert [(f["display_name"], f["status"]) for f in incoming] == [("Chloé", "pending")]
    client.patch(f"{API}/friends/requests/{me_id(a)}", json={"status": "accepted", "circle": "large"}, headers=b)
    fa = client.get(f"{API}/friends", headers=a).json()
    fb = client.get(f"{API}/friends", headers=b).json()
    assert (fa[0]["status"], fa[0]["circle"]) == ("accepted", "intime")
    assert (fb[0]["status"], fb[0]["circle"]) == ("accepted", "large")
    assert set(fa[0]) == {"id", "display_name", "avatar_url", "status", "circle", "note"}
    # Changer de cercle ne touche que mon côté
    client.patch(f"{API}/friends/requests/{me_id(a)}", json={"circle": "proche"}, headers=b)
    assert client.get(f"{API}/friends", headers=a).json()[0]["circle"] == "intime"


def test_demandes_croisees_et_doublons(client, login, me_id):
    a, b = login(A), login(B)
    client.post(f"{API}/friends/requests", json={"user_id": me_id(b)}, headers=a)
    assert client.post(f"{API}/friends/requests", json={"user_id": me_id(b)}, headers=a).status_code == 409
    r = client.post(f"{API}/friends/requests", json={"user_id": me_id(a)}, headers=b)
    assert r.json()["status"] == "accepted"


def test_refus_et_blocage(client, login, me_id):
    a, b = login(A), login(B)
    client.post(f"{API}/friends/requests", json={"user_id": me_id(b)}, headers=a)
    client.patch(f"{API}/friends/requests/{me_id(a)}", json={"status": "declined"}, headers=b)
    assert client.get(f"{API}/friends", headers=b).json() == []
    client.patch(f"{API}/friends/requests/{me_id(a)}", json={"status": "blocked"}, headers=b)
    r = client.post(f"{API}/friends/requests", json={"user_id": me_id(b)}, headers=a)
    assert r.status_code in (404, 409)


def test_contacts_hashes(client, login):
    a, b = login(A), login(B, "Jaad")
    salt = "intentional-dev-salt"
    hashes = [hashlib.sha256(f"{salt}{p}".encode()).hexdigest() for p in (B, C, A)]
    r = client.post(f"{API}/contacts/match", json={"phone_hashes": hashes}, headers=a)
    assert r.status_code == 200
    assert [(m["phone_hash"], m["user"]["display_name"]) for m in r.json()] == [(hashes[0], "Jaad")]
    assert client.post(f"{API}/contacts/match", json={"phone_hashes": ["pas-un-hash"]}, headers=a).status_code == 422
