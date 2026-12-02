/**
 * TypeScript port of the matching algorithm from the cahier des charges (§7.2).
 *
 * The backend is the source of truth (`GET /hangouts/{id}/matching`); this port powers the mock API
 * and keeps the client and server behaviour identical. Tests mirror the pytest suite from §7.3.
 */
export type Interval = readonly [start: Date, end: Date]

const MINUTE = 60_000
const QUARTER = 15 * MINUTE

/** Sorts and merges intervals that overlap or touch. */
export function merge(slots: readonly Interval[]): Interval[] {
  const merged: [Date, Date][] = []
  const sorted = slots.filter(([s, e]) => s < e).slice().sort((a, b) => a[0].getTime() - b[0].getTime() || a[1].getTime() - b[1].getTime())
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) {
      if (end > last[1]) last[1] = end
    } else {
      merged.push([start, end])
    }
  }
  return merged
}

/** Intersection of two sorted, merged interval lists in O(n + m). */
export function intersect(a: readonly Interval[], b: readonly Interval[]): Interval[] {
  const out: Interval[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    const [as, ae] = a[i]!
    const [bs, be] = b[j]!
    const start = as > bs ? as : bs
    const end = ae < be ? ae : be
    if (start < end) out.push([start, end])
    if (ae < be) i++
    else j++
  }
  return out
}

/** Ranges where ALL participants are free for at least `durationMinutes`. */
export function findCommonSlots(availabilities: Record<string, readonly Interval[]>, durationMinutes = 60): Interval[] {
  const users = Object.values(availabilities)
  if (users.length === 0 || durationMinutes <= 0) return []
  const minLen = durationMinutes * MINUTE
  let common: Interval[] | null = null
  for (const slots of users) {
    const mine = merge(slots)
    common = common === null ? mine : intersect(common, mine)
    if (common.length === 0) return []
  }
  return (common ?? []).filter(([s, e]) => e.getTime() - s.getTime() >= minLen)
}

export interface RankOptions {
  /** RM-01: at most this many proposals. */
  max?: number
  /** Local hour from which a slot counts as "evening". */
  eveningFrom?: number
}

/**
 * RM-01: cuts each common range into `durationMinutes` proposals aligned on the quarter hour,
 * then ranks them by (a) nearest day, (b) evening and weekend first within that day, (c) start time.
 */
export function proposeSlots(common: readonly Interval[], durationMinutes: number, { max = 5, eveningFrom = 18 }: RankOptions = {}): Interval[] {
  const len = durationMinutes * MINUTE
  const out: Interval[] = []
  for (const [s, e] of common) {
    let start = Math.ceil(s.getTime() / QUARTER) * QUARTER
    while (start + len <= e.getTime()) {
      out.push([new Date(start), new Date(start + len)])
      start += len
    }
  }
  const dayKey = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const preference = (d: Date) => {
    const weekend = d.getDay() === 0 || d.getDay() === 6
    const evening = d.getHours() >= eveningFrom
    return (evening ? 0 : 2) + (weekend ? 0 : 1)
  }
  return out
    .sort((a, b) => dayKey(a[0]) - dayKey(b[0]) || preference(a[0]) - preference(b[0]) || a[0].getTime() - b[0].getTime())
    .slice(0, max)
}

export interface MatchResult {
  slots: Interval[]
  /** Participants who are free on the returned slots. */
  participantIds: string[]
  /** False when RM-03 fallback was used (not everyone can make it). */
  complete: boolean
}

/**
 * Full matching with the RM-03 fallback: if nobody-left-out fails, retry every subset of N-1
 * participants and keep the one with the most proposals.
 */
export function match(availabilities: Record<string, readonly Interval[]>, durationMinutes = 60, options?: RankOptions): MatchResult {
  const ids = Object.keys(availabilities)
  const all = proposeSlots(findCommonSlots(availabilities, durationMinutes), durationMinutes, options)
  if (all.length > 0 || ids.length <= 2) return { slots: all, participantIds: ids, complete: true }

  let best: MatchResult = { slots: [], participantIds: [], complete: false }
  for (const left of ids) {
    const subset = Object.fromEntries(Object.entries(availabilities).filter(([id]) => id !== left))
    const slots = proposeSlots(findCommonSlots(subset, durationMinutes), durationMinutes, options)
    const firstStart = (r: MatchResult) => r.slots[0]?.[0].getTime() ?? Infinity
    const candidate = { slots, participantIds: Object.keys(subset), complete: false }
    if (slots.length > best.slots.length || (slots.length === best.slots.length && slots.length > 0 && firstStart(candidate) < firstStart(best))) best = candidate
  }
  return best
}
