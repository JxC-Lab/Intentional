import type { Interval } from '@/lib/matching'
import type { Db } from './seed'

/**
 * Keeps the mock data of the web demo (PWA) in localStorage. JSON loses `Date` objects: the intervals
 * and the invite dates are turned back into dates on load. Data older than a week is dropped (the
 * seed places its hangouts relative to the day it was created).
 */
const MAX_AGE_MS = 7 * 86_400_000

type Saved = { savedAt: number; db: Db }

const toDates = (xs: unknown): Interval[] => (xs as [string, string][]).map(([s, e]) => [new Date(s), new Date(e)])

function revive(db: Db): Db {
  for (const byUser of Object.values(db.availabilities)) {
    for (const uid of Object.keys(byUser)) byUser[uid] = toDates(byUser[uid])
  }
  for (const uid of Object.keys(db.generalAvailability)) db.generalAvailability[uid] = toDates(db.generalAvailability[uid])
  for (const inv of Object.values(db.invites)) {
    inv.expiresAt = new Date(inv.expiresAt)
    inv.usedAt = inv.usedAt ? new Date(inv.usedAt) : null
  }
  return db
}

export function loadDb(key: string): Db | null {
  try {
    const raw = globalThis.localStorage?.getItem(key)
    if (!raw) return null
    const saved = JSON.parse(raw) as Saved
    if (!saved?.db?.me || !saved.db.friends || Date.now() - saved.savedAt > MAX_AGE_MS) return null
    return revive(saved.db)
  } catch {
    return null
  }
}

export function saveDb(key: string, db: Db) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify({ savedAt: Date.now(), db } satisfies Saved))
  } catch {
    // Storage full or disabled: the demo still works, it just starts over at the next launch.
  }
}

export function clearDb(key: string) {
  try {
    globalThis.localStorage?.removeItem(key)
  } catch {
    // Nothing stored.
  }
}
