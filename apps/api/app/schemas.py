"""Schémas Pydantic : forme exacte des corps de requête et de réponse du contrat."""
from datetime import datetime, timezone
from typing import Annotated, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, model_validator

PHONE_E164 = r"^\+[1-9][0-9]{7,14}$"
PHONE_HASH = r"^[0-9a-f]{64}$"


def to_utc(value: datetime) -> datetime:
    """Datetime reçu (avec ou sans fuseau) → UTC naïf, comme en base. Sans fuseau = déjà UTC."""
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def iso(value: datetime) -> str:
    """UTC naïf (base) → ISO 8601 avec `Z`."""
    return value.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")


# Sortie : ISO 8601 en UTC avec `Z`. Les entrées passent par `to_utc` dans les validateurs.
UtcDateTime = Annotated[datetime, PlainSerializer(iso, return_type=str)]


class Model(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Auth ----------

class OtpRequest(Model):
    phone_e164: str = Field(pattern=PHONE_E164)


class OtpVerify(Model):
    phone_e164: str = Field(pattern=PHONE_E164)
    code: str = Field(pattern=r"^[0-9]{6}$")


class RefreshBody(Model):
    refresh_token: str = Field(min_length=10, max_length=200)


class Tokens(Out):
    access_token: str
    refresh_token: str


# ---------- Users ----------

class PublicUser(Out):
    id: UUID
    display_name: str
    avatar_url: Optional[str]


class Me(PublicUser):
    phone_e164: str
    city: Optional[str]
    theme: Literal["light", "dim", "dark"]
    is_private: bool
    ensemble_unlocked: bool


class MePatch(Model):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    city: Optional[str] = Field(default=None, max_length=100)
    theme: Optional[Literal["light", "dim", "dark"]] = None
    is_private: Optional[bool] = None

    @model_validator(mode="after")
    def _not_empty(self):
        if not self.model_fields_set:
            raise ValueError("au moins un champ à modifier")
        if "display_name" in self.model_fields_set and self.display_name is None:
            raise ValueError("display_name ne peut pas être vide")
        for f in ("theme", "is_private"):
            if f in self.model_fields_set and getattr(self, f) is None:
                raise ValueError(f"{f} ne peut pas être null")
        return self


Circle = Literal["intime", "proche", "large"]


class Friend(PublicUser):
    status: Literal["pending", "accepted", "blocked"]
    circle: Circle
    note: Optional[str]


class ContactMatchBody(Model):
    phone_hashes: list[Annotated[str, Field(pattern=PHONE_HASH)]] = Field(max_length=2000)


class ContactMatch(Out):
    phone_hash: str
    user: PublicUser


class FriendRequestCreate(Model):
    user_id: UUID
    circle: Optional[Circle] = None


class FriendRequestPatch(Model):
    status: Optional[Literal["accepted", "declined", "blocked"]] = None
    circle: Optional[Circle] = None

    @model_validator(mode="after")
    def _not_empty(self):
        if self.status is None and self.circle is None:
            raise ValueError("status ou circle attendu")
        return self


# ---------- Hangouts ----------

class Slot(Model):
    start: datetime
    end: datetime

    @model_validator(mode="after")
    def _order(self):
        self.start, self.end = to_utc(self.start), to_utc(self.end)
        if self.start >= self.end:
            raise ValueError("start doit précéder end")
        return self


class SlotOut(Out):
    start: UtcDateTime
    end: UtcDateTime


class AvailabilityIn(Model):
    slot_start: datetime
    slot_end: datetime

    @model_validator(mode="after")
    def _order(self):
        self.slot_start, self.slot_end = to_utc(self.slot_start), to_utc(self.slot_end)
        if self.slot_start >= self.slot_end:
            raise ValueError("slot_start doit précéder slot_end")
        return self


class AvailabilityOut(Out):
    slot_start: UtcDateTime
    slot_end: UtcDateTime


class AvailabilitiesPut(Model):
    slots: list[AvailabilityIn] = Field(max_length=500)


class WeekAvailability(Model):
    from_: datetime = Field(alias="from")
    to: datetime
    slots: list[AvailabilityIn] = Field(max_length=500)

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    @model_validator(mode="after")
    def _window(self):
        self.from_, self.to = to_utc(self.from_), to_utc(self.to)
        if self.from_ >= self.to:
            raise ValueError("from doit précéder to")
        if (self.to - self.from_).days > 31:
            raise ValueError("période de 31 jours au plus")
        for s in self.slots:
            if s.slot_start < self.from_ or s.slot_end > self.to:
                raise ValueError("chaque créneau doit tenir dans [from, to[")
        return self


class Participant(Out):
    user: Optional[PublicUser]
    invite_label: Optional[str]
    status: Literal["invited", "accepted", "declined", "maybe"]
    responded_at: Optional[UtcDateTime]


class GeoPoint(Out):
    lat: float
    lng: float


class Hangout(Out):
    id: UUID
    creator: PublicUser
    title: str
    category: Optional[str]
    kind: Literal["in_person", "video", "spontaneous"]
    status: Literal["draft", "pending", "confirmed", "cancelled", "done"]
    duration_min: int
    search_from: Optional[UtcDateTime]
    search_to: Optional[UtcDateTime]
    confirmed_start: Optional[UtcDateTime]
    confirmed_end: Optional[UtcDateTime]
    place_name: Optional[str]
    place_geo: Optional[GeoPoint]
    video_url: Optional[str]
    description: Optional[str]
    image_url: Optional[str]
    participants: list[Participant]
    created_at: UtcDateTime


class _Window(Model):
    @model_validator(mode="after")
    def _window(self):
        for f in ("search_from", "search_to"):
            if getattr(self, f, None) is not None:
                setattr(self, f, to_utc(getattr(self, f)))
        if getattr(self, "search_from", None) and getattr(self, "search_to", None) and self.search_from >= self.search_to:
            raise ValueError("search_from doit précéder search_to")
        return self


class HangoutCreate(_Window):
    title: str = Field(min_length=1, max_length=200)
    category: Optional[str] = Field(default=None, max_length=40)
    kind: Literal["in_person", "video", "spontaneous"] = "in_person"
    duration_min: int = Field(ge=15, le=1440)
    search_from: datetime
    search_to: datetime
    place_name: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None, max_length=280)
    invitee_ids: list[UUID] = Field(min_length=1)


