from datetime import datetime, timedelta, timezone

from conftest import API

A, B, C, D = "+33600000001", "+33600000002", "+33600000003", "+33600000004"


def iso(d: datetime) -> str:
    return d.replace(tzinfo=timezone.utc).isoformat()


def day(days: int, hour: int, minute: int = 0) -> datetime:
    base = datetime.now(timezone.utc).replace(tzinfo=None, minute=0, second=0, microsecond=0)
    return (base + timedelta(days=days)).replace(hour=hour, minute=minute)


def create(client, headers, invitees, **extra):
    body = {"title": "Hangout diner", "category": "Diner", "duration_min": 120,
            "search_from": iso(day(1, 0)), "search_to": iso(day(7, 23)), "place_name": "Lille",
            "description": "Ça faisait longtemps !", "invitee_ids": invitees, **extra}
    return client.post(f"{API}/hangouts", json=body, headers=headers)


def setup(client, login, befriend, me_id):
    a, b, c = login(A, "Chloé"), login(B, "Jaad"), login(C, "Marie")
    befriend(a, b)
    befriend(a, c)
    return a, b, c, me_id(b), me_id(c)


def test_creation_forme_du_contrat(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    r = create(client, a, [bid, cid])
    assert r.status_code == 201, r.text
    h = r.json()
    assert set(h) == {"id", "creator", "title", "category", "kind", "status", "duration_min", "search_from", "search_to",
                      "confirmed_start", "confirmed_end", "place_name", "place_geo", "video_url", "description",
                      "image_url", "participants", "created_at"}
    assert h["status"] == "pending" and h["kind"] == "in_person" and h["search_from"].endswith("Z")
    assert [(p["user"]["display_name"], p["status"]) for p in h["participants"]] == [("Chloé", "accepted"), ("Jaad", "invited"), ("Marie", "invited")]
    assert len(client.get(f"{API}/hangouts", headers=b).json()) == 1


def test_creation_refusee(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    stranger = login(D)
    assert create(client, a, [me_id(stranger)]).json()["error"]["code"] == "not_a_friend"
    assert create(client, a, [me_id(a)]).json()["error"]["code"] == "invalid_invitee"
    assert create(client, a, [bid] * 1, search_from=iso(day(-3, 10)), search_to=iso(day(-2, 10))).json()["error"]["code"] == "window_in_past"
    assert create(client, a, [bid], search_from=iso(day(3, 10)), search_to=iso(day(2, 10))).status_code == 422
    assert create(client, a, [bid], duration_min=5).status_code == 422
    assert create(client, a, []).status_code == 422


def test_plafond_rm02(client, login, befriend, me_id):
    a = login(A)
    friends = []
    for i in range(16):
        f = login(f"+336100000{i:02d}")
        befriend(a, f)
        friends.append(me_id(f))
    assert create(client, a, friends[:15]).status_code == 201
    assert create(client, a, friends).json()["error"]["code"] == "too_many_invitees"


def test_acces_reserve_aux_participants(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    hid = create(client, a, [bid]).json()["id"]
    assert client.get(f"{API}/hangouts/{hid}", headers=c).json()["error"]["code"] == "hangout_not_found"
    assert client.post(f"{API}/hangouts/{hid}/respond", json={"status": "accepted"}, headers=c).status_code == 404
    assert client.get(f"{API}/hangouts/{hid}/matching", headers=c).status_code == 404


def test_repondre_changer_d_avis_et_annuler(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    hid = create(client, a, [bid]).json()["id"]
    r = client.post(f"{API}/hangouts/{hid}/respond", json={"status": "declined"}, headers=b)
    assert r.json()["participants"][1]["status"] == "declined" and r.json()["participants"][1]["responded_at"]
    r = client.post(f"{API}/hangouts/{hid}/respond", json={"status": "maybe"}, headers=b)
    assert r.json()["participants"][1]["status"] == "maybe"
    assert client.post(f"{API}/hangouts/{hid}/respond", json={"status": "accepted"}, headers=a).status_code == 400
    assert client.delete(f"{API}/hangouts/{hid}", headers=b).status_code == 403
    assert client.delete(f"{API}/hangouts/{hid}", headers=a).status_code == 204
    assert client.get(f"{API}/hangouts/{hid}", headers=b).json()["status"] == "cancelled"
    assert client.post(f"{API}/hangouts/{hid}/respond", json={"status": "accepted"}, headers=b).status_code == 409
    assert client.get(f"{API}/hangouts?status=upcoming", headers=b).json() == []


def test_modification_par_la_createurice(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    hid = create(client, a, [bid]).json()["id"]
    r = client.patch(f"{API}/hangouts/{hid}", json={"title": "Brunch", "duration_min": 90}, headers=a)
    assert (r.json()["title"], r.json()["duration_min"]) == ("Brunch", 90)
    assert client.patch(f"{API}/hangouts/{hid}", json={"title": "x"}, headers=b).status_code == 403
    assert client.patch(f"{API}/hangouts/{hid}", json={"search_to": iso(day(0, 1))}, headers=a).status_code == 422


def test_matching_et_confirmation(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    hid = create(client, a, [bid, cid]).json()["id"]
    for h in (a, b):
        r = client.put(f"{API}/hangouts/{hid}/availabilities", json={"slots": [{"slot_start": iso(day(3, 17)), "slot_end": iso(day(3, 21))}]}, headers=h)
        assert r.status_code == 204
    client.put(f"{API}/hangouts/{hid}/availabilities", json={"slots": [{"slot_start": iso(day(3, 18)), "slot_end": iso(day(3, 22))}]}, headers=c)
    m = client.get(f"{API}/hangouts/{hid}/matching", headers=b).json()
    assert m["complete"] is True and len(m["participant_ids"]) == 3
    assert m["slots"][0] == {"start": iso(day(3, 18)).replace("+00:00", "Z"), "end": iso(day(3, 20)).replace("+00:00", "Z")}

    # Remplacer (PUT) : Marie n'est plus libre → repli RM-03 sans elle
    client.put(f"{API}/hangouts/{hid}/availabilities", json={"slots": [{"slot_start": iso(day(5, 8)), "slot_end": iso(day(5, 9))}]}, headers=c)
    m = client.get(f"{API}/hangouts/{hid}/matching", headers=a).json()
    assert m["complete"] is False and cid not in m["participant_ids"] and m["slots"]

    slot = m["slots"][0]
    assert client.post(f"{API}/hangouts/{hid}/confirm", json=slot, headers=b).status_code == 403
    r = client.post(f"{API}/hangouts/{hid}/confirm", json=slot, headers=a)
    assert r.status_code == 200 and r.json()["status"] == "confirmed" and r.json()["confirmed_start"] == slot["start"]
    assert client.post(f"{API}/hangouts/{hid}/confirm", json=slot, headers=a).status_code == 409


def test_matching_utilise_l_agenda_par_defaut(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    week = {"from": iso(day(0, 0)), "to": iso(day(8, 0))}
    for h in (a, b):
        client.put(f"{API}/me/availability", json={**week, "slots": [{"slot_start": iso(day(2, 18)), "slot_end": iso(day(2, 23))}]}, headers=h)
    hid = create(client, a, [bid]).json()["id"]
    m = client.get(f"{API}/hangouts/{hid}/matching", headers=a).json()
    assert m["complete"] is True and m["slots"][0]["start"].startswith(iso(day(2, 18))[:16])


def test_confirmation_hors_fenetre_ou_passee(client, login, befriend, me_id):
    a, b, c, bid, cid = setup(client, login, befriend, me_id)
    hid = create(client, a, [bid]).json()["id"]
    r = client.post(f"{API}/hangouts/{hid}/confirm", json={"start": iso(day(20, 18)), "end": iso(day(20, 20))}, headers=a)
    assert r.json()["error"]["code"] == "slot_outside_window"
    r = client.post(f"{API}/hangouts/{hid}/confirm", json={"start": iso(day(2, 20)), "end": iso(day(2, 18))}, headers=a)
    assert r.status_code == 422
