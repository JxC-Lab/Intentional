"""Alignement sur le contrat v1 (packages/contract/openapi.yaml) et le schéma du §5

Conserve les données existantes :
- users : `name` → `display_name` ; `phone` → `phone_e164` (normalisé en E.164, numéros français
  « 06… » → « +336… ») ; `phone_hash` calculé avec PHONE_HASH_SALT ; le mot de passe disparaît
  (connexion par SMS).
- hangouts : `hangout_type` → `category`, `mode` → `kind`, `start_at` / `end_at` → `search_from` /
  `search_to`, `confirmed_slot` → `confirmed_start` (+ 60 min pour `confirmed_end`), `message`
  reporté dans `description` s'il était vide.
- participant·es : `pending` → `invited`.
- Les personnes qui partageaient déjà un hangout deviennent ami·es (cercle « proche »), sinon elles
  ne pourraient plus s'inviter (seul·es les ami·es peuvent être invité·es).
- Nouvelles tables : refresh_tokens, otp_codes, friendships, invite_links, location_shares,
  location_share_recipients, events, event_attendees, purchases, device_tokens.

PostgreSQL uniquement, comme 0001 et 0002. Pas de retour arrière automatique : restaurer la
sauvegarde prise avant le déploiement.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-03
"""
import hashlib
import os
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

THEMES = "'light', 'dim', 'dark'"


def _fk_cascade(table: str, column: str, target: str) -> None:
    op.drop_constraint(f"{table}_{column}_fkey", table, type_="foreignkey")
    op.create_foreign_key(f"{table}_{column}_fkey", table, target, [column], ["id"], ondelete="CASCADE")


def _e164(phone: str) -> str:
    p = "".join(ch for ch in phone if ch.isdigit() or ch == "+")
    if p.startswith("+"):
        return p
    if p.startswith("00"):
        return "+" + p[2:]
    if p.startswith("0") and len(p) == 10:
        return "+33" + p[1:]
    return "+" + p


