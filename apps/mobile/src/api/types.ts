/**
 * API v1 types — mirror the tables in cahier des charges §5 and the routes in §6.
 * Dates are ISO 8601 strings with timezone (§7.4).
 *
 * Fields marked PROPOSED are needed by the mockups but absent from the v1.1 schema; they are listed
 * in the mobile README so the backend can add them (or the UI can drop them).
 */
import type { ThemeName } from '@/design-system/theme'

export type UUID = string
export type ISODateTime = string

export type HangoutStatus = 'draft' | 'pending' | 'confirmed' | 'cancelled' | 'done'
export type HangoutKind = 'in_person' | 'video' | 'spontaneous'
export type ParticipantStatus = 'invited' | 'accepted' | 'declined' | 'maybe'
export type FriendshipStatus = 'pending' | 'accepted' | 'blocked'
/** PROPOSED: `friendships.circle` — the mockups group friends in three circles. */
export type Circle = 'intime' | 'proche' | 'large'

export interface ApiErrorBody {
  error: { code: string; message: string }
}

export interface Tokens {
  access_token: string
  refresh_token: string
}

export interface PublicUser {
  id: UUID
  display_name: string
  /** PROPOSED: profile photo. */
  avatar_url: string | null
}

export interface Me extends PublicUser {
  phone_e164: string
  city: string | null
  theme: ThemeName
  is_private: boolean
  ensemble_unlocked: boolean
}

export type MePatch = Partial<Pick<Me, 'display_name' | 'city' | 'theme' | 'is_private'>>

export interface Friend extends PublicUser {
  status: FriendshipStatus
  circle: Circle
  /** PROPOSED: short status line shown under the name ("Dernier hangout il y a 2 semaines"). */
  note: string | null
}

export interface ContactMatch {
  phone_hash: string
  user: PublicUser
}

export interface Participant {
  user: PublicUser | null
  /** Display label for invitees not on the app yet (never the phone number). */
  invite_label: string | null
  status: ParticipantStatus
  responded_at: ISODateTime | null
}

export interface Hangout {
  id: UUID
  creator: PublicUser
  title: string
  /** PROPOSED: category chip picked in the form ("Diner", "Café"…). */
  category: string | null
  kind: HangoutKind
  status: HangoutStatus
  duration_min: number
  search_from: ISODateTime | null
  search_to: ISODateTime | null
  confirmed_start: ISODateTime | null
  confirmed_end: ISODateTime | null
  place_name: string | null
  place_geo: { lat: number; lng: number } | null
  video_url: string | null
  /** PROPOSED: optional note from the creator ("Ça faisait longtemps !"). */
  description: string | null
  /** PROPOSED: cover image. */
  image_url: string | null
  participants: Participant[]
  created_at: ISODateTime
}

export interface HangoutCreate {
  title: string
  category?: string | null
  kind?: HangoutKind
  duration_min: number
  search_from: ISODateTime
  search_to: ISODateTime
  place_name?: string | null
  description?: string | null
  invitee_ids: UUID[]
}

export interface Availability {
  slot_start: ISODateTime
  slot_end: ISODateTime
}

/** PROPOSED (agenda, handoff v2 §5.9): a week of free intervals, replaced as a whole. */
export interface WeekAvailability {
  from: ISODateTime
  to: ISODateTime
  slots: Availability[]
}

export interface MatchingSlot {
  start: ISODateTime
  end: ISODateTime
}

export interface MatchingResult {
  slots: MatchingSlot[]
  participant_ids: UUID[]
  /** False when the RM-03 fallback was used. */
  complete: boolean
}

export interface InviteLink {
  token: string
  url: string
  expires_at: ISODateTime
}

export interface LocationShare {
  id: UUID
  recipient_ids: UUID[]
  started_at: ISODateTime
  expires_at: ISODateTime
}

/** Message pushed over `WSS /ws/location`. Distances are computed and rounded server-side (§8.4). */
export interface LocationUpdate {
  share_id: UUID
  user: PublicUser
  distance_m: number
  place_name: string | null
  ts: ISODateTime
}

export interface EventItem {
  id: UUID
  organizer: PublicUser
  title: string
  description: string | null
  city: string
  place_name: string | null
  starts_at: ISODateTime
  ends_at: ISODateTime | null
  capacity: number | null
  /** PROPOSED: the mockups tag events as Payant and Public/Privé. */
  is_paid: boolean
  is_public: boolean
  image_url: string | null
  joined: boolean
}

export interface PurchaseVerify {
  kind: 'store_receipt' | 'physical_code'
  value: string
}

/** Not part of API v1 — chat is mock-only until the backend specifies it. */
export interface Conversation {
  id: UUID
  title: string
  is_group: boolean
  image_url: string | null
  last_message: string
  last_at: ISODateTime
  unread: number
}

export interface ChatMessage {
  id: UUID
  from_me: boolean
  text: string
  sent_at: ISODateTime
}
