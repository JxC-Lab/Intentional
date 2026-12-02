/**
 * Agenda (handoff v2 §5.9): a week of four time slots per day, my availability, and how many of the
 * selected friends are free on each slot. Pure functions, shared by the screen, the mock API and tests.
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

/** Tapping a slot in « Mes dispos »: frees it entirely if I was free, otherwise marks it busy. */
export function toggleSlot(mine: readonly Interval[], slot: Interval): Interval[] {
  return isFree(mine, slot) ? subtract(mine, slot) : merge([...mine, slot])
}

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
 * Parameters passed to `/create` by « Proposer ce créneau »: the slot's proposed start (ISO) and the
 * selected friends who are free on it.
 */
export function proposal(week: Date, day: number, slot: SlotIndex, friends: Record<string, readonly Interval[]>, selected: readonly string[]) {
  const range = slotInterval(week, day, slot)
  const start = at(dayOf(week, day), SLOTS[slot].propose)
  const invitees = selected.filter(id => isFree(friends[id] ?? [], range))
  return { start: start.toISOString(), invitees: invitees.join(',') }
}
