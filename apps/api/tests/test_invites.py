from test_hangouts import A, B, C, create

from conftest import API


def setup(client, login, befriend, me_id):
    a, b = login(A, "Chloé"), login(B, "Jaad")
    befriend(a, b)
    h = create(client, a, [me_id(b)]).json()
    r = client.post(f"{API}/hangouts/{h['id']}/invites", json={"label": "Lucie"}, headers=a)
    assert r.status_code == 201, r.text
    return a, b, h, r.json()


def test_lien_d_invitation(client, login, befriend, me_id):
    a, b, h, link = setup(client, login, befriend, me_id)
    assert len(link["token"]) >= 22 and link["url"].endswith(f"/i/{link['token']}") and link["expires_at"].endswith("Z")
    parts = client.get(f"{API}/hangouts/{h['id']}", headers=a).json()["participants"]
    assert parts[-1] == {"user": None, "invite_label": "Lucie", "status": "invited", "responded_at": None}
    assert client.post(f"{API}/hangouts/{h['id']}/invites", json={"label": "X"}, headers=b).status_code == 403


def test_page_web_et_reponse_sans_compte(client, login, befriend, me_id):
    a, b, h, link = setup(client, login, befriend, me_id)
    page = client.get(f"/i/{link['token']}")
    assert page.status_code == 200 and "Hangout diner" in page.text and "Chloé" in page.text
    assert client.get("/i/inconnu-inconnu-inconnu").status_code == 404
    assert client.post(f"{API}/i/{link['token']}/respond", json={"status": "accepted"}).status_code == 204
    assert client.get(f"{API}/hangouts/{h['id']}", headers=a).json()["participants"][-1]["status"] == "accepted"


def test_page_echappe_le_html(client, login, befriend, me_id):
    a, b = login(A, "<script>alert(1)</script>"), login(B)
    befriend(a, b)
    h = create(client, a, [me_id(b)], title="<b>gras</b>").json()
    token = client.post(f"{API}/hangouts/{h['id']}/invites", json={"label": "Lucie"}, headers=a).json()["token"]
    text = client.get(f"/i/{token}").text
    assert "<script>alert(1)</script>" not in text and "<b>gras</b>" not in text


def test_rattachement_apres_installation(client, login, befriend, me_id):
    a, b, h, link = setup(client, login, befriend, me_id)
    lucie = login(C, "Lucie")
    r = client.post(f"{API}/invites/claim", json={"token": link["token"]}, headers=lucie)
    assert r.status_code == 200
    assert r.json()["participants"][-1]["user"]["display_name"] == "Lucie"
    assert client.get(f"{API}/hangouts/{h['id']}", headers=lucie).status_code == 200
    # Usage unique
    assert client.post(f"{API}/invites/claim", json={"token": link["token"]}, headers=b).status_code == 410
    assert client.post(f"{API}/i/{link['token']}/respond", json={"status": "declined"}).status_code == 409


def test_invitation_d_un_hangout_annule(client, login, befriend, me_id):
    a, b, h, link = setup(client, login, befriend, me_id)
    client.delete(f"{API}/hangouts/{h['id']}", headers=a)
    assert client.get(f"/i/{link['token']}").status_code == 410
    assert client.post(f"{API}/invites/claim", json={"token": link["token"]}, headers=b).status_code == 410
