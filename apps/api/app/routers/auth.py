"""L1 — connexion par code SMS (§6), jetons access + refresh."""
from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app import models, rate_limit, schemas, security
from app.database import get_db
from app.deps import current_user
from app.errors import ApiError
from app.services import otp

router = APIRouter(prefix="/auth", tags=["L1 — comptes et ami·es"])


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    return forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "?")


@router.post("/otp/request", status_code=204, response_class=Response)
def request_otp(body: schemas.OtpRequest, request: Request, db: Session = Depends(get_db)):
    """Envoie un code par SMS. Limité par numéro, par adresse IP et par préfixe pays (anti-pumping)."""
    key = security.phone_hash(body.phone_e164)
    rate_limit.check(f"otp:phone:{key}", limit=3, window_s=15 * 60)
    rate_limit.check(f"otp:ip:{_client_ip(request)}", limit=20, window_s=15 * 60)
    rate_limit.check(f"otp:prefix:{body.phone_e164[:4]}", limit=500, window_s=15 * 60)
    otp.send(db, body.phone_e164)


@router.post("/otp/verify", response_model=schemas.Tokens)
def verify_otp(body: schemas.OtpVerify, db: Session = Depends(get_db)):
    """Vérifie le code. Crée le compte au premier passage ; réactive un compte supprimé depuis
    moins de 30 jours (avant sa purge)."""
    rate_limit.check(f"otp:verify:{security.phone_hash(body.phone_e164)}", limit=10, window_s=15 * 60)
    if not otp.check(db, body.phone_e164, body.code):
        raise ApiError(400, "invalid_code", "Code invalide ou expiré")
    user = db.query(models.User).filter(models.User.phone_e164 == body.phone_e164).first()
    if user is None:
        user = models.User(
            display_name=f"Membre {body.phone_e164[-2:]}",
            phone_e164=body.phone_e164,
            phone_hash=security.phone_hash(body.phone_e164),
        )
        db.add(user)
        db.flush()
    elif user.deleted_at is not None:
        user.deleted_at = None
    tokens = security.issue_tokens(db, user.id)
    db.commit()
    return tokens


@router.post("/refresh", response_model=schemas.Tokens)
def refresh(body: schemas.RefreshBody, db: Session = Depends(get_db)):
    """Rotation : l'ancien refresh token est révoqué, un nouveau couple est renvoyé."""
    return security.rotate(db, body.refresh_token)


@router.post("/logout", status_code=204, response_class=Response)
def logout(body: schemas.RefreshBody, db: Session = Depends(get_db), user: models.User = Depends(current_user)):
    security.revoke(db, body.refresh_token, user.id)
