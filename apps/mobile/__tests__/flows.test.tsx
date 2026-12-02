import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library'
import { tokenStore } from '@/api/tokenStore'
import { strings } from '@/i18n'

jest.setTimeout(20_000)
const opts = { timeout: 5000 }

afterEach(async () => {
  await act(() => tokenStore.set(null))
})

test('signed out: intro → Passer → phone login', async () => {
  renderRouter('./src/app', { initialUrl: '/' })
  fireEvent.press(await screen.findByText(strings.intro.skip, {}, opts))
  expect(await screen.findByText(strings.auth.phoneLabel, {}, opts)).toBeTruthy()
})

test('login with OTP lands on "Mes hangouts"', async () => {
  renderRouter('./src/app', { initialUrl: '/login' })
  fireEvent.changeText(await screen.findByLabelText(strings.auth.phoneLabel, {}, opts), '06 12 34 56 78')
  fireEvent.press(screen.getByText(strings.auth.sendCode))
  fireEvent.changeText(await screen.findByLabelText(strings.auth.codeTitle, {}, opts), '123456')
  fireEvent.press(screen.getByText(strings.auth.verify))
  expect(await screen.findByText(strings.header.myHangouts, {}, opts)).toBeTruthy()
})

test('signed in: open Chloé’s pending invitation and accept it', async () => {
  await tokenStore.set({ access_token: 'a', refresh_token: 'r' })
  renderRouter('./src/app', { initialUrl: '/' })

  expect(await screen.findByText('Chloé', {}, opts)).toBeTruthy()
  expect(screen.getByText(strings.status.pending)).toBeTruthy()
  fireEvent.press(screen.getByLabelText(`${strings.list.details} — Chloé vous invite à un hangout diner.`))

  expect(await screen.findByText('Chloé t’invite', {}, opts)).toBeTruthy()
  fireEvent.press(screen.getByText(strings.invite.accept))
  expect(await screen.findByText(strings.invite.accepted, {}, opts)).toBeTruthy()
})
