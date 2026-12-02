import { cellState, isFree, proposal, slotInterval, subtract, toggleSlot, weekStart } from '@/lib/agenda'
import type { Interval } from '@/lib/matching'

// Monday 6 July 2026, local time.
const week = new Date(2026, 6, 6)
const at = (day: number, h: number, m = 0) => new Date(2026, 6, 6 + day, h, m)
const range = (day: number, from: number, to: number): Interval => [at(day, from), at(day, to)]

describe('weekStart', () => {
  test('returns Monday 00:00 of the week, Sunday included', () => {
    expect(weekStart(new Date(2026, 6, 12, 22))).toEqual(week)
    expect(weekStart(new Date(2026, 6, 6, 0, 1))).toEqual(week)
    expect(weekStart(new Date(2026, 6, 8), 1)).toEqual(new Date(2026, 6, 13))
  })
})

describe('free / busy per slot', () => {
  test('free needs at least 60 minutes of the slot', () => {
    const evening = slotInterval(week, 0, 3) // Mon 18:00–23:00
    expect(isFree([range(0, 18, 19)], evening)).toBe(true)
    expect(isFree([[at(0, 18), at(0, 18, 59)]], evening)).toBe(false)
    expect(isFree([range(0, 17, 18)], evening)).toBe(false)
    // Two pieces that add up to an hour count too.
    expect(isFree([[at(0, 18), at(0, 18, 30)], [at(0, 20), at(0, 20, 30)]], evening)).toBe(true)
  })

  test('toggleSlot marks a slot free, then busy again', () => {
    const noon = slotInterval(week, 2, 1)
    const on = toggleSlot([], noon)
    expect(isFree(on, noon)).toBe(true)
    expect(isFree(toggleSlot(on, noon), noon)).toBe(false)
  })

  test('subtract keeps what is outside the cut', () => {
    expect(subtract([range(0, 8, 23)], range(0, 12, 14))).toEqual([range(0, 8, 12), range(0, 14, 23)])
  })
})

describe('friends grid', () => {
  const friends = { a: [range(5, 18, 23)], b: [range(5, 19, 22)], c: [] as Interval[] }
  const sat = slotInterval(week, 5, 3)

  test('★ only when I and every selected friend are free', () => {
    expect(cellState([range(5, 18, 23)], friends, ['a', 'b'], sat)).toEqual({ count: 2, all: true })
    expect(cellState([], friends, ['a', 'b'], sat)).toEqual({ count: 2, all: false })
    expect(cellState([range(5, 18, 23)], friends, ['a', 'b', 'c'], sat)).toEqual({ count: 2, all: false })
    expect(cellState([range(5, 18, 23)], friends, [], sat)).toEqual({ count: 0, all: false })
  })

  test('the proposal starts at the slot hour and invites only free friends', () => {
    const p = proposal(week, 5, 3, friends, ['a', 'c'])
    expect(new Date(p.start)).toEqual(at(5, 19))
    expect(p.invitees).toBe('a')
    expect(new Date(proposal(week, 0, 1, friends, []).start)).toEqual(at(0, 12, 30))
  })
})
