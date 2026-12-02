import { findCommonSlots, match, merge, proposeSlots, type Interval } from '@/lib/matching'

// Mirrors the pytest suite of cahier des charges §7.3 (months are 0-based in JS).
const dt = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi)
const pairs = (xs: Interval[]) => xs.map(([s, e]) => [s.getTime(), e.getTime()])

describe('findCommonSlots (§7.3)', () => {
  test('overlap basic', () => {
    const avails = {
      alice: [[dt(2026, 10, 3, 18), dt(2026, 10, 3, 22)]] as Interval[],
      bob: [[dt(2026, 10, 3, 19), dt(2026, 10, 3, 23)]] as Interval[],
    }
    expect(pairs(findCommonSlots(avails))).toEqual(pairs([[dt(2026, 10, 3, 19), dt(2026, 10, 3, 22)]]))
  })

  test('overlap too short is rejected', () => {
    const avails = {
      alice: [[dt(2026, 10, 3, 18), dt(2026, 10, 3, 19, 30)]] as Interval[],
      bob: [[dt(2026, 10, 3, 19), dt(2026, 10, 3, 23)]] as Interval[],
    }
    expect(findCommonSlots(avails, 60)).toEqual([])
    expect(pairs(findCommonSlots(avails, 30))).toEqual(pairs([[dt(2026, 10, 3, 19), dt(2026, 10, 3, 19, 30)]]))
  })

  test('three users, multiple slots and merge', () => {
    const avails = {
      alice: [[dt(2026, 10, 3, 10), dt(2026, 10, 3, 12)], [dt(2026, 10, 3, 11), dt(2026, 10, 3, 14)]] as Interval[],
      bob: [[dt(2026, 10, 3, 9), dt(2026, 10, 3, 11)], [dt(2026, 10, 3, 13), dt(2026, 10, 3, 18)]] as Interval[],
      chloe: [[dt(2026, 10, 3, 8), dt(2026, 10, 3, 20)]] as Interval[],
    }
    expect(pairs(findCommonSlots(avails))).toEqual(pairs([
      [dt(2026, 10, 3, 10), dt(2026, 10, 3, 11)],
      [dt(2026, 10, 3, 13), dt(2026, 10, 3, 14)],
    ]))
  })

  test('no overlap and empty', () => {
    const avails = {
      alice: [[dt(2026, 10, 3, 8), dt(2026, 10, 3, 9)]] as Interval[],
      bob: [[dt(2026, 10, 3, 10), dt(2026, 10, 3, 11)]] as Interval[],
    }
    expect(findCommonSlots(avails)).toEqual([])
    expect(findCommonSlots({})).toEqual([])
    expect(findCommonSlots({ alice: [] })).toEqual([])
  })
})

describe('merge', () => {
  test('touching ranges are fused and empty ranges dropped', () => {
    const out = merge([[dt(2026, 10, 3, 12), dt(2026, 10, 3, 13)], [dt(2026, 10, 3, 10), dt(2026, 10, 3, 12)], [dt(2026, 10, 3, 15), dt(2026, 10, 3, 15)]])
    expect(pairs(out)).toEqual(pairs([[dt(2026, 10, 3, 10), dt(2026, 10, 3, 13)]]))
  })
})

describe('proposeSlots (RM-01)', () => {
  test('cuts ranges into quarter-hour aligned proposals of the requested duration', () => {
    const out = proposeSlots([[dt(2026, 10, 5, 18, 10), dt(2026, 10, 5, 20, 30)]], 60)
    expect(pairs(out)).toEqual(pairs([
      [dt(2026, 10, 5, 18, 15), dt(2026, 10, 5, 19, 15)],
      [dt(2026, 10, 5, 19, 15), dt(2026, 10, 5, 20, 15)],
    ]))
  })

  test('nearest day first, evening before daytime within a day, at most 5', () => {
    const out = proposeSlots([
      [dt(2026, 10, 6, 9), dt(2026, 10, 6, 22)], // Tuesday 9h-22h
      [dt(2026, 10, 5, 12), dt(2026, 10, 5, 13)], // Monday lunch
    ], 60)
    expect(out).toHaveLength(5)
    expect(out[0]![0]).toEqual(dt(2026, 10, 5, 12)) // Monday comes first despite being daytime
    expect(out[1]![0].getHours()).toBeGreaterThanOrEqual(18) // Tuesday evening before Tuesday morning
  })
})

describe('match (RM-03 fallback)', () => {
  test('drops the one participant who blocks everyone else', () => {
    const r = match({
      a: [[dt(2026, 10, 3, 18), dt(2026, 10, 3, 21)]],
      b: [[dt(2026, 10, 3, 18), dt(2026, 10, 3, 21)]],
      c: [[dt(2026, 10, 3, 8), dt(2026, 10, 3, 9)]],
    }, 60)
    expect(r.complete).toBe(false)
    expect(r.participantIds.sort()).toEqual(['a', 'b'])
    expect(r.slots.length).toBeGreaterThan(0)
  })

  test('complete match when everyone is free', () => {
    const r = match({ a: [[dt(2026, 10, 3, 18), dt(2026, 10, 3, 20)]], b: [[dt(2026, 10, 3, 19), dt(2026, 10, 3, 21)]] }, 60)
    expect(r.complete).toBe(true)
    expect(pairs(r.slots)).toEqual(pairs([[dt(2026, 10, 3, 19), dt(2026, 10, 3, 20)]]))
  })
})
