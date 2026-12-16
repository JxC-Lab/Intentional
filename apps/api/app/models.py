"""Modèle de données (cahier des charges §5), aligné sur le contrat `packages/contract/openapi.yaml`.

Écarts assumés avec le SQL du §5, pour que les tests tournent sur SQLite comme sur PostgreSQL :
- statuts en VARCHAR + contrainte CHECK au lieu d'ENUM PostgreSQL ;
- positions des évènements en `lat` / `lng` (float) au lieu de PostGIS ; la recherche par rayon
  filtre d'abord par boîte englobante en SQL puis par distance exacte en Python ;
- dates stockées en UTC « naïves » (sans fuseau), converties en ISO 8601 avec `Z` à la sortie.

Champs ajoutés par les maquettes (proposés dans le contrat) : `users.avatar_url`,
`friendships.circle`, `hangouts.category`, `hangouts.description`, `hangouts.image_url`,
`hangout_participants.invite_label`, `events.is_paid`, `events.is_public`, `events.image_url`.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean, CheckConstraint, Column, DateTime, Float, ForeignKey, Index, Integer, String, Text,
    UniqueConstraint, Uuid,
)
from sqlalchemy.orm import relationship

from app.database import Base

HANGOUT_STATUSES = ("draft", "pending", "confirmed", "cancelled", "done")
HANGOUT_KINDS = ("in_person", "video", "spontaneous")
PARTICIPANT_STATUSES = ("invited", "accepted", "declined", "maybe")
FRIENDSHIP_STATUSES = ("pending", "accepted", "blocked")
CIRCLES = ("intime", "proche", "large")
THEMES = ("light", "dim", "dark")
MAX_INVITEES = 15  # RM-02 : 16 participant·es avec la personne qui crée


def utcnow() -> datetime:
    """Heure UTC sans fuseau (toutes les colonnes DateTime sont en UTC)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(v) for v in values)})"


class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint(_in("theme", THEMES), name="ck_users_theme"),)

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    display_name = Column(String(100), nullable=False)
    phone_e164 = Column(String(20), nullable=False, unique=True)
    phone_hash = Column(String(64), nullable=False, unique=True)
    avatar_url = Column(String(500), nullable=True)
    city = Column(String(100), nullable=True)
    theme = Column(String(10), nullable=False, default="light")
    is_private = Column(Boolean, nullable=False, default=True)
    ensemble_unlocked = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=utcnow)
    # Suppression logique (RGPD) : purge définitive sous 30 jours (scripts/purge_deleted.py).
    deleted_at = Column(DateTime, nullable=True)


class RefreshToken(Base):
    """Refresh tokens stockés hashés (SHA-256), révocables, avec rotation à chaque usage."""
    __tablename__ = "refresh_tokens"

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True)
    created_at = Column(DateTime, nullable=False, default=utcnow)
    expires_at = Column(DateTime, nullable=False)
    revoked_at = Column(DateTime, nullable=True)


class OtpCode(Base):
    """Codes OTP du fournisseur « console » (développement). Avec Twilio Verify, Twilio les garde."""
    __tablename__ = "otp_codes"

    phone_hash = Column(String(64), primary_key=True)
    code_hash = Column(String(64), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    attempts = Column(Integer, nullable=False, default=0)


class Friendship(Base):
    """Relation vue depuis `user_id` : une ligne par sens une fois acceptée, chacun·e son cercle."""
    __tablename__ = "friendships"
    __table_args__ = (
        CheckConstraint("user_id <> friend_id", name="ck_friendships_not_self"),
        CheckConstraint(_in("status", FRIENDSHIP_STATUSES), name="ck_friendships_status"),
        CheckConstraint(_in("circle", CIRCLES), name="ck_friendships_circle"),
    )

    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    friend_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    status = Column(String(10), nullable=False, default="pending")
    circle = Column(String(10), nullable=False, default="proche")
    created_at = Column(DateTime, nullable=False, default=utcnow)

    friend = relationship("User", foreign_keys=[friend_id])


class Hangout(Base):
    __tablename__ = "hangouts"
    __table_args__ = (
        CheckConstraint(_in("status", HANGOUT_STATUSES), name="ck_hangouts_status"),
        CheckConstraint(_in("kind", HANGOUT_KINDS), name="ck_hangouts_kind"),
        CheckConstraint("duration_min BETWEEN 15 AND 1440", name="ck_hangouts_duration"),
        CheckConstraint("search_to IS NULL OR search_from < search_to", name="ck_hangouts_window"),
        CheckConstraint("confirmed_end IS NULL OR confirmed_start < confirmed_end", name="ck_hangouts_confirmed"),
        CheckConstraint("status <> 'confirmed' OR confirmed_start IS NOT NULL", name="ck_hangouts_confirmed_has_start"),
    )

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    creator_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    category = Column(String(40), nullable=True)
    kind = Column(String(20), nullable=False, default="in_person")
    status = Column(String(20), nullable=False, default="pending")
    duration_min = Column(Integer, nullable=False, default=60)
    search_from = Column(DateTime, nullable=True)
    search_to = Column(DateTime, nullable=True)
    confirmed_start = Column(DateTime, nullable=True)
    confirmed_end = Column(DateTime, nullable=True)
    place_name = Column(String(200), nullable=True)
    place_lat = Column(Float, nullable=True)
    place_lng = Column(Float, nullable=True)
    video_url = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, nullable=False, default=utcnow)

    creator = relationship("User")
    participants = relationship("HangoutParticipant", back_populates="hangout", cascade="all, delete-orphan", order_by="HangoutParticipant.created_at")


