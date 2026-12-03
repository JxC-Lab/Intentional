from conftest import API

CHLOE = "+33600000001"


def test_erreurs_au_format_du_contrat(client):
    r = client.get(f"{API}/users/me")
    assert r.status_code == 401
    assert r.json() == {"error": {"code": "unauthorized", "message": "Authentification requise"}}
    r = client.post(f"{API}/auth/otp/request", json={"phone_e164": "0612"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"
    assert client.get(f"{API}/inexistant").json()["error"]["code"] == "not_found"


def test_otp_cree_le_compte_puis_reconnecte(client, login, me_id):
    h1 = login(CHLOE)
    me = client.get(f"{API}/users/me", headers=h1).json()
    assert me["phone_e164"] == CHLOE and me["display_name"] == "Membre 01"
    assert me["theme"] == "light" and me["is_private"] is True and me["ensemble_unlocked"] is False
    h2 = login(CHLOE)
    assert me_id(h2) == me["id"]


def test_mauvais_code_et_tentatives_limitees(client):
    client.post(f"{API}/auth/otp/request", json={"phone_e164": CHLOE})
    for _ in range(10):
        r = client.post(f"{API}/auth/otp/verify", json={"phone_e164": CHLOE, "code": "000000"})
        assert r.status_code == 400 and r.json()["error"]["code"] == "invalid_code"
    r = client.post(f"{API}/auth/otp/verify", json={"phone_e164": CHLOE, "code": "123456"})
    assert r.status_code == 429 and "Retry-After" in r.headers


def test_envoi_otp_limite_par_numero(client):
    for _ in range(3):
        assert client.post(f"{API}/auth/otp/request", json={"phone_e164": CHLOE}).status_code == 204
    assert client.post(f"{API}/auth/otp/request", json={"phone_e164": CHLOE}).status_code == 429


def _tokens(client):
    client.post(f"{API}/auth/otp/request", json={"phone_e164": CHLOE})
    return client.post(f"{API}/auth/otp/verify", json={"phone_e164": CHLOE, "code": "123456"}).json()


def test_rotation_du_refresh_token(client):
    t1 = _tokens(client)
    t2 = client.post(f"{API}/auth/refresh", json={"refresh_token": t1["refresh_token"]}).json()
    assert t2["refresh_token"] != t1["refresh_token"]
    assert client.get(f"{API}/users/me", headers={"Authorization": f"Bearer {t2['access_token']}"}).status_code == 200
    # Réutiliser l'ancien jeton (vol présumé) coupe toute la session, nouveau jeton compris.
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": t1["refresh_token"]}).status_code == 401
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": t2["refresh_token"]}).status_code == 401


def test_logout_revoque_le_refresh_token(client):
    t = _tokens(client)
    headers = {"Authorization": f"Bearer {t['access_token']}"}
    assert client.post(f"{API}/auth/logout", json={"refresh_token": t["refresh_token"]}, headers=headers).status_code == 204
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401


def test_jeton_forge_refuse(client):
    import jwt
    forged = jwt.encode({"sub": "00000000-0000-0000-0000-000000000000", "typ": "access"}, "autre-cle-autre-cle-autre-cle-autre-cle", algorithm="HS256")
    r = client.get(f"{API}/users/me", headers={"Authorization": f"Bearer {forged}"})
    assert r.status_code == 401 and r.json()["error"]["code"] == "invalid_token"
