"""Configuration lue dans l'environnement (fichier `.env` en local, variables du PaaS en production).

Toutes les variables sont décrites dans `.env.example`.
"""
import os

from dotenv import load_dotenv

load_dotenv()


def _int(name: str, default: int) -> int:
    return int(os.getenv(name, default))


ENV = os.getenv("ENV", "development")  # development · test · production

# Pas de valeur par défaut : une clé publique sur GitHub permettrait de forger des jetons.
SECRET_KEY = os.getenv("SECRET_KEY", "")
if len(SECRET_KEY) < 32:
    raise RuntimeError(
        "SECRET_KEY manquante ou trop courte (32 caractères minimum). "
        "Génère-en une avec : python -c \"import secrets; print(secrets.token_urlsafe(48))\""
    )

# Jetons (§4) : access 15 min, refresh 30 jours avec rotation.
ACCESS_TOKEN_MINUTES = _int("ACCESS_TOKEN_MINUTES", 15)
REFRESH_TOKEN_DAYS = _int("REFRESH_TOKEN_DAYS", 30)

# Sel du hash des numéros (§10). Doit être identique côté app (EXPO_PUBLIC_PHONE_HASH_SALT).
PHONE_HASH_SALT = os.getenv("PHONE_HASH_SALT", "intentional-dev-salt")

# OTP : "console" (code journalisé, développement) ou "twilio" (Twilio Verify).
OTP_PROVIDER = os.getenv("OTP_PROVIDER", "console")
# En développement et en test uniquement : code fixe accepté pour tous les numéros.
OTP_DEV_CODE = os.getenv("OTP_DEV_CODE") or None
OTP_TTL_MINUTES = _int("OTP_TTL_MINUTES", 10)
OTP_MAX_ATTEMPTS = _int("OTP_MAX_ATTEMPTS", 5)
TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_VERIFY_SERVICE_SID = os.getenv("TWILIO_VERIFY_SERVICE_SID", "")

if ENV == "production" and OTP_DEV_CODE:
    raise RuntimeError("OTP_DEV_CODE est interdit en production.")
if OTP_PROVIDER == "twilio" and not (TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID):
    raise RuntimeError("OTP_PROVIDER=twilio demande TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN et TWILIO_VERIFY_SERVICE_SID.")

# Adresse publique utilisée dans les liens d'invitation (L3).
PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", "https://intentional.app").rstrip("/")
INVITE_TTL_DAYS = _int("INVITE_TTL_DAYS", 14)

# #Ensemble (L6) : codes de la version physique, séparés par des virgules, chacun utilisable une fois.
ENSEMBLE_CODES = {c.strip().upper() for c in os.getenv("ENSEMBLE_CODES", "").split(",") if c.strip()}

# CORS : origines autorisées, séparées par des virgules. "*" sans risque : l'auth passe par un header.
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
