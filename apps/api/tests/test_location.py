import pytest
from starlette.websockets import WebSocketDisconnect

from test_hangouts import A, B, C

from conftest import API


def token(headers):
    return headers["Authorization"].split()[1]


def test_partage_limite_aux_amis_et_a_4h(client, login, befriend, me_id):
    a, b, stranger = login(A), login(B), login(C)
    befriend(a, b)
    assert client.post(f"{API}/location/shares", json={"recipient_ids": [me_id(stranger)], "duration_min": 60}, headers=a).json()["error"]["code"] == "not_a_friend"
    assert client.post(f"{API}/location/shares", json={"recipient_ids": [me_id(b)], "duration_min": 300}, headers=a).status_code == 422
    r = client.post(f"{API}/location/shares", json={"recipient_ids": [me_id(b)], "duration_min": 60}, headers=a)
    assert r.status_code == 201 and r.json()["recipient_ids"] == [me_id(b)]
    assert client.delete(f"{API}/location/shares/{r.json()['id']}", headers=b).status_code == 404
    assert client.delete(f"{API}/location/shares/{r.json()['id']}", headers=a).status_code == 204


def test_websocket_relaie_la_distance_aux_seuls_destinataires(client, login, befriend, me_id):
    a, b, c = login(A, "Chloé"), login(B, "Jaad"), login(C, "Marie")
    befriend(a, b)
    befriend(a, c)
    client.post(f"{API}/location/shares", json={"recipient_ids": [me_id(b)], "duration_min": 60}, headers=a)
    with client.websocket_connect(f"{API}/ws/location?token={token(b)}") as wb, \
         client.websocket_connect(f"{API}/ws/location?token={token(a)}") as wa:
        wb.send_json({"type": "position", "lat": 50.6366, "lng": 3.0635})   # Grand-Place
        wa.send_json({"type": "position", "lat": 50.6420, "lng": 3.0570})   # ~750 m plus loin
        update = wb.receive_json()
        assert update["user"]["display_name"] == "Chloé"
        assert update["distance_m"] % 100 == 0 and 500 <= update["distance_m"] <= 1000
        assert set(update) == {"share_id", "user", "distance_m", "place_name", "ts"}


def test_websocket_refuse_un_jeton_invalide(client):
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect(f"{API}/ws/location?token=faux") as ws:
            ws.receive_json()
