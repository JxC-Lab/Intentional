import { addRange, cellState, dayRanges, formatMinute, isFree, proposal, removeRange, slotInterval, subtract, weekStart } from '@/lib/agenda'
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

  test('subtract keeps what is outside the cut', () => {
    expect(subtract([range(0, 8, 23)], range(0, 12, 14))).toEqual([range(0, 8, 12), range(0, 14, 23)])
  })
})

describe('my ranges, day by day', () => {
  test('a range is added and removed to the quarter hour', () => {
    const mine = addRange([], week, 1, [18 * 60 + 30, 22 * 60])
    expect(dayRanges(mine, week, 1)).toEqual([[1110, 1320]])
    expect(formatMinute(1110)).toBe('18:30')
    expect(dayRanges(mine, week, 0)).toEqual([])
    expect(removeRange(mine, week, 1, [1110, 1320])).toEqual([])
  })

  test('overlapping ranges merge, a range can end at midnight', () => {
    let mine = addRange([], week, 4, [18 * 60, 21 * 60])
    mine = addRange(mine, week, 4, [20 * 60, 24 * 60])
    expect(dayRanges(mine, week, 4)).toEqual([[1080, 1440]])
    expect(formatMinute(1440)).toBe('24:00')
    // Midnight belongs to Friday, not to Saturday.
    expect(dayRanges(mine, week, 5)).toEqual([])
  })

  test('a range of an hour or more makes its slot free in the friends grid', () => {
    expect(isFree(addRange([], week, 3, [12 * 60, 13 * 60]), slotInterval(week, 3, 1))).toBe(true)
    expect(isFree(addRange([], week, 3, [12 * 60, 12 * 60 + 45]), slotInterval(week, 3, 1))).toBe(false)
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

  test('the proposal starts when my own range starts inside the slot', () => {
    expect(new Date(proposal(week, 5, 3, friends, ['a'], [[at(5, 18, 30), at(5, 22)]]).start)).toEqual(at(5, 18, 30))
    // My range starts before the slot: the slot's start.
    expect(new Date(proposal(week, 5, 3, friends, ['a'], [range(5, 16, 22)]).start)).toEqual(at(5, 18))
  })
})
