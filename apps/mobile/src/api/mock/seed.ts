import { slotInterval, weekStart, type SlotIndex } from '@/lib/agenda'
import { merge, type Interval } from '@/lib/matching'
import { DEMO_PHONES } from './demo'
import type { Circle, Conversation, ChatMessage, EventItem, FriendshipStatus, Hangout, Me, PublicUser } from '../types'

/** Content of the mockups (people, places, copy), placed on real dates relative to `now`. */
export interface Db {
  me: Me
  users: Record<string, PublicUser & { phone?: string; circle?: Circle; note?: string; geo?: { lat: number; lng: number } }>
  /** My side of each friendship, by user id (a missing id: not friends). */
  friends: Record<string, { status: FriendshipStatus; circle: Circle }>
  hangouts: Hangout[]
  /** availabilities[hangoutId][userId] */
  availabilities: Record<string, Record<string, Interval[]>>
  /** General availabilities (no hangout) used for the creation-form preview. */
  generalAvailability: Record<string, Interval[]>
  events: EventItem[]
  conversations: Conversation[]
  messages: Record<string, ChatMessage[]>
  invites: Record<string, { hangoutId: string; label: string; expiresAt: Date; usedAt: Date | null }>
}

const at = (base: Date, dayOffset: number, h: number, m = 0) => {
  const d = new Date(base)
  d.setDate(d.getDate() + dayOffset)
  d.setHours(h, m, 0, 0)
  return d
}
/** Days until next `weekday` (0 = Sunday), at least 1. */
const nextWeekday = (base: Date, weekday: number) => ((weekday - base.getDay() + 7) % 7) || 7
const iso = (d: Date) => d.toISOString()

const user = (id: string, display_name: string, avatar: string | null, circle?: Circle, note?: string): Db['users'][string] => ({
  id, display_name, avatar_url: avatar ? `mock://${avatar}` : 'mock://jaad', circle, note,
})

