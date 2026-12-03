"""Purge RGPD (§10) : efface définitivement les comptes supprimés depuis plus de 30 jours.

    python scripts/purge_deleted.py          # à planifier une fois par jour (cron du PaaS)
    python scripts/purge_deleted.py --dry-run

Supprime aussi les jetons et codes expirés. Les hangouts créés par un compte purgé disparaissent
avec lui (ON DELETE CASCADE) ; ses achats sont anonymisés plutôt que supprimés (obligations
comptables).
"""
import sys
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import models  # noqa: E402
from app.database import SessionLocal  # noqa: E402

RETENTION = timedelta(days=30)


def main(dry_run: bool) -> None:
    db = SessionLocal()
    try:
        now = models.utcnow()
        users = db.query(models.User).filter(models.User.deleted_at.is_not(None), models.User.deleted_at < now - RETENTION).all()
        tokens = db.query(models.RefreshToken).filter((models.RefreshToken.expires_at < now) | (models.RefreshToken.revoked_at < now - timedelta(days=1)))
        codes = db.query(models.OtpCode).filter(models.OtpCode.expires_at < now)
        print(f"{len(users)} compte(s) à purger, {tokens.count()} jeton(s) et {codes.count()} code(s) expirés.")
        if dry_run:
            return
        for u in users:
            # Les clés étrangères font le reste : ON DELETE CASCADE partout, SET NULL sur les achats.
            db.delete(u)
        tokens.delete(synchronize_session=False)
        codes.delete(synchronize_session=False)
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    main("--dry-run" in sys.argv)
