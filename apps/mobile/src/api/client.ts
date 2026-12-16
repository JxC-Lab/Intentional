import type {
  Availability, ChatMessage, Circle, WeekAvailability, ContactMatch, Conversation, EventItem, Friend, Hangout, HangoutCreate,
  InviteLink, LocationShare, LocationUpdate, MatchingResult, Me, MePatch, ParticipantStatus,
  PurchaseVerify, Tokens, UUID,
} from './types'

/** Error thrown by every client call, carrying the backend's `{"error": {code, message}}`. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

export type Unsubscribe = () => void

/**
 * One method per route of the API contract (`packages/contract/openapi.yaml`, prefix `/api/v1`):
 * cahier des charges §6 plus the routes proposed by the design.
 * Implemented by `HttpApi` (FastAPI backend) and `MockApi` (in-memory, default until the backend ships).
 */
export interface IntentionalApi {
  // L1 — auth & account
  requestOtp(phoneE164: string): Promise<void>
  verifyOtp(phoneE164: string, code: string): Promise<Tokens>
  logout(): Promise<void>
  getMe(): Promise<Me>
  updateMe(patch: MePatch): Promise<Me>
  deleteMe(): Promise<void>
  exportMe(): Promise<unknown>
  matchContacts(phoneHashes: string[]): Promise<ContactMatch[]>
  getFriends(): Promise<Friend[]>
  /** `POST /friends/requests`: asks `userId` to be friends (accepted at once if they had asked me first). */
  requestFriend(userId: UUID, circle?: Circle): Promise<Friend>
  /** `PATCH /friends/requests/{user_id}`: accept, decline or block a request; or change a friend's circle. */
  answerFriendRequest(userId: UUID, body: { status?: 'accepted' | 'declined' | 'blocked'; circle?: Circle }): Promise<Friend>

  // L2 — hangouts & matching
  listHangouts(params?: { status?: 'upcoming' }): Promise<Hangout[]>
  getHangout(id: UUID): Promise<Hangout>
  createHangout(body: HangoutCreate): Promise<Hangout>
  cancelHangout(id: UUID): Promise<void>
  putAvailabilities(id: UUID, slots: Availability[]): Promise<void>
  getMatching(id: UUID): Promise<MatchingResult>
  confirmHangout(id: UUID, slot: { start: string; end: string }): Promise<Hangout>
  respond(id: UUID, status: Exclude<ParticipantStatus, 'invited'>): Promise<Hangout>

  // L3 — invitations for people not on the app
  createInvite(hangoutId: UUID, label: string): Promise<InviteLink>
  claimInvite(token: string): Promise<Hangout>

  // L4 — spontaneous hangout
  startLocationShare(body: { recipient_ids: UUID[]; duration_min: number }): Promise<LocationShare>
  stopLocationShare(id: UUID): Promise<void>
  /** `WSS /ws/location`: sends my position, receives the positions I'm allowed to see. */
  connectLocation(handlers: { onUpdate: (u: LocationUpdate) => void }): { send: (pos: { lat: number; lng: number; accuracy?: number }) => void; close: Unsubscribe }

  // L5
  registerDevice(token: string, platform: 'ios' | 'android'): Promise<void>

  // L6
  verifyPurchase(body: PurchaseVerify): Promise<Me>

  // L7 — phase 2
  listEvents(params: { lat: number; lng: number; radius: number; from?: string }): Promise<EventItem[]>
  joinEvent(id: UUID): Promise<EventItem>

  // Outside the contract (mock-only)
  listConversations(): Promise<Conversation[]>
  listMessages(conversationId: UUID): Promise<ChatMessage[]>
  sendMessage(conversationId: UUID, text: string): Promise<ChatMessage>
  // Proposed by the design, in the contract with x-status: proposed
  /** PROPOSED (agenda): `GET /me/availability?from&to`. */
  getMyAvailability(range: { from: string; to: string }): Promise<Availability[]>
  /** PROPOSED (agenda): `PUT /me/availability`, replaces the week. */
  putMyAvailability(body: WeekAvailability): Promise<void>
  /** PROPOSED (agenda): `GET /friends/availability?ids&from&to` — free/busy only, never details. */
  getFriendsAvailability(ids: UUID[], range: { from: string; to: string }): Promise<Record<UUID, Availability[]>>
  /** PROPOSED: `POST /matching/preview`, common slots while filling the creation form. */
  previewMatching(body: { invitee_ids: UUID[]; search_from: string; search_to: string; duration_min: number }): Promise<MatchingResult>
}