export function seed(now = new Date()): Db {
  const me: Me = {
    id: 'u-jordan', display_name: 'Jordan', avatar_url: 'mock://dan', phone_e164: '+33612345678', city: 'Lille',
    theme: 'light', is_private: true, ensemble_unlocked: false,
  }
  const sunday = nextWeekday(now, 0)
  const users: Db['users'] = {
    'u-chloe': user('u-chloe', 'Chloé', 'chloe', 'intime', 'Dîner prévu dim.'),
    'u-jaad': user('u-jaad', 'Jaad', 'jaad', 'intime', 'Dernier hangout il y a 2 semaines'),
    'u-shalom': user('u-shalom', 'Shalom', null, 'intime', 'Dernier hangout il y a 1 mois'),
    'u-jules': user('u-jules', 'Jules', null, 'intime', 'Café prévu jeu.'),
    'u-isaure': user('u-isaure', 'Isaure', null, 'intime', 'Dernier hangout il y a 3 semaines'),
    'u-thiery': user('u-thiery', 'Thiery', null, 'proche', 'Dernier hangout il y a 2 mois'),
    'u-danielle': user('u-danielle', 'Danielle', null, 'proche', 'Balade proposée'),
    'u-marie': user('u-marie', 'Marie', 'lilou', 'proche', 'Soirée jeux sam.'),
    'u-theo': user('u-theo', 'Théo', 'dan', 'proche', 'Dernier hangout il y a 1 mois'),
    'u-lucie': user('u-lucie', 'Lucie', null, 'large'),
    'u-dan': user('u-dan', 'Dan', 'dan', 'large'),
    'u-lilou': user('u-lilou', 'Lilou', 'lilou', 'large'),
  }
  // Numbers of the demo address book (`features/contacts/useDeviceContacts.ts`): these people are found
  // by the contact matching of a new account.
  Object.assign(users['u-chloe']!, { phone: DEMO_PHONES.chloe })
  Object.assign(users['u-lilou']!, { phone: DEMO_PHONES.lilou })
  Object.assign(users['u-jules']!, { phone: DEMO_PHONES.jules })
  Object.assign(users['u-isaure']!, { phone: DEMO_PHONES.isaure })
  users['u-theo']!.geo = { lat: 50.6405, lng: 3.0710 }
  users['u-marie']!.geo = { lat: 50.6320, lng: 3.0580 }
  users['u-chloe']!.geo = { lat: 50.6290, lng: 3.0700 }
  const pub = (id: string): PublicUser => {
    const u = users[id]!
    return { id: u.id, display_name: u.display_name, avatar_url: u.avatar_url }
  }
  const mePub: PublicUser = { id: me.id, display_name: me.display_name, avatar_url: me.avatar_url }

  const base = {
    kind: 'in_person' as const, video_url: null, place_geo: null, confirmed_start: null, confirmed_end: null,
    created_at: iso(now), search_from: null, search_to: null, description: null,
  }
  const answered = (u: PublicUser, status: 'accepted' | 'declined') => ({ user: u, invite_label: null, status, responded_at: iso(now) })
  const invited = (u: PublicUser) => ({ user: u, invite_label: null, status: 'invited' as const, responded_at: null })

  const hangouts: Hangout[] = [
    {
      ...base, id: 'h-chloe', creator: { ...pub('u-chloe'), display_name: 'Chloé Shanone' }, title: 'Hangout diner', category: 'Diner',
      status: 'pending', duration_min: 120, search_from: iso(at(now, sunday, 18)), search_to: iso(at(now, sunday + 1, 23)),
      place_name: 'Salad & Co, Lille', description: 'Ça faisait longtemps !', image_url: 'mock://diner',
      participants: [answered({ ...pub('u-chloe'), display_name: 'Chloé S.' }, 'accepted'), invited(mePub)],
    },
    {
      ...base, id: 'h-danielle-in', creator: pub('u-danielle'), title: 'Hangout Balade', category: 'Balade', status: 'pending', duration_min: 90,
      search_from: iso(at(now, 2, 14)), search_to: iso(at(now, 5, 20)), place_name: 'Citadelle, Lille', image_url: 'mock://balade',
      participants: [answered(pub('u-danielle'), 'accepted'), answered(mePub, 'declined')],
    },
    {
      ...base, id: 'h-thiery-in', creator: pub('u-thiery'), title: 'Hangout diner', category: 'Diner', status: 'confirmed', duration_min: 120,
      confirmed_start: iso(at(now, 3, 18)), confirmed_end: iso(at(now, 3, 20)), place_name: 'Lille', image_url: 'mock://cafe',
      participants: [answered(pub('u-thiery'), 'accepted'), answered(mePub, 'accepted')],
    },
    {
      ...base, id: 'h-jaad-out', creator: mePub, title: 'Hangout diner', category: 'Diner', status: 'confirmed', duration_min: 120,
      confirmed_start: iso(at(now, 4, 18)), confirmed_end: iso(at(now, 4, 20)), place_name: 'Lille', image_url: 'mock://affo',
      participants: [answered(mePub, 'accepted'), answered(pub('u-jaad'), 'accepted')],
    },
    {
      ...base, id: 'h-danielle-out', creator: mePub, title: 'Hangout Balade', category: 'Balade', status: 'pending', duration_min: 90,
      search_from: iso(at(now, 1, 10)), search_to: iso(at(now, 6, 20)), place_name: 'Lille', image_url: 'mock://balade',
      participants: [answered(mePub, 'accepted'), invited(pub('u-danielle'))],
    },
    {
      ...base, id: 'h-thiery-out', creator: mePub, title: 'Hangout café', category: 'Café', status: 'cancelled', duration_min: 60,
      search_from: iso(at(now, 1, 8)), search_to: iso(at(now, 3, 12)), place_name: 'Lille', image_url: 'mock://cafe',
      participants: [answered(mePub, 'accepted'), answered(pub('u-thiery'), 'declined')],
    },
  ]

  const day = (offset: number, from: number, to: number): Interval => [at(now, offset, from), at(now, offset, to)]
  const availabilities: Db['availabilities'] = {
    'h-chloe': {
      [me.id]: [day(sunday - 1, 10, 14), day(sunday, 17, 22)],
      'u-chloe': [day(sunday - 2, 19, 21), day(sunday, 18, 20), day(sunday + 1, 12, 13)],
    },
    'h-danielle-out': {
      [me.id]: [day(2, 14, 18), day(5, 10, 13)],
      'u-danielle': [day(2, 15, 17)],
    },
  }

  // Weekly free/busy pattern per person, Monday → Sunday. M = matin, D = midi (déjeuner), A = aprèm,
  // S = soir (slot ranges in `lib/agenda.ts`). Repeated from last week to five weeks ahead; it feeds the
  // Agenda screen and the matching preview of the creation form.
  const weekly: Record<string, string[]> = {
    [me.id]: ['S', 'S', '', 'D', 'S', 'MDA', 'MD'],
    'u-chloe': ['S', '', 'S', 'D', 'S', 'DAS', 'M'],
    'u-jaad': ['', 'S', 'S', 'D', 'S', 'MDAS', 'MD'],
    'u-shalom': ['M', 'M', '', '', 'S', 'A', 'AS'],
    'u-jules': ['D', 'D', 'D', 'D', '', 'S', ''],
    'u-isaure': ['S', '', '', 'S', 'S', 'MD', ''],
    'u-thiery': ['', 'A', 'S', '', 'S', '', 'MDA'],
    'u-danielle': ['MA', '', 'MA', '', '', 'AS', 'S'],
    'u-marie': ['', 'S', '', 'S', '', 'MDAS', 'S'],
    'u-theo': ['S', 'S', 'S', '', '', 'D', 'DA'],
    'u-lucie': ['', '', 'S', 'S', '', 'MD', 'M'],
    'u-dan': ['D', '', '', 'S', 'S', 'S', ''],
    'u-lilou': ['', 'S', '', '', 'S', 'DA', 'MDA'],
  }
  const generalAvailability: Db['generalAvailability'] = {}
  const firstMonday = weekStart(now, -1)
  for (const [uid, pattern] of Object.entries(weekly)) {
    const slots: Interval[] = []
    for (let d = 0; d < 7 * 7; d++) {
      for (const letter of pattern[d % 7] ?? '') slots.push(slotInterval(firstMonday, d, 'MDAS'.indexOf(letter) as SlotIndex))
    }
    generalAvailability[uid] = merge(slots)
  }

  const events: EventItem[] = [
    ['e-safe', 'The Safe Place', 'Un dîner partagé pour rencontrer du monde sans pression.', false, true, 'affo'],
    ['e-girls', 'Girls Club', 'Balade du dimanche entre filles, départ de la Citadelle.', false, false, 'balade'],
    ['e-forge', 'The Forge', 'Café-atelier : on parle projets autour d’un brunch.', true, true, 'cafe'],
  ].map(([id, org, desc, paid, pub_, img]) => ({
    id: id as string, organizer: { id: `org-${id as string}`, display_name: org as string, avatar_url: 'mock://jaad' }, title: org as string,
    description: desc as string, city: 'Lille', place_name: 'Lille', starts_at: iso(at(now, 0, 18)), ends_at: null, capacity: 30,
    is_paid: paid as boolean, is_public: pub_ as boolean, image_url: `mock://${img as string}`, joined: false,
  }))

  const conversations: Conversation[] = [
    { id: 'c-lilou', title: 'Lilou', is_group: false, image_url: 'mock://lilou', last_message: 'Je suis en route, j’arrive dans 5 minutes.', last_at: iso(at(now, 0, 12, 2)), unread: 1 },
    { id: 'c-jeux', title: 'Soirée jeux', is_group: true, image_url: 'mock://dan', last_message: 'C’était un excellent moment, il faut que l’on remette ça !', last_at: iso(at(now, -1, 21)), unread: 0 },
    { id: 'c-chloe', title: 'Chloé', is_group: false, image_url: 'mock://chloe', last_message: '✓✓ J’ai hâte !', last_at: iso(at(now, 0, 12, 20)), unread: 0 },
  ]
  const msg = (id: string, from_me: boolean, text: string, h: number, m: number): ChatMessage => ({ id, from_me, text, sent_at: iso(at(now, 0, h, m)) })
  const messages: Db['messages'] = {
    'c-lilou': [msg('m1', false, 'On se retrouve toujours à 19h chez Marie ?', 11, 55), msg('m2', true, 'Je suis en route, j’arrive dans 5 minutes.', 12, 2)],
    'c-jeux': [msg('m3', false, 'C’était un excellent moment, il faut que l’on remette ça !', 10, 0)],
    'c-chloe': [msg('m4', true, 'Hâte de te voir dimanche !', 12, 15), msg('m5', false, '✓✓ J’ai hâte !', 12, 20)],
  }

  const friends: Db['friends'] = Object.fromEntries(Object.values(users).map(u => [u.id, { status: 'accepted' as const, circle: u.circle ?? 'large' }]))
  return { me, users, friends, hangouts, availabilities, generalAvailability, events, conversations, messages, invites: {} }
}


/**
 * A brand-new account (any number other than the demo one): default name like the backend
 * (« Membre 78 »), no friend, no hangout, no availability. The other people of the demo exist, so the
 * contact matching finds some of them, and the events nearby are there.
 */
export function freshAccount(phone: string, now = new Date()): Db {
  const db = seed(now)
  db.me = {
    id: 'u-me', display_name: `Membre ${phone.slice(-2)}`, avatar_url: null, phone_e164: phone, city: null,
    theme: 'light', is_private: true, ensemble_unlocked: false,
  }
  db.friends = {}
  db.hangouts = []
  db.availabilities = {}
  db.generalAvailability[db.me.id] = []
  db.conversations = []
  db.messages = {}
  return db
}
