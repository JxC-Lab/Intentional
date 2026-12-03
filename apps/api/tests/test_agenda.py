from test_hangouts import A, B, C, D, day, iso

from conftest import API


def week():
    return {"from": iso(day(0, 0)), "to": iso(day(7, 0))}


def test_mes_dispos_remplacent_la_semaine(client, login):
    a = login(A)
    slots = [{"slot_start": iso(day(1, 18)), "slot_end": iso(day(1, 23))}, {"slot_start": iso(day(1, 22)), "slot_end": iso(day(1, 23, 30))}]
    assert client.put(f"{API}/me/availability", json={**week(), "slots": slots}, headers=a).status_code == 204
    got = client.get(f"{API}/me/availability", params=week(), headers=a).json()
    assert got == [{"slot_start": iso(day(1, 18)).replace("+00:00", "Z"), "slot_end": iso(day(1, 23, 30)).replace("+00:00", "Z")}]
    client.put(f"{API}/me/availability", json={**week(), "slots": []}, headers=a)
    assert client.get(f"{API}/me/availability", params=week(), headers=a).json() == []


def test_ce_qui_deborde_de_la_semaine_est_garde(client, login):
    a = login(A)
    wide = {"from": iso(day(0, 0)), "to": iso(day(14, 0))}
    client.put(f"{API}/me/availability", json={**wide, "slots": [{"slot_start": iso(day(6, 20)), "slot_end": iso(day(7, 2))}]}, headers=a)
    client.put(f"{API}/me/availability", json={**week(), "slots": []}, headers=a)
    got = client.get(f"{API}/me/availability", params=wide, headers=a).json()
    assert got == [{"slot_start": iso(day(7, 0)).replace("+00:00", "Z"), "slot_end": iso(day(7, 2)).replace("+00:00", "Z")}]


def test_creneau_hors_periode_refuse(client, login):
    a = login(A)
    r = client.put(f"{API}/me/availability", json={**week(), "slots": [{"slot_start": iso(day(9, 18)), "slot_end": iso(day(9, 20))}]}, headers=a)
    assert r.status_code == 422


def test_dispos_des_amis_seulement(client, login, befriend, me_id):
    a, b, stranger = login(A), login(B), login(D)
    befriend(a, b)
    for h in (b, stranger):
        client.put(f"{API}/me/availability", json={**week(), "slots": [{"slot_start": iso(day(2, 18)), "slot_end": iso(day(2, 22))}]}, headers=h)
    r = client.get(f"{API}/friends/availability", params={**week(), "ids": f"{me_id(b)},{me_id(stranger)}"}, headers=a).json()
    assert list(r) == [me_id(b)]
    assert set(r[me_id(b)][0]) == {"slot_start", "slot_end"}


def test_apercu_du_matching(client, login, befriend, me_id):
    a, b = login(A), login(B)
    befriend(a, b)
    for h in (a, b):
        client.put(f"{API}/me/availability", json={**week(), "slots": [{"slot_start": iso(day(3, 18)), "slot_end": iso(day(3, 21))}]}, headers=h)
    r = client.post(f"{API}/matching/preview", json={"invitee_ids": [me_id(b)], "search_from": iso(day(1, 0)), "search_to": iso(day(6, 0)), "duration_min": 120}, headers=a)
    assert r.status_code == 200 and r.json()["complete"] is True and len(r.json()["slots"]) == 1
