import { haversine, LILLE_GRAND_PLACE, roundTo100 } from '@/lib/geo'
import { match, merge, type Interval } from '@/lib/matching'
import { ApiError, type IntentionalApi } from '../client'
import { tokenStore } from '../tokenStore'
import type { Availability, Friend, Hangout, MatchingResult, PublicUser } from '../types'
import { seed, type Db } from './seed'

const MAX_PARTICIPANTS = 16 // RM-02: creator + 15 invitees
export const MOCK_ENSEMBLE_CODE = 'ENSEMBLE-2026'

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T))
let seq = 0
const id = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`

/**
 * In-memory implementation of API v1, used until the FastAPI backend is available
 * (`EXPO_PUBLIC_API_MODE=mock`, the default). Enforces the same business rules the backend must:
 * access control, RM-02 participant cap, share duration bounds, invite expiry.
 */
export class MockApi implements IntentionalApi {
  db: Db
  private sharePlace = 'Brasserie du Nord'

  constructor(private latencyMs = 180, now = new Date()) {
    this.db = seed(now)
  }

  private async delay<T>(fn: () => T): Promise<T> {
    if (this.latencyMs) await new Promise(r => setTimeout(r, this.latencyMs))
    return clone(fn())
  }

  private get mePublic(): PublicUser {
    const { id: uid, display_name, avatar_url } = this.db.me
    return { id: uid, display_name, avatar_url }
  }

  /** Access control (§10): only the creator or a participant can read a hangout. */
  private hangout(hid: string): Hangout {
    const h = this.db.hangouts.find(x => x.id === hid)
    const meId = this.db.me.id
    if (!h || (h.creator.id !== meId && !h.participants.some(p => p.user?.id === meId))) throw new ApiError(404, 'not_found', 'Hangout introuvable')
    return h
  }

  private matchingFor(h: Hangout): MatchingResult {
    const avail = this.db.availabilities[h.id] ?? {}
    const from = h.search_from ? new Date(h.search_from) : null
    const to = h.search_to ? new Date(h.search_to) : null
    const clip = (slots: Interval[]): Interval[] =>
      slots.map(([s, e]): Interval => [from && s < from ? from : s, to && e > to ? to : e]).filter(([s, e]) => s < e)
    const input = Object.fromEntries(Object.entries(avail).map(([uid, slots]) => [uid, clip(slots)]))
    const r = match(input, h.duration_min)
    return { slots: r.slots.map(([s, e]) => ({ start: s.toISOString(), end: e.toISOString() })), participant_ids: r.participantIds, complete: r.complete }
  }

  // L1
  requestOtp: IntentionalApi['requestOtp'] = phone => this.delay(() => {
    if (!/^\+\d{8,15}$/.test(phone)) throw new ApiError(422, 'invalid_phone', 'Numéro invalide')
  })
  verifyOtp: IntentionalApi['verifyOtp'] = async (phone, code) => {
    const tokens = await this.delay(() => {
      if (!/^\d{6}$/.test(code)) throw new ApiError(400, 'invalid_code', 'Code invalide')
      this.db.me.phone_e164 = phone
      return { access_token: `mock-access-${code}`, refresh_token: `mock-refresh-${code}` }
    })
    await tokenStore.set(tokens)
    return tokens
  }
  logout: IntentionalApi['logout'] = async () => {
    await tokenStore.set(null)
  }
  getMe: IntentionalApi['getMe'] = () => this.delay(() => this.db.me)
  updateMe: IntentionalApi['updateMe'] = patch => this.delay(() => Object.assign(this.db.me, patch))
  deleteMe: IntentionalApi['deleteMe'] = async () => {
    await this.delay(() => {
      this.db = seed()
    })
    await tokenStore.set(null)
  }
  exportMe: IntentionalApi['exportMe'] = () => this.delay(() => ({
    user: this.db.me,
    hangouts: this.db.hangouts.filter(h => h.creator.id === this.db.me.id || h.participants.some(p => p.user?.id === this.db.me.id)),
    friends: Object.values(this.db.users).map(u => ({ id: u.id, display_name: u.display_name, circle: u.circle })),
  }))
  matchContacts: IntentionalApi['matchContacts'] = hashes => this.delay(() => {
    const set = new Set(hashes)
    return Object.values(this.db.users).filter(u => u.phone_hash && set.has(u.phone_hash)).map(u => ({ phone_hash: u.phone_hash!, user: { id: u.id, display_name: u.display_name, avatar_url: u.avatar_url } }))
  })
  getFriends: IntentionalApi['getFriends'] = () => this.delay(() =>
    Object.values(this.db.users).map((u): Friend => ({ id: u.id, display_name: u.display_name, avatar_url: u.avatar_url, status: 'accepted', circle: u.circle ?? 'large', note: u.note ?? null })))

  // L2
  listHangouts: IntentionalApi['listHangouts'] = params => this.delay(() => {
    const meId = this.db.me.id
    const mine = this.db.hangouts.filter(h => h.creator.id === meId || h.participants.some(p => p.user?.id === meId))
    if (params?.status !== 'upcoming') return mine
    const now = Date.now()
    return mine.filter(h => h.status !== 'cancelled' && h.status !== 'done' && (!h.confirmed_end || new Date(h.confirmed_end).getTime() > now))
  })
  getHangout: IntentionalApi['getHangout'] = hid => this.delay(() => this.hangout(hid))
  createHangout: IntentionalApi['createHangout'] = body => this.delay(() => {
    if (body.invitee_ids.length + 1 > MAX_PARTICIPANTS) throw new ApiError(422, 'too_many_participants', `Maximum ${MAX_PARTICIPANTS} participants`)
    if (body.duration_min < 15 || body.duration_min > 1440) throw new ApiError(422, 'invalid_duration', 'Durée invalide')
    if (new Date(body.search_from) >= new Date(body.search_to)) throw new ApiError(422, 'invalid_window', 'Fenêtre invalide')
    const h: Hangout = {
      id: id('h'), creator: this.mePublic, title: body.title, category: body.category ?? null, kind: body.kind ?? 'in_person', status: 'pending',
      duration_min: body.duration_min, search_from: body.search_from, search_to: body.search_to, confirmed_start: null, confirmed_end: null,
      place_name: body.place_name ?? null, place_geo: null, video_url: null, description: body.description ?? null,
      image_url: `mock://${body.category === 'Café' ? 'cafe' : 'diner'}`, created_at: new Date().toISOString(),
      participants: [
        { user: this.mePublic, invite_label: null, status: 'accepted', responded_at: new Date().toISOString() },
        ...body.invitee_ids.map(uid => {
          const u = this.db.users[uid]
          if (!u) throw new ApiError(422, 'unknown_user', 'Invité·e inconnu·e')
          return { user: { id: u.id, display_name: u.display_name, avatar_url: u.avatar_url }, invite_label: null, status: 'invited' as const, responded_at: null }
        }),
      ],
    }
    // Seed availabilities from everyone's general calendar so matching has data to work with.
    this.db.availabilities[h.id] = Object.fromEntries([this.db.me.id, ...body.invitee_ids].map(uid => [uid, this.db.generalAvailability[uid] ?? []]))
    this.db.hangouts.unshift(h)
    return h
  })
  cancelHangout: IntentionalApi['cancelHangout'] = hid => this.delay(() => {
    const h = this.hangout(hid)
    if (h.creator.id !== this.db.me.id) throw new ApiError(403, 'forbidden', 'Seul le créateur peut annuler')
    h.status = 'cancelled'
  })
  putAvailabilities: IntentionalApi['putAvailabilities'] = (hid, slots) => this.delay(() => {
    this.hangout(hid)
    ;(this.db.availabilities[hid] ??= {})[this.db.me.id] = slots.map((s): Interval => [new Date(s.slot_start), new Date(s.slot_end)])
  })
  getMatching: IntentionalApi['getMatching'] = hid => this.delay(() => this.matchingFor(this.hangout(hid)))
  confirmHangout: IntentionalApi['confirmHangout'] = (hid, slot) => this.delay(() => {
    const h = this.hangout(hid)
    if (h.creator.id !== this.db.me.id) throw new ApiError(403, 'forbidden', 'Seul le créateur peut confirmer')
    Object.assign(h, { status: 'confirmed', confirmed_start: slot.start, confirmed_end: slot.end })
    return h
  })
  respond: IntentionalApi['respond'] = (hid, status) => this.delay(() => {
    const h = this.hangout(hid)
    const p = h.participants.find(x => x.user?.id === this.db.me.id)
    if (!p) throw new ApiError(403, 'forbidden', 'Tu ne participes pas à ce hangout')
    Object.assign(p, { status, responded_at: new Date().toISOString() })
    return h
  })

  // L3
  createInvite: IntentionalApi['createInvite'] = (hid, label) => this.delay(() => {
    const h = this.hangout(hid)
    // 26 chars × 5 bits = 130 bits (§10: ≥ 128). Real tokens are generated server-side with a CSPRNG.
    const token = Array.from({ length: 26 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('')
    const expiresAt = new Date(Date.now() + 14 * 86_400_000)
    this.db.invites[token] = { hangoutId: h.id, label, expiresAt, usedAt: null }
    h.participants.push({ user: null, invite_label: label, status: 'invited', responded_at: null })
    return { token, url: `https://intentional.app/i/${token}`, expires_at: expiresAt.toISOString() }
  })
  claimInvite: IntentionalApi['claimInvite'] = token => this.delay(() => {
    const inv = this.db.invites[token]
    if (!inv || inv.usedAt || inv.expiresAt < new Date()) throw new ApiError(410, 'invite_expired', 'Invitation expirée')
    inv.usedAt = new Date()
    const h = this.db.hangouts.find(x => x.id === inv.hangoutId)!
    const p = h.participants.find(x => x.user === null && x.invite_label === inv.label)
    if (p) p.user = this.mePublic
    return h
  })

  // L4
  startLocationShare: IntentionalApi['startLocationShare'] = body => this.delay(() => {
    if (body.duration_min < 15 || body.duration_min > 240) throw new ApiError(422, 'invalid_duration', 'Durée entre 15 min et 4 h')
    if (body.recipient_ids.length === 0) throw new ApiError(422, 'no_recipient', 'Aucun destinataire')
    const started = new Date()
    return { id: id('s'), recipient_ids: body.recipient_ids, started_at: started.toISOString(), expires_at: new Date(started.getTime() + body.duration_min * 60_000).toISOString() }
  })
  stopLocationShare: IntentionalApi['stopLocationShare'] = () => this.delay(() => undefined)
  /**
   * Mock socket: echoes each of my positions back as the update my first recipient receives,
   * with the distance computed "server-side" and rounded to 100 m (§8.4).
   */
  connectLocation: IntentionalApi['connectLocation'] = ({ onUpdate }) => {
    let open = true
    return {
      send: pos => {
        const recipient = Object.values(this.db.users).find(u => u.geo)
        const distance = roundTo100(haversine(pos, recipient?.geo ?? LILLE_GRAND_PLACE))
        setTimeout(() => open && onUpdate({ share_id: 'mock', user: this.mePublic, distance_m: distance, place_name: this.sharePlace, ts: new Date().toISOString() }), this.latencyMs)
      },
      close: () => {
        open = false
      },
    }
  }

  registerDevice: IntentionalApi['registerDevice'] = () => this.delay(() => undefined)

  // L6
  verifyPurchase: IntentionalApi['verifyPurchase'] = body => this.delay(() => {
    if (body.kind === 'physical_code' && body.value.trim().toUpperCase() !== MOCK_ENSEMBLE_CODE) throw new ApiError(422, 'invalid_code', 'Code non reconnu')
    this.db.me.ensemble_unlocked = true
    return this.db.me
  })

  // L7
  listEvents: IntentionalApi['listEvents'] = () => this.delay(() => this.db.events)
  joinEvent: IntentionalApi['joinEvent'] = eid => this.delay(() => {
    const e = this.db.events.find(x => x.id === eid)
    if (!e) throw new ApiError(404, 'not_found', 'Événement introuvable')
    e.joined = !e.joined // the mockups let people tap again to leave
    return e
  })

  // Mock-only
  listConversations: IntentionalApi['listConversations'] = () => this.delay(() => this.db.conversations)
  listMessages: IntentionalApi['listMessages'] = cid => this.delay(() => {
    const c = this.db.conversations.find(x => x.id === cid)
    if (c) c.unread = 0
    return this.db.messages[cid] ?? []
  })
  sendMessage: IntentionalApi['sendMessage'] = (cid, text) => this.delay(() => {
    const m = { id: id('m'), from_me: true, text, sent_at: new Date().toISOString() }
    ;(this.db.messages[cid] ??= []).push(m)
    const c = this.db.conversations.find(x => x.id === cid)
    if (c) Object.assign(c, { last_message: text, last_at: m.sent_at })
    return m
  })
  // Agenda (PROPOSED)
  private inRange(uid: string, range: { from: string; to: string }): Availability[] {
    const from = new Date(range.from)
    const to = new Date(range.to)
    return (this.db.generalAvailability[uid] ?? [])
      .map(([s, e]): Interval => [s < from ? from : s, e > to ? to : e])
      .filter(([s, e]) => s < e)
      .map(([s, e]) => ({ slot_start: s.toISOString(), slot_end: e.toISOString() }))
  }
  getMyAvailability: IntentionalApi['getMyAvailability'] = range => this.delay(() => this.inRange(this.db.me.id, range))
  putMyAvailability: IntentionalApi['putMyAvailability'] = body => this.delay(() => {
    const from = new Date(body.from)
    const to = new Date(body.to)
    if (from >= to) throw new ApiError(422, 'invalid_window', 'Fenêtre invalide')
    const outside = (this.db.generalAvailability[this.db.me.id] ?? []).flatMap(([s, e]): Interval[] => {
      if (e <= from || s >= to) return [[s, e]]
      return [...(s < from ? [[s, from] as Interval] : []), ...(e > to ? [[to, e] as Interval] : [])]
    })
    const inside = body.slots.map((x): Interval => [new Date(x.slot_start), new Date(x.slot_end)])
    if (inside.some(([s, e]) => s < from || e > to || s >= e)) throw new ApiError(422, 'invalid_slot', 'Créneau hors de la semaine')
    this.db.generalAvailability[this.db.me.id] = merge([...outside, ...inside])
  })
  /** Friends only: free/busy intervals of people who are not my friends are never returned. */
  getFriendsAvailability: IntentionalApi['getFriendsAvailability'] = (ids, range) => this.delay(() =>
    Object.fromEntries(ids.filter(uid => uid in this.db.users).map(uid => [uid, this.inRange(uid, range)])))

  previewMatching: IntentionalApi['previewMatching'] = body => this.delay(() => {
    const from = new Date(body.search_from)
    const to = new Date(body.search_to)
    const input = Object.fromEntries([this.db.me.id, ...body.invitee_ids].map(uid => [
      uid,
      (this.db.generalAvailability[uid] ?? []).map(([s, e]): Interval => [s < from ? from : s, e > to ? to : e]).filter(([s, e]) => s < e),
    ]))
    const r = match(input, body.duration_min)
    return { slots: r.slots.map(([s, e]) => ({ start: s.toISOString(), end: e.toISOString() })), participant_ids: r.participantIds, complete: r.complete }
  })
}
