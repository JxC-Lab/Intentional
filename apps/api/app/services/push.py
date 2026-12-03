"""Notifications push (L5).

`PUSH_PROVIDER=expo` envoie via l'API Expo Push (jetons `ExponentPushToken[…]` obtenus avec
`expo-notifications`), qui relaie vers FCM et APNs. `none` (par défaut, et en test) ne fait que
journaliser. Les envois partent en tâche de fond : une panne du service push ne bloque jamais l'API.
"""
import logging
import os
import uuid

import httpx

from app import models
from app.database import SessionLocal

log = logging.getLogger("intentional.push")
PROVIDER = os.getenv("PUSH_PROVIDER", "none")
EXPO_URL = "https://exp.host/--/api/v2/push/send"


def notify(user_ids: list[uuid.UUID], title: str, body: str, data: dict | None = None) -> None:
    if not user_ids:
        return
    if PROVIDER != "expo":
        log.info("Push (%s) à %d personne(s) : %s", PROVIDER, len(user_ids), title)
        return
    db = SessionLocal()
    try:
        tokens = [t for (t,) in db.query(models.DeviceToken.token).filter(models.DeviceToken.user_id.in_(user_ids))]
    finally:
        db.close()
    if not tokens:
        return
    messages = [{"to": t, "title": title, "body": body, "data": data or {}, "sound": "default"} for t in tokens if t.startswith("ExponentPushToken")]
    for i in range(0, len(messages), 100):
        try:
            httpx.post(EXPO_URL, json=messages[i:i + 100], timeout=10)
        except httpx.HTTPError as e:
            log.warning("Envoi push impossible : %s", e)
