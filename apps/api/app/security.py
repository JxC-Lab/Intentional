"""Jetons et hachages (§10).

- Access token : JWT HS256 de 15 min, `sub` = id utilisateur, `typ` = "access".
- Refresh token : secret opaque de 256 bits, stocké hashé (SHA-256), 30 jours, rotation à chaque
  usage. Présenter un refresh token déjà révoqué révoque toute la session de la personne
  (détection de vol).
- Numéros : `phone_hash` = SHA-256(sel + E.164), le même calcul que l'app (`lib/hash.ts`).
"""
import hashlib
import hmac
import secrets
import uuid
from datetime import timedelta

import jwt
from sqlalchemy.orm import Session

from app import config, models
from app.errors import ApiError

ALGORITHM = "HS256"


def sha256(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def phone_hash(phone_e164: str) -> str:
    return sha256(f"{config.PHONE_HASH_SALT}{phone_e164}")


def same(a: str, b: str) -> bool:
    return hmac.compare_digest(a, b)


def create_access_token(user_id: uuid.UUID) -> str:
    now = models.utcnow()
    payload = {"sub": str(user_id), "typ": "access", "iat": now, "exp": now + timedelta(minutes=config.ACCESS_TOKEN_MINUTES)}
    return jwt.encode(payload, config.SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> uuid.UUID:
    try:
        payload = jwt.decode(token, config.SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("typ") != "access":
            raise ValueError
        return uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        raise ApiError(401, "invalid_token", "Jeton invalide ou expiré", {"WWW-Authenticate": "Bearer"})


def issue_tokens(db: Session, user_id: uuid.UUID) -> dict:
    refresh = secrets.token_urlsafe(32)
    db.add(models.RefreshToken(
        user_id=user_id, token_hash=sha256(refresh),
        expires_at=models.utcnow() + timedelta(days=config.REFRESH_TOKEN_DAYS),
    ))
    return {"access_token": create_access_token(user_id), "refresh_token": refresh}


def revoke_all(db: Session, user_id: uuid.UUID) -> None:
    now = models.utcnow()
    db.query(models.RefreshToken).filter(models.RefreshToken.user_id == user_id, models.RefreshToken.revoked_at.is_(None)).update({"revoked_at": now})


def rotate(db: Session, refresh: str) -> dict:
    row = db.query(models.RefreshToken).filter(models.RefreshToken.token_hash == sha256(refresh)).first()
    now = models.utcnow()
    if row is None or row.expires_at <= now:
        raise ApiError(401, "invalid_refresh_token", "Session expirée, reconnecte-toi")
    if row.revoked_at is not None:
        # Un jeton déjà utilisé revient : il a pu être volé. On coupe toute la session.
        revoke_all(db, row.user_id)
        db.commit()
        raise ApiError(401, "invalid_refresh_token", "Session expirée, reconnecte-toi")
    user = db.get(models.User, row.user_id)
    if user is None or user.deleted_at is not None:
        raise ApiError(401, "invalid_refresh_token", "Session expirée, reconnecte-toi")
    row.revoked_at = now
    tokens = issue_tokens(db, row.user_id)
    db.commit()
    return tokens


def revoke(db: Session, refresh: str, user_id: uuid.UUID) -> None:
    row = db.query(models.RefreshToken).filter(models.RefreshToken.token_hash == sha256(refresh), models.RefreshToken.user_id == user_id).first()
    if row and row.revoked_at is None:
        row.revoked_at = models.utcnow()
        db.commit()