class HangoutParticipant(Base):
    __tablename__ = "hangout_participants"
    __table_args__ = (
        UniqueConstraint("hangout_id", "user_id", name="uq_hangout_user"),
        CheckConstraint(_in("status", PARTICIPANT_STATUSES), name="ck_participants_status"),
        CheckConstraint("user_id IS NOT NULL OR invite_label IS NOT NULL", name="ck_participants_who"),
    )

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    hangout_id = Column(Uuid, ForeignKey("hangouts.id", ondelete="CASCADE"), nullable=False, index=True)
    # NULL tant que la personne invitée par lien n'a pas de compte (L3).
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    invite_label = Column(String(100), nullable=True)
    status = Column(String(10), nullable=False, default="invited")
    responded_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=utcnow)

    hangout = relationship("Hangout", back_populates="participants")
    user = relationship("User")


class Availability(Base):
    """Plage libre. `hangout_id` NULL = disponibilité générale (Agenda)."""
    __tablename__ = "availabilities"
    __table_args__ = (
        CheckConstraint("slot_start < slot_end", name="ck_availabilities_order"),
        Index("idx_avail_user_time", "user_id", "slot_start", "slot_end"),
    )

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    hangout_id = Column(Uuid, ForeignKey("hangouts.id", ondelete="CASCADE"), nullable=True)
    slot_start = Column(DateTime, nullable=False)
    slot_end = Column(DateTime, nullable=False)
    source = Column(String(10), nullable=False, default="manual")


class InviteLink(Base):
    __tablename__ = "invite_links"

    token = Column(String(32), primary_key=True)
    hangout_id = Column(Uuid, ForeignKey("hangouts.id", ondelete="CASCADE"), nullable=False)
    inviter_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    participant_id = Column(Uuid, ForeignKey("hangout_participants.id", ondelete="CASCADE"), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)

    hangout = relationship("Hangout")
    participant = relationship("HangoutParticipant")


class LocationShare(Base):
    """Métadonnées d'un partage. Les positions ne sont jamais écrites en base (§8)."""
    __tablename__ = "location_shares"
    __table_args__ = (CheckConstraint("expires_at > started_at", name="ck_shares_duration"),)

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    hangout_id = Column(Uuid, ForeignKey("hangouts.id", ondelete="CASCADE"), nullable=True)
    started_at = Column(DateTime, nullable=False, default=utcnow)
    expires_at = Column(DateTime, nullable=False)
    stopped_at = Column(DateTime, nullable=True)

    recipients = relationship("LocationShareRecipient", cascade="all, delete-orphan")


class LocationShareRecipient(Base):
    __tablename__ = "location_share_recipients"

    share_id = Column(Uuid, ForeignKey("location_shares.id", ondelete="CASCADE"), primary_key=True)
    recipient_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("capacity IS NULL OR capacity > 0", name="ck_events_capacity"),
        CheckConstraint("ends_at IS NULL OR starts_at < ends_at", name="ck_events_order"),
        Index("idx_events_city_time", "city", "starts_at"),
        Index("idx_events_geo", "lat", "lng"),
    )

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    organizer_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    city = Column(String(100), nullable=False)
    place_name = Column(String(200), nullable=True)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    starts_at = Column(DateTime, nullable=False)
    ends_at = Column(DateTime, nullable=True)
    capacity = Column(Integer, nullable=True)
    is_paid = Column(Boolean, nullable=False, default=False)
    is_public = Column(Boolean, nullable=False, default=True)
    image_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, nullable=False, default=utcnow)

    organizer = relationship("User")


class EventAttendee(Base):
    __tablename__ = "event_attendees"

    event_id = Column(Uuid, ForeignKey("events.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    joined_at = Column(DateTime, nullable=False, default=utcnow)


class Purchase(Base):
    __tablename__ = "purchases"
    __table_args__ = (
        CheckConstraint("product IN ('ensemble_pdf', 'ensemble_physical')", name="ck_purchases_product"),
        # NULL pour un code de la version physique : le paiement est enregistré par Stripe.
        CheckConstraint("amount_cents IS NULL OR amount_cents > 0", name="ck_purchases_amount"),
    )

    id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    # NULL une fois le compte purgé : l'achat reste pour la comptabilité, sans donnée personnelle.
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    product = Column(String(30), nullable=False)
    amount_cents = Column(Integer, nullable=True)
    currency = Column(String(3), nullable=False, default="EUR")
    provider_ref = Column(String(100), nullable=False, unique=True)
    created_at = Column(DateTime, nullable=False, default=utcnow)


class DeviceToken(Base):
    __tablename__ = "device_tokens"
    __table_args__ = (CheckConstraint("platform IN ('ios', 'android')", name="ck_devices_platform"),)

    token = Column(Text, primary_key=True)
    user_id = Column(Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    platform = Column(String(10), nullable=False)
    updated_at = Column(DateTime, nullable=False, default=utcnow, onupdate=utcnow)
