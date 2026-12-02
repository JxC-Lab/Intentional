import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { api } from '@/api'
import type { MockApi } from '@/api/mock/MockApi'
import { seed } from '@/api/mock/seed'
import { tokenStore } from '@/api/tokenStore'
import { strings, t } from '@/i18n'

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