def upgrade() -> None:
    bind = op.get_bind()
    salt = os.getenv("PHONE_HASH_SALT", "intentional-dev-salt")

    # ---------- users ----------
    op.add_column("users", sa.Column("display_name", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("phone_e164", sa.String(20), nullable=True))
    op.add_column("users", sa.Column("phone_hash", sa.String(64), nullable=True))
    op.add_column("users", sa.Column("avatar_url", sa.String(500), nullable=True))
    op.add_column("users", sa.Column("city", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("theme", sa.String(10), nullable=False, server_default="light"))
    op.add_column("users", sa.Column("is_private", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.add_column("users", sa.Column("ensemble_unlocked", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("users", sa.Column("deleted_at", sa.DateTime(), nullable=True))
    for uid, name, phone in bind.execute(sa.text("SELECT id, name, phone FROM users")).fetchall():
        e164 = _e164(phone)
        bind.execute(
            sa.text("UPDATE users SET display_name = :n, phone_e164 = :p, phone_hash = :h WHERE id = :id"),
            {"n": name, "p": e164, "h": hashlib.sha256(f"{salt}{e164}".encode()).hexdigest(), "id": uid},
        )
    op.execute("UPDATE users SET created_at = now() WHERE created_at IS NULL")
    op.alter_column("users", "display_name", nullable=False)
    op.alter_column("users", "phone_e164", nullable=False)
    op.alter_column("users", "phone_hash", nullable=False)
    op.alter_column("users", "created_at", nullable=False)
    op.drop_constraint("users_phone_key", "users", type_="unique")
    for col in ("name", "phone", "hashed_password"):
        op.drop_column("users", col)
    op.create_unique_constraint("users_phone_e164_key", "users", ["phone_e164"])
    op.create_unique_constraint("users_phone_hash_key", "users", ["phone_hash"])
    op.create_check_constraint("ck_users_theme", "users", f"theme IN ({THEMES})")
    for col in ("theme", "is_private", "ensemble_unlocked"):
        op.alter_column("users", col, server_default=None)

    # ---------- hangouts ----------
    op.alter_column("hangouts", "hangout_type", new_column_name="category", type_=sa.String(40))
    op.alter_column("hangouts", "mode", new_column_name="kind")
    op.alter_column("hangouts", "start_at", new_column_name="search_from")
    op.alter_column("hangouts", "end_at", new_column_name="search_to")
    op.alter_column("hangouts", "confirmed_slot", new_column_name="confirmed_start")
    op.add_column("hangouts", sa.Column("duration_min", sa.Integer(), nullable=False, server_default="60"))
    op.add_column("hangouts", sa.Column("confirmed_end", sa.DateTime(), nullable=True))
    op.add_column("hangouts", sa.Column("place_lat", sa.Float(), nullable=True))
    op.add_column("hangouts", sa.Column("place_lng", sa.Float(), nullable=True))
    op.add_column("hangouts", sa.Column("video_url", sa.Text(), nullable=True))
    op.execute("UPDATE hangouts SET kind = CASE WHEN kind = 'spontaneous' THEN 'spontaneous' ELSE 'in_person' END")
    op.execute("UPDATE hangouts SET confirmed_end = confirmed_start + interval '60 minutes' WHERE confirmed_start IS NOT NULL")
    op.execute("UPDATE hangouts SET status = 'pending' WHERE status = 'confirmed' AND confirmed_start IS NULL")
    op.execute("UPDATE hangouts SET search_from = NULL, search_to = NULL WHERE search_from >= search_to")
    op.execute("UPDATE hangouts SET description = message WHERE description IS NULL AND message IS NOT NULL")
    op.execute("UPDATE hangouts SET created_at = now() WHERE created_at IS NULL")
    op.alter_column("hangouts", "created_at", nullable=False)
    op.alter_column("hangouts", "kind", server_default=None)
    op.alter_column("hangouts", "status", server_default=None)
    op.alter_column("hangouts", "duration_min", server_default=None)
    op.drop_column("hangouts", "message")
    op.drop_column("hangouts", "place_kind")
    _fk_cascade("hangouts", "creator_id", "users")
    op.create_check_constraint("ck_hangouts_status", "hangouts", "status IN ('draft', 'pending', 'confirmed', 'cancelled', 'done')")
    op.create_check_constraint("ck_hangouts_kind", "hangouts", "kind IN ('in_person', 'video', 'spontaneous')")
    op.create_check_constraint("ck_hangouts_duration", "hangouts", "duration_min BETWEEN 15 AND 1440")
    op.create_check_constraint("ck_hangouts_window", "hangouts", "search_to IS NULL OR search_from < search_to")
    op.create_check_constraint("ck_hangouts_confirmed", "hangouts", "confirmed_end IS NULL OR confirmed_start < confirmed_end")
    op.create_check_constraint("ck_hangouts_confirmed_has_start", "hangouts", "status <> 'confirmed' OR confirmed_start IS NOT NULL")

    # ---------- hangout_participants ----------
    op.alter_column("hangout_participants", "joined_at", new_column_name="created_at")
    op.execute("UPDATE hangout_participants SET created_at = now() WHERE created_at IS NULL")
    op.alter_column("hangout_participants", "created_at", nullable=False)
    op.alter_column("hangout_participants", "user_id", nullable=True)
    op.alter_column("hangout_participants", "status", type_=sa.String(10), server_default=None)
    op.add_column("hangout_participants", sa.Column("invite_label", sa.String(100), nullable=True))
    op.execute("UPDATE hangout_participants SET status = 'invited' WHERE status = 'pending'")
    _fk_cascade("hangout_participants", "hangout_id", "hangouts")
    _fk_cascade("hangout_participants", "user_id", "users")
    op.create_check_constraint("ck_participants_status", "hangout_participants", "status IN ('invited', 'accepted', 'declined', 'maybe')")
    op.create_check_constraint("ck_participants_who", "hangout_participants", "user_id IS NOT NULL OR invite_label IS NOT NULL")
    op.create_index("ix_hangout_participants_hangout_id", "hangout_participants", ["hangout_id"])
    op.create_index("ix_hangout_participants_user_id", "hangout_participants", ["user_id"])

    # ---------- availabilities ----------
    op.execute("DELETE FROM availabilities WHERE slot_start >= slot_end")
    op.alter_column("availabilities", "hangout_id", nullable=True)
    op.add_column("availabilities", sa.Column("source", sa.String(10), nullable=False, server_default="manual"))
    op.alter_column("availabilities", "source", server_default=None)
    _fk_cascade("availabilities", "user_id", "users")
    _fk_cascade("availabilities", "hangout_id", "hangouts")
    op.create_check_constraint("ck_availabilities_order", "availabilities", "slot_start < slot_end")
    op.create_index("idx_avail_user_time", "availabilities", ["user_id", "slot_start", "slot_end"])

    # ---------- nouvelles tables ----------
    uid = lambda name="user_id", **kw: sa.Column(name, sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), **kw)  # noqa: E731

    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.Uuid(), primary_key=True),
        uid(nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])

    op.create_table(
        "otp_codes",
        sa.Column("phone_hash", sa.String(64), primary_key=True),
        sa.Column("code_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
    )

    op.create_table(
        "friendships",
        uid(primary_key=True),
        uid("friend_id", primary_key=True),
        sa.Column("status", sa.String(10), nullable=False),
        sa.Column("circle", sa.String(10), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint("user_id <> friend_id", name="ck_friendships_not_self"),
        sa.CheckConstraint("status IN ('pending', 'accepted', 'blocked')", name="ck_friendships_status"),
        sa.CheckConstraint("circle IN ('intime', 'proche', 'large')", name="ck_friendships_circle"),
    )
    # Ami·es de fait : toute paire (créateur·rice, participant·e) d'un hangout existant.
    op.execute("""
        INSERT INTO friendships (user_id, friend_id, status, circle, created_at)
        SELECT DISTINCT a, b, 'accepted', 'proche', now() FROM (
            SELECT h.creator_id AS a, p.user_id AS b FROM hangouts h JOIN hangout_participants p ON p.hangout_id = h.id
            UNION
            SELECT p.user_id, h.creator_id FROM hangouts h JOIN hangout_participants p ON p.hangout_id = h.id
        ) pairs
        WHERE a IS NOT NULL AND b IS NOT NULL AND a <> b
    """)

    op.create_table(
        "invite_links",
        sa.Column("token", sa.String(32), primary_key=True),
        sa.Column("hangout_id", sa.Uuid(), sa.ForeignKey("hangouts.id", ondelete="CASCADE"), nullable=False),
        uid("inviter_id", nullable=False),
        sa.Column("participant_id", sa.Uuid(), sa.ForeignKey("hangout_participants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("used_at", sa.DateTime(), nullable=True),
    )

    op.create_table(
        "location_shares",
        sa.Column("id", sa.Uuid(), primary_key=True),
        uid(nullable=False),
        sa.Column("hangout_id", sa.Uuid(), sa.ForeignKey("hangouts.id", ondelete="CASCADE"), nullable=True),
        sa.Column("started_at", sa.DateTime(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("stopped_at", sa.DateTime(), nullable=True),
        sa.CheckConstraint("expires_at > started_at", name="ck_shares_duration"),
    )
    op.create_index("ix_location_shares_user_id", "location_shares", ["user_id"])
    op.create_table(
        "location_share_recipients",
        sa.Column("share_id", sa.Uuid(), sa.ForeignKey("location_shares.id", ondelete="CASCADE"), primary_key=True),
        uid("recipient_id", primary_key=True),
    )

    op.create_table(
        "events",
        sa.Column("id", sa.Uuid(), primary_key=True),
        uid("organizer_id", nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("city", sa.String(100), nullable=False),
        sa.Column("place_name", sa.String(200), nullable=True),
        sa.Column("lat", sa.Float(), nullable=False),
        sa.Column("lng", sa.Float(), nullable=False),
        sa.Column("starts_at", sa.DateTime(), nullable=False),
        sa.Column("ends_at", sa.DateTime(), nullable=True),
        sa.Column("capacity", sa.Integer(), nullable=True),
        sa.Column("is_paid", sa.Boolean(), nullable=False),
        sa.Column("is_public", sa.Boolean(), nullable=False),
        sa.Column("image_url", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint("capacity IS NULL OR capacity > 0", name="ck_events_capacity"),
        sa.CheckConstraint("ends_at IS NULL OR starts_at < ends_at", name="ck_events_order"),
    )
    op.create_index("idx_events_city_time", "events", ["city", "starts_at"])
    op.create_index("idx_events_geo", "events", ["lat", "lng"])
    op.create_table(
        "event_attendees",
        sa.Column("event_id", sa.Uuid(), sa.ForeignKey("events.id", ondelete="CASCADE"), primary_key=True),
        uid(primary_key=True),
        sa.Column("joined_at", sa.DateTime(), nullable=False),
    )

    op.create_table(
        "purchases",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("product", sa.String(30), nullable=False),
        sa.Column("amount_cents", sa.Integer(), nullable=True),
        sa.Column("currency", sa.String(3), nullable=False),
        sa.Column("provider_ref", sa.String(100), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint("product IN ('ensemble_pdf', 'ensemble_physical')", name="ck_purchases_product"),
        sa.CheckConstraint("amount_cents IS NULL OR amount_cents > 0", name="ck_purchases_amount"),
    )

    op.create_table(
        "device_tokens",
        sa.Column("token", sa.Text(), primary_key=True),
        uid(nullable=False),
        sa.Column("platform", sa.String(10), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint("platform IN ('ios', 'android')", name="ck_devices_platform"),
    )
    op.create_index("ix_device_tokens_user_id", "device_tokens", ["user_id"])


def downgrade() -> None:
    raise NotImplementedError("Migration non réversible : restaurer la sauvegarde prise avant le déploiement.")
