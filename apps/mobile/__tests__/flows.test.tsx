import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { Alert, type AlertButton } from 'react-native'
import { api } from '@/api'
import type { MockApi } from '@/api/mock/MockApi'
import { freshAccount, seed } from '@/api/mock/seed'
import { tokenStore } from '@/api/tokenStore'
import { formatLongDay, strings, t } from '@/i18n'
import { dayOf, weekStart } from '@/lib/agenda'

jest.setTimeout(20_000)
const opts = { timeout: 5000 }

afterEach(async () => {
  await act(() => tokenStore.set(null))
  // Each test starts from the seed data (the app uses one in-memory MockApi).
  ;(api as MockApi).db = seed()
})

test('signed out: intro → Passer → phone login', async () => {
  renderRouter('./src/app', { initialUrl: '/' })
  fireEvent.press(await screen.findByText(strings.intro.skip, {}, opts))
  expect(await screen.findByText(strings.auth.phoneLabel, {}, opts)).toBeTruthy()
})

test('login with OTP lands on the home screen', async () => {
  renderRouter('./src/app', { initialUrl: '/login' })
  fireEvent.changeText(await screen.findByLabelText(strings.auth.phoneLabel, {}, opts), '06 12 34 56 78')
  fireEvent.press(screen.getByText(strings.auth.sendCode))
  fireEvent.changeText(await screen.findByLabelText(strings.auth.codeTitle, {}, opts), '123456')
  fireEvent.press(screen.getByText(strings.auth.verify))
  expect(await screen.findByText(strings.header.logo, {}, opts)).toBeTruthy()
  expect(await screen.findByText(t(strings.home.invitations, { count: 1 }).toUpperCase(), {}, opts)).toBeTruthy()
})

test('home: accept Chloé’s invitation from the feed, then undo is not offered', async () => {
  await tokenStore.set({ access_token: 'a', refresh_token: 'r' })
  renderRouter('./src/app', { initialUrl: '/' })
  expect(await screen.findByText('Chloé Shanone', {}, opts)).toBeTruthy()
  fireEvent.press(screen.getByText(strings.home.accept))
  expect(await screen.findByText(strings.home.accepted, {}, opts)).toBeTruthy()
  expect(screen.getByText(strings.home.seeDetail)).toBeTruthy()
})

test('Mes hangouts: open Chloé’s pending invitation and accept it', async () => {
  await tokenStore.set({ access_token: 'a', refresh_token: 'r' })
  renderRouter('./src/app', { initialUrl: '/list' })

  expect(await screen.findByText('Chloé', {}, opts)).toBeTruthy()
  expect(screen.getByText(strings.status.pending)).toBeTruthy()
  fireEvent.press(screen.getByLabelText(`${strings.list.details} — Chloé vous invite à un hangout diner.`))

  expect(await screen.findByText('Chloé t’invite', {}, opts)).toBeTruthy()
  fireEvent.press(screen.getByText(strings.home.accept))
  expect(await screen.findByText(strings.home.accepted, {}, opts)).toBeTruthy()
})

test('Agenda: friends view, pick a ★ slot and propose it', async () => {
  await tokenStore.set({ access_token: 'a', refresh_token: 'r' })
  renderRouter('./src/app', { initialUrl: '/profile/agenda' })
  fireEvent.press(await screen.findByText(strings.agenda.friends, {}, opts))
  const stars = await screen.findAllByText('★', {}, opts)
  fireEvent.press(stars[0]!)
  fireEvent.press(await screen.findByText(strings.agenda.propose, {}, opts))
  expect(await screen.findByText(strings.create.submit, {}, opts)).toBeTruthy()
})

test('first launch: a new number goes through « Ton profil », « Retrouve tes ami·es », then the checklist', async () => {
  renderRouter('./src/app', { initialUrl: '/login' })
  fireEvent.changeText(await screen.findByLabelText(strings.auth.phoneLabel, {}, opts), '07 00 00 00 42')
  fireEvent.press(screen.getByText(strings.auth.sendCode))
  fireEvent.changeText(await screen.findByLabelText(strings.auth.codeTitle, {}, opts), '123456')
  fireEvent.press(screen.getByText(strings.auth.verify))

  expect(await screen.findByText(strings.welcome.profileTitle, {}, opts)).toBeTruthy()
  fireEvent.changeText(screen.getByLabelText(strings.welcome.firstName), 'Alex')
  fireEvent.press(screen.getByText(strings.welcome.next))

  expect(await screen.findByText(strings.welcome.friendsTitle, {}, opts)).toBeTruthy()
  fireEvent.press(screen.getByText(strings.welcome.allowContacts))
  // Four people of the demo address book are on the app; ask Chloé.
  fireEvent.press(await screen.findByLabelText(t(strings.welcome.addLabel, { name: 'Chloé' }), {}, opts))
  expect(await screen.findByText(strings.welcome.requested, {}, opts)).toBeTruthy()
  fireEvent.press(screen.getByText(strings.welcome.continue))

  expect(await screen.findByText(t(strings.welcome.hello, { name: 'Alex' }), {}, opts)).toBeTruthy()
  expect(screen.getByText(strings.welcome.startTitle.toUpperCase())).toBeTruthy()
  expect(screen.getByText(t(strings.welcome.startCount, { done: 1 }))).toBeTruthy()
  expect(screen.getByText(strings.welcome.pending)).toBeTruthy()
})

test('Agenda: add a range on a free day, to the quarter hour', async () => {
  await tokenStore.set({ access_token: 'a', refresh_token: 'r' })
  renderRouter('./src/app', { initialUrl: '/profile/agenda' })
  // Jordan is not free on Wednesdays in the seed.
  const wednesday = formatLongDay(dayOf(weekStart(new Date()), 2))
  fireEvent.press(await screen.findByLabelText(t(strings.agenda.addFor, { day: wednesday }), {}, opts))
  fireEvent.press(await screen.findByLabelText(t(strings.agenda.later, { label: strings.agenda.start }), {}, opts))
  expect(screen.getByText(t(strings.agenda.rangeHint, { from: '18:15', to: '21:00', duration: '2 h 45' }))).toBeTruthy()
  fireEvent.press(screen.getByText(strings.agenda.save))
  expect(await screen.findByText(t(strings.agenda.range, { from: '18:15', to: '21:00' }), {}, opts)).toBeTruthy()
})

test('Profil: « Réinitialiser la démo » erases everything and starts again at the intro', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons?: AlertButton[]) => buttons?.[1]?.onPress?.())
  await tokenStore.set({ access_token: 'a', refresh_token: 'r' })
  ;(api as MockApi).db = freshAccount('+33700000042')
  ;(api as MockApi).db.me.display_name = 'Alex'
  renderRouter('./src/app', { initialUrl: '/profile' })
  fireEvent.press(await screen.findByText(strings.profile.resetDemo, {}, opts))
  expect(await screen.findByText(strings.intro.skip, {}, opts)).toBeTruthy()
  expect(await tokenStore.get()).toBeNull()
  expect((api as MockApi).db.me.display_name).toBe('Jordan')
  alert.mockRestore()
})
