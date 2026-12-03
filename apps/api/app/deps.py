from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app import models, security
from app.database import get_db
from app.errors import ApiError

bearer = HTTPBearer(auto_error=False)


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> models.User:
    if creds is None or creds.scheme.lower() != "bearer":
        raise ApiError(401, "unauthorized", "Authentification requise", {"WWW-Authenticate": "Bearer"})
    user = db.get(models.User, security.decode_access_token(creds.credentials))
    if user is None or user.deleted_at is not None:
        raise ApiError(401, "invalid_token", "Jeton invalide ou expiré", {"WWW-Authenticate": "Bearer"})
    return user
