import { ApiError } from '@/api/client'
import { MockApi, MOCK_ENSEMBLE_CODE } from '@/api/mock/MockApi'

const api = () => new MockApi(0)
const window = () => {
  const from = new Date()
  from.setDate(from.getDate() + 1)
  const to = new Date(from)
  to.setDate(to.getDate() + 6)
  return { search_from: from.toISOString(), search_to: to.toISOString() }
}

test('responding to an invitation updates my participation', async () => {
  const a = api()
  const h = await a.respond('h-chloe', 'accepted')
  expect(h.participants.find(p => p.user?.id === 'u-jordan')?.status).toBe('accepted')
})

test('hangouts I am not part of are hidden (IDOR, §10)', async () => {
  const a = api()
  a.db.hangouts.push({ ...a.db.hangouts[0]!, id: 'h-foreign', creator: { id: 'u-x', display_name: 'X', avatar_url: null }, participants: [] })
  await expect(a.getHangout('h-foreign')).rejects.toMatchObject({ status: 404 })
  expect((await a.listHangouts()).some(h => h.id === 'h-foreign')).toBe(false)
})

test('RM-02: at most 16 participants', async () => {
  const a = api()
  const ids = Array.from({ length: 16 }, (_, i) => `u-${i}`)
  await expect(a.createHangout({ title: 'Big', duration_min: 60, ...window(), invitee_ids: ids })).rejects.toBeInstanceOf(ApiError)
})

test('created hangouts get a matching result from everyone’s availabilities', async () => {
  const a = api()
  const h = await a.createHangout({ title: 'Hangout diner', category: 'Diner', duration_min: 60, ...window(), invitee_ids: ['u-chloe', 'u-jaad'] })
  expect(h.status).toBe('pending')
  const m = await a.getMatching(h.id)
  expect(m.slots.length).toBeGreaterThan(0)
  expect(m.slots.length).toBeLessThanOrEqual(5)
  for (const s of m.slots) expect(new Date(s.end).getTime() - new Date(s.start).getTime()).toBe(60 * 60_000)
})

test('only the creator can confirm a slot', async () => {
  const a = api()
  const slot = { start: new Date().toISOString(), end: new Date(Date.now() + 3600_000).toISOString() }
  await expect(a.confirmHangout('h-chloe', slot)).rejects.toMatchObject({ status: 403 })
  const mine = await a.confirmHangout('h-danielle-out', slot)
  expect(mine.status).toBe('confirmed')
})

test('location shares are limited to 15 min – 4 h (§8.1)', async () => {
  const a = api()
  await expect(a.startLocationShare({ recipient_ids: ['u-theo'], duration_min: 5 })).rejects.toBeInstanceOf(ApiError)
  await expect(a.startLocationShare({ recipient_ids: ['u-theo'], duration_min: 300 })).rejects.toBeInstanceOf(ApiError)
  const share = await a.startLocationShare({ recipient_ids: ['u-theo'], duration_min: 60 })
  expect(new Date(share.expires_at).getTime() - new Date(share.started_at).getTime()).toBe(3600_000)
})

test('position updates carry a distance rounded to 100 m (§8.4)', async () => {
  const a = new MockApi(1)
  const update = await new Promise<{ distance_m: number }>(resolve => {
    const ws = a.connectLocation({ onUpdate: resolve })
    ws.send({ lat: 50.6366, lng: 3.0635 })
  })
  expect(update.distance_m % 100).toBe(0)
})

test('invite links are single-use', async () => {
  const a = api()
  const link = await a.createInvite('h-danielle-out', 'Marie L.')
  expect(link.url).toBe(`https://intentional.app/i/${link.token}`)
  expect(link.token.length * Math.log2(32)).toBeGreaterThanOrEqual(128)
  await a.claimInvite(link.token)
  await expect(a.claimInvite(link.token)).rejects.toMatchObject({ status: 410 })
})

test('#Ensemble unlocks with the physical-box code only', async () => {
  const a = api()
  await expect(a.verifyPurchase({ kind: 'physical_code', value: 'nope' })).rejects.toBeInstanceOf(ApiError)
  expect((await a.verifyPurchase({ kind: 'physical_code', value: MOCK_ENSEMBLE_CODE.toLowerCase() })).ensemble_unlocked).toBe(true)
})

test('void endpoints resolve (regression: cloning `undefined` threw)', async () => {
  const a = api()
  await expect(a.requestOtp('+33612345678')).resolves.toBeUndefined()
  await expect(a.stopLocationShare('s-1')).resolves.toBeUndefined()
  await expect(a.cancelHangout('h-danielle-out')).resolves.toBeUndefined()
})

test('agenda: my week is replaced, friends only expose free/busy intervals', async () => {
  const a = api()
  const monday = new Date()
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const sunday = new Date(monday)
  sunday.setDate(sunday.getDate() + 7)
  const range = { from: monday.toISOString(), to: sunday.toISOString() }
  const slot = { slot_start: new Date(monday.getTime() + 9 * 3_600_000).toISOString(), slot_end: new Date(monday.getTime() + 11 * 3_600_000).toISOString() }

  await a.putMyAvailability({ ...range, slots: [slot] })
  expect(await a.getMyAvailability(range)).toEqual([slot])

  const friends = await a.getFriendsAvailability(['u-chloe', 'u-stranger'], range)
  expect(Object.keys(friends)).toEqual(['u-chloe'])
  expect(friends['u-chloe']!.length).toBeGreaterThan(0)
  for (const s of friends['u-chloe']!) expect(Object.keys(s).sort()).toEqual(['slot_end', 'slot_start'])

  await expect(a.putMyAvailability({ ...range, slots: [{ slot_start: range.to, slot_end: new Date(sunday.getTime() + 3_600_000).toISOString() }] })).rejects.toMatchObject({ status: 422 })
})

test('a number other than the demo one opens a new, empty account', async () => {
  const api = new MockApi(0)
  await api.verifyOtp('+33700000042', '123456')
  const me = await api.getMe()
  expect(me.display_name).toBe('Membre 42')
  expect(await api.getFriends()).toEqual([])
  expect(await api.listHangouts()).toEqual([])
  // Back to the demo number: Jordan's account, every mockup filled in.
  await api.verifyOtp('+33612345678', '123456')
  expect((await api.getMe()).display_name).toBe('Jordan')
})

test('friend requests: pending first, and only friends can be invited', async () => {
  const api = new MockApi(0)
  await api.verifyOtp('+33700000042', '123456')
  const f = await api.requestFriend('u-chloe')
  expect(f.status).toBe('pending')
  await expect(api.requestFriend('u-chloe')).rejects.toMatchObject({ code: 'already_requested' })
  const now = Date.now()
  const window = { search_from: new Date(now + 86_400_000).toISOString(), search_to: new Date(now + 3 * 86_400_000).toISOString() }
  await expect(api.createHangout({ title: 'Café', duration_min: 60, ...window, invitee_ids: ['u-chloe'] })).rejects.toMatchObject({ code: 'not_a_friend' })
  await api.answerFriendRequest('u-chloe', { status: 'accepted' })
  expect((await api.createHangout({ title: 'Café', duration_min: 60, ...window, invitee_ids: ['u-chloe'] })).participants).toHaveLength(2)
})
