/**
 * Agenda (handoff v2 §5.9): my availability as time ranges, day by day and to the quarter hour, and a
 * friends grid of four slots per day showing how many of the selected friends are free on each slot.
 * Pure functions, shared by the screen, the mock API and tests.
 *
 * Friends only ever expose free/busy intervals (`GET /friends/availability`), never their calendar.
 */
import { intersect, merge, type Interval } from './matching'

export const DAYS_PER_WEEK = 7

/** Slot ranges in local time and the start hour proposed when creating a hangout from the agenda. */
export const SLOTS = [
  { key: 'morning', from: [8, 0], to: [12, 0], propose: [9, 0] },
  { key: 'noon', from: [12, 0], to: [14, 0], propose: [12, 30] },
  { key: 'afternoon', from: [14, 0], to: [18, 0], propose: [15, 0] },
  { key: 'evening', from: [18, 0], to: [23, 0], propose: [19, 0] },
] as const
export type SlotIndex = 0 | 1 | 2 | 3

/** A person is free on a slot when their availability covers at least this much of it. */
export const MIN_FREE_MINUTES = 60

const at = (day: Date, [h, m]: readonly [number, number]) => {
  const d = new Date(day)
  d.setHours(h, m, 0, 0)
  return d
}

/** Monday 00:00 (local time) of the week containing `now`, shifted by `offset` weeks. */
export function weekStart(now: Date, offset = 0): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const sinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - sinceMonday + offset * 7)
  return d
}

export const dayOf = (week: Date, day: number) => new Date(week.getFullYear(), week.getMonth(), week.getDate() + day)

/** [start, end] of a slot. */
export function slotInterval(week: Date, day: number, slot: SlotIndex): Interval {
  const d = dayOf(week, day)
  return [at(d, SLOTS[slot].from), at(d, SLOTS[slot].to)]
}

/** [Monday 00:00, next Monday 00:00[ of the week. */
export const weekRange = (week: Date): Interval => [week, dayOf(week, DAYS_PER_WEEK)]

/** Free = the person's availability covers at least `MIN_FREE_MINUTES` of the slot. */
export function isFree(availability: readonly Interval[], slot: Interval): boolean {
  const covered = intersect(merge(availability), [slot]).reduce((n, [s, e]) => n + (e.getTime() - s.getTime()), 0)
  return covered >= MIN_FREE_MINUTES * 60_000
}

/** Removes `cut` from a list of intervals. */
export function subtract(intervals: readonly Interval[], [cs, ce]: Interval): Interval[] {
  const out: Interval[] = []
  for (const [s, e] of merge(intervals)) {
    if (e <= cs || s >= ce) out.push([s, e])
    else {
      if (s < cs) out.push([s, cs])
      if (e > ce) out.push([ce, e])
    }
  }
  return out
}

// ------------------------------------------------------------------ « Mes dispos »: time ranges

/** A range within one day, in minutes since midnight (1440 = midnight at the end of the day). */
export type Range = readonly [number, number]

/** Ranges are set to the quarter hour, between 06:00 and midnight. */
export const STEP_MINUTES = 15
export const DAY_FIRST_MINUTE = 6 * 60
export const DAY_LAST_MINUTE = 24 * 60
/** Range proposed when adding one (the mockup's default). */
export const DEFAULT_RANGE: Range = [18 * 60, 21 * 60]
/** One-tap presets: the four slots of the friends grid. */
export const PRESETS: Range[] = SLOTS.map(s => [s.from[0] * 60 + s.from[1], s.to[0] * 60 + s.to[1]])

export const clampMinute = (m: number) => Math.max(DAY_FIRST_MINUTE, Math.min(DAY_LAST_MINUTE, m))

/** 1110 → « 18:30 » (1440 → « 24:00 »). */
export const formatMinute = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** The date at `minute` (since midnight) of day `day` of the week; 1440 is midnight of the next day. */
export function atMinute(week: Date, day: number, minute: number): Date {
  const d = dayOf(week, day)
  d.setHours(Math.floor(minute / 60), minute % 60, 0, 0)
  return d
}

/** My free ranges on day `day` of the week, merged and clipped to that day. */
export function dayRanges(mine: readonly Interval[], week: Date, day: number): Range[] {
  const start = dayOf(week, day)
  const end = dayOf(week, day + 1)
  const minute = (d: Date) => (d.getTime() >= end.getTime() ? DAY_LAST_MINUTE : d.getHours() * 60 + d.getMinutes())
  return intersect(merge(mine), [[start, end]]).map(([s, e]): Range => [minute(s), minute(e)]).filter(([s, e]) => s < e)
}

const toInterval = (week: Date, day: number, [from, to]: Range): Interval => [atMinute(week, day, from), atMinute(week, day, to)]

/** Adds a range to my availability (overlapping or touching ranges are merged). */
export const addRange = (mine: readonly Interval[], week: Date, day: number, range: Range): Interval[] =>
  merge([...mine, toInterval(week, day, range)])

/** Removes a range from my availability. */
export const removeRange = (mine: readonly Interval[], week: Date, day: number, range: Range): Interval[] =>
  subtract(mine, toInterval(week, day, range))

export interface CellState {
  /** Selected friends free on this slot. */
  count: number
  /** I and every selected friend are free (★). */
  all: boolean
}

/** One cell of the « Ami·es » grid. */
export function cellState(mine: readonly Interval[], friends: Record<string, readonly Interval[]>, selected: readonly string[], slot: Interval): CellState {
  const count = selected.filter(id => isFree(friends[id] ?? [], slot)).length
  return { count, all: selected.length > 0 && count === selected.length && isFree(mine, slot) }
}

/**
 * Parameters passed to `/create` by « Proposer ce créneau »: a start (ISO) and the selected friends who
 * are free on the slot. The start is when my own range begins inside the slot (« 18:30 » if I said
 * 18:30 – 22:00), otherwise the slot's usual hour.
 */
export function proposal(week: Date, day: number, slot: SlotIndex, friends: Record<string, readonly Interval[]>, selected: readonly string[], mine: readonly Interval[] = []) {
  const range = slotInterval(week, day, slot)
  const minFree = MIN_FREE_MINUTES * 60_000
  const own = intersect(merge(mine), [range]).find(([s, e]) => e.getTime() - s.getTime() >= minFree)
  const start = own ? own[0] : at(dayOf(week, day), SLOTS[slot].propose)
  const invitees = selected.filter(id => isFree(friends[id] ?? [], range))
  return { start: start.toISOString(), invitees: invitees.join(',') }
}
