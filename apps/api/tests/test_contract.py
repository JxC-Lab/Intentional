"""Les réponses réelles de l'API respectent les schémas du contrat (packages/contract/openapi.yaml)."""
from pathlib import Path

import pytest
import yaml
from jsonschema import Draft202012Validator

from test_hangouts import A, B, C, create, day, iso

from conftest import API

SPEC = yaml.safe_load((Path(__file__).resolve().parents[3] / "packages" / "contract" / "openapi.yaml").read_text(encoding="utf-8"))


def schema_for(method: str, template: str, status: int):
    responses = SPEC["paths"][template][method.lower()]["responses"]
    resp = responses.get(str(status))
    assert resp is not None, f"{method} {template} : statut {status} absent du contrat"
    if "$ref" in resp:
        resp = SPEC["components"]["responses"][resp["$ref"].rsplit("/", 1)[1]]
    content = resp.get("content", {}).get("application/json")
    return content and content["schema"]


def check(r, method: str, template: str):
    schema = schema_for(method, template, r.status_code)
    if schema is None:
        assert not r.content, f"{method} {template} : corps inattendu"
        return
    Draft202012Validator({**schema, "components": SPEC["components"]}).validate(r.json())


@pytest.fixture()
def world(client, login, befriend, me_id):
    a, b, c = login(A, "Chloé"), login(B, "Jaad"), login(C, "Marie")
    befriend(a, b)
    return a, b, c, me_id(b)


def test_l1(client, login, world):
    a, b, c, bid = world
    r = client.post(f"{API}/auth/otp/request", json={"phone_e164": "+33612345678"}); check(r, "POST", "/auth/otp/request")
    r = client.post(f"{API}/auth/otp/verify", json={"phone_e164": "+33612345678", "code": "123456"}); check(r, "POST", "/auth/otp/verify")
    r = client.post(f"{API}/auth/otp/verify", json={"phone_e164": "+33612345678", "code": "000000"}); check(r, "POST", "/auth/otp/verify")
    tokens = client.post(f"{API}/auth/otp/verify", json={"phone_e164": "+33612345678", "code": "123456"})
    client.post(f"{API}/auth/otp/request", json={"phone_e164": "+33612345678"})
    tokens = client.post(f"{API}/auth/otp/verify", json={"phone_e164": "+33612345678", "code": "123456"}).json()
    r = client.post(f"{API}/auth/refresh", json={"refresh_token": tokens["refresh_token"]}); check(r, "POST", "/auth/refresh")
    check(client.get(f"{API}/users/me", headers=a), "GET", "/users/me")
    check(client.patch(f"{API}/users/me", json={"city": "Lille"}, headers=a), "PATCH", "/users/me")
    check(client.get(f"{API}/users/me/export", headers=a), "GET", "/users/me/export")
    check(client.get(f"{API}/friends", headers=a), "GET", "/friends")
    check(client.post(f"{API}/contacts/match", json={"phone_hashes": ["0" * 64]}, headers=a), "POST", "/contacts/match")
    check(client.post(f"{API}/friends/requests", json={"user_id": client.get(f"{API}/users/me", headers=c).json()["id"]}, headers=a), "POST", "/friends/requests")


def test_l2_et_agenda(client, world):
    a, b, c, bid = world
    r = create(client, a, [bid]); check(r, "POST", "/hangouts")
    hid = r.json()["id"]
    check(client.get(f"{API}/hangouts", headers=b), "GET", "/hangouts")
    check(client.get(f"{API}/hangouts/{hid}", headers=b), "GET", "/hangouts/{id}")
    check(client.get(f"{API}/hangouts/{hid}", headers=c), "GET", "/hangouts/{id}")
    check(client.patch(f"{API}/hangouts/{hid}", json={"title": "Brunch"}, headers=a), "PATCH", "/hangouts/{id}")
    slots = {"slots": [{"slot_start": iso(day(2, 17)), "slot_end": iso(day(2, 22))}]}
    check(client.put(f"{API}/hangouts/{hid}/availabilities", json=slots, headers=a), "PUT", "/hangouts/{id}/availabilities")
    client.put(f"{API}/hangouts/{hid}/availabilities", json=slots, headers=b)
    m = client.get(f"{API}/hangouts/{hid}/matching", headers=a); check(m, "GET", "/hangouts/{id}/matching")
    check(client.post(f"{API}/hangouts/{hid}/respond", json={"status": "accepted"}, headers=b), "POST", "/hangouts/{id}/respond")
    check(client.post(f"{API}/hangouts/{hid}/confirm", json=m.json()["slots"][0], headers=a), "POST", "/hangouts/{id}/confirm")
    week = {"from": iso(day(0, 0)), "to": iso(day(7, 0))}
    check(client.put(f"{API}/me/availability", json={**week, "slots": slots["slots"]}, headers=a), "PUT", "/me/availability")
    check(client.get(f"{API}/me/availability", params=week, headers=a), "GET", "/me/availability")
    check(client.get(f"{API}/friends/availability", params={**week, "ids": bid}, headers=a), "GET", "/friends/availability")
    body = {"invitee_ids": [bid], "search_from": iso(day(1, 0)), "search_to": iso(day(6, 0)), "duration_min": 60}
    check(client.post(f"{API}/matching/preview", json=body, headers=a), "POST", "/matching/preview")
    check(client.delete(f"{API}/hangouts/{hid}", headers=a), "DELETE", "/hangouts/{id}")


def test_l3_a_l7(client, world):
    a, b, c, bid = world
    hid = create(client, a, [bid]).json()["id"]
    r = client.post(f"{API}/hangouts/{hid}/invites", json={"label": "Lucie"}, headers=a); check(r, "POST", "/hangouts/{id}/invites")
    token = r.json()["token"]
    check(client.post(f"{API}/i/{token}/respond", json={"status": "maybe"}), "POST", "/i/{token}/respond")
    check(client.post(f"{API}/invites/claim", json={"token": token}, headers=c), "POST", "/invites/claim")
    r = client.post(f"{API}/location/shares", json={"recipient_ids": [bid], "duration_min": 30}, headers=a); check(r, "POST", "/location/shares")
    check(client.delete(f"{API}/location/shares/{r.json()['id']}", headers=a), "DELETE", "/location/shares/{id}")
    check(client.post(f"{API}/devices", json={"token": "ExponentPushToken[abcdefghij]", "platform": "android"}, headers=a), "POST", "/devices")
    check(client.post(f"{API}/purchases/verify", json={"kind": "physical_code", "value": "BOITE-0001"}, headers=a), "POST", "/purchases/verify")
    check(client.get(f"{API}/events", params={"lat": 50.63, "lng": 3.06, "radius": 3000}, headers=a), "GET", "/events")
    check(client.delete(f"{API}/users/me", headers=c), "DELETE", "/users/me")
