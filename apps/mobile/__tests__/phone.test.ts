import { hashPhone } from '@/lib/hash'
import { formatFrench, toE164 } from '@/lib/phone'

describe('toE164', () => {
  test.each([
    ['06 12 34 56 78', '+33612345678'],
    ['+33 6 12 34 56 78', '+33612345678'],
    ['0033612345678', '+33612345678'],
    ['+32 470 12 34 56', '+32470123456'],
    ['06.12.34.56.78', '+33612345678'],
  ])('%s → %s', (raw, expected) => expect(toE164(raw)).toBe(expected))

  test.each(['612345678', '', '06 12', 'abc'])('rejects %p', raw => expect(toE164(raw)).toBeNull())
})

test('formatFrench', () => {
  expect(formatFrench('+33612345678')).toBe('06 12 34 56 78')
})

test('hashPhone is a salted SHA-256 (hex, 64 chars) and depends on the salt', async () => {
  const a = await hashPhone('+33612345678', 's1')
  expect(a).toMatch(/^[0-9a-f]{64}$/)
  expect(await hashPhone('+33612345678', 's1')).toBe(a)
  expect(await hashPhone('+33612345678', 's2')).not.toBe(a)
})