class HangoutPatch(_Window):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    category: Optional[str] = Field(default=None, max_length=40)
    duration_min: Optional[int] = Field(default=None, ge=15, le=1440)
    search_from: Optional[datetime] = None
    search_to: Optional[datetime] = None
    place_name: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None, max_length=280)

    @model_validator(mode="after")
    def _not_empty(self):
        if not self.model_fields_set:
            raise ValueError("au moins un champ à modifier")
        for f in ("title", "duration_min", "search_from", "search_to"):
            if f in self.model_fields_set and getattr(self, f) is None:
                raise ValueError(f"{f} ne peut pas être null")
        return self


class Respond(Model):
    status: Literal["accepted", "declined", "maybe"]


class MatchingResult(Out):
    slots: list[SlotOut]
    participant_ids: list[UUID]
    complete: bool


class MatchingPreview(_Window):
    invitee_ids: list[UUID] = Field(max_length=15)
    search_from: datetime
    search_to: datetime
    duration_min: int = Field(ge=15, le=1440)


# ---------- L3 / L4 / L5 / L6 / L7 ----------

class InviteCreate(Model):
    label: str = Field(min_length=1, max_length=100)


class InviteLinkOut(Out):
    token: str
    url: str
    expires_at: UtcDateTime


class InviteClaim(Model):
    token: str = Field(min_length=8, max_length=64)


class ShareCreate(Model):
    recipient_ids: list[UUID] = Field(min_length=1, max_length=15)
    duration_min: int = Field(ge=15, le=240)


class LocationShareOut(Out):
    id: UUID
    recipient_ids: list[UUID]
    started_at: UtcDateTime
    expires_at: UtcDateTime


class DeviceIn(Model):
    token: str = Field(min_length=10, max_length=4096)
    platform: Literal["ios", "android"]


class PurchaseVerify(Model):
    kind: Literal["store_receipt", "physical_code"]
    value: str = Field(min_length=1, max_length=10000)


class EventItem(Out):
    id: UUID
    organizer: PublicUser
    title: str
    description: Optional[str]
    city: str
    place_name: Optional[str]
    starts_at: UtcDateTime
    ends_at: Optional[UtcDateTime]
    capacity: Optional[int]
    is_paid: bool
    is_public: bool
    image_url: Optional[str]
    joined: bool
