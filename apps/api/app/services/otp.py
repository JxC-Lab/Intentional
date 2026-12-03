"""Envoi et vérification des codes de connexion (§4 : Twilio Verify).

- `console` (développement) : le code est journalisé et stocké hashé dans `otp_codes`.
  `OTP_DEV_CODE` fixe le code pour tous les numéros (tests, démo) ; interdit en production.
- `twilio` : Twilio Verify envoie le SMS et vérifie le code ; rien n'est stocké chez nous.
"""
import logging
import secrets
from datetime import timedelta

import httpx
from sqlalchemy.orm import Session

from app import config, models
from app.errors import ApiError
from app.security import phone_hash, same, sha256

log = logging.getLogger("intentional.otp")
TWILIO_URL = "https://verify.twilio.com/v2/Services/{sid}/{action}"


def send(db: Session, phone_e164: str) -> None:
    if config.OTP_PROVIDER == "twilio":
        _twilio("Verifications", {"To": phone_e164, "Channel": "sms"})
        return
    code = config.OTP_DEV_CODE or f"{secrets.randbelow(1_000_000):06d}"
    key = phone_hash(phone_e164)
    row = db.get(models.OtpCode, key) or models.OtpCode(phone_hash=key)
    row.code_hash = sha256(f"{key}:{code}")
    row.expires_at = models.utcnow() + timedelta(minutes=config.OTP_TTL_MINUTES)
    row.attempts = 0
    db.merge(row)
    db.commit()
    log.warning("Code OTP pour %s : %s (fournisseur console, développement uniquement)", phone_e164[:-4] + "••••", code)


def check(db: Session, phone_e164: str, code: str) -> bool:
    if config.OTP_PROVIDER == "twilio":
        return _twilio("VerificationCheck", {"To": phone_e164, "Code": code}).get("status") == "approved"
    key = phone_hash(phone_e164)
    row = db.get(models.OtpCode, key)
    if row is None or row.expires_at <= models.utcnow() or row.attempts >= config.OTP_MAX_ATTEMPTS:
        return False
    if same(row.code_hash, sha256(f"{key}:{code}")):
        db.delete(row)
        db.commit()
        return True
    row.attempts += 1
    db.commit()
    return False


def _twilio(action: str, data: dict) -> dict:
    url = TWILIO_URL.format(sid=config.TWILIO_VERIFY_SERVICE_SID, action=action)
    try:
        r = httpx.post(url, data=data, auth=(config.TWILIO_ACCOUNT_SID, config.TWILIO_AUTH_TOKEN), timeout=10)
    except httpx.HTTPError:
        raise ApiError(503, "sms_unavailable", "Envoi du SMS impossible pour le moment")
    if r.status_code == 404 and action == "VerificationCheck":
        return {}  # aucun code en cours pour ce numéro
    if r.status_code == 429:
        raise ApiError(429, "rate_limited", "Trop de tentatives, réessaie plus tard")
    if r.status_code >= 400:
        log.error("Twilio Verify %s : %s %s", action, r.status_code, r.text[:200])
        raise ApiError(503, "sms_unavailable", "Envoi du SMS impossible pour le moment")
    return r.json()
