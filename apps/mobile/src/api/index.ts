import { Platform } from 'react-native'
import type { IntentionalApi } from './client'
import { HttpApi } from './http'
import { MockApi } from './mock/MockApi'

export * from './client'
export type * from './types'

const mode = process.env.EXPO_PUBLIC_API_MODE ?? 'mock'
export const isMockApi = mode !== 'http'

// Held in an object: with the API mode inlined at build time, a bare `let` read only by the HTTP
// branch was dropped by the minifier while its assignment stayed, crashing the production bundle.
const listeners = { signedOut: () => {} }
/** Called by the HTTP client when a refresh fails; the session provider routes back to login. */
export const onSignedOut = (fn: () => void) => {
  listeners.signedOut = fn
}

// Simulated network latency, disabled under Jest (expo-router's test harness uses fake timers).
const MOCK_LATENCY_MS = process.env.NODE_ENV === 'test' ? 0 : 180

export const api: IntentionalApi = isMockApi
  ? new MockApi(MOCK_LATENCY_MS, new Date(), Platform.OS === 'web' && process.env.NODE_ENV !== 'test' ? 'intentional.demo' : undefined)
  : new HttpApi(process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000', () => listeners.signedOut())
