import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import type { Tokens } from './types'

const KEY = 'intentional.tokens'

/**
 * Keeps the JWT pair.
 * - Native: Keychain / Keystore via SecureStore.
 * - Web against the real backend: memory only, so real tokens never land in localStorage.
 * - Web demo (mock API, e.g. the PWA on Vercel): localStorage, so the installed app stays signed in
 *   between launches. These are fake `mock-…` tokens that open nothing.
 */
let memory: Tokens | null = null
const secure = Platform.OS !== 'web'
const demoWeb = !secure && (process.env.EXPO_PUBLIC_API_MODE ?? 'mock') !== 'http'

const local = {
  get(): Tokens | null {
    try {
      const raw = globalThis.localStorage?.getItem(KEY)
      return raw ? (JSON.parse(raw) as Tokens) : null
    } catch {
      return null
    }
  },
  set(tokens: Tokens | null) {
    try {
      if (tokens) globalThis.localStorage?.setItem(KEY, JSON.stringify(tokens))
      else globalThis.localStorage?.removeItem(KEY)
    } catch {
      // Private browsing or storage disabled: the session simply lasts as long as the tab.
    }
  },
}

export const tokenStore = {
  async get(): Promise<Tokens | null> {
    if (demoWeb) return memory ?? (memory = local.get())
    if (!secure) return memory
    const raw = await SecureStore.getItemAsync(KEY)
    return raw ? (JSON.parse(raw) as Tokens) : null
  },
  async set(tokens: Tokens | null) {
    memory = tokens
    if (demoWeb) return local.set(tokens)
    if (!secure) return
    if (tokens) await SecureStore.setItemAsync(KEY, JSON.stringify(tokens))
    else await SecureStore.deleteItemAsync(KEY)
  },
}
