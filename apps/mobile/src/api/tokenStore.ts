import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import type { Tokens } from './types'

const KEY = 'intentional.tokens'

/**
 * Keeps the JWT pair. Native: Keychain / Keystore via SecureStore.
 * Web (dev preview only): memory, so tokens never land in localStorage.
 */
let memory: Tokens | null = null
const secure = Platform.OS !== 'web'

export const tokenStore = {
  async get(): Promise<Tokens | null> {
    if (!secure) return memory
    const raw = await SecureStore.getItemAsync(KEY)
    return raw ? (JSON.parse(raw) as Tokens) : null
  },
  async set(tokens: Tokens | null) {
    memory = tokens
    if (!secure) return
    if (tokens) await SecureStore.setItemAsync(KEY, JSON.stringify(tokens))
    else await SecureStore.deleteItemAsync(KEY)
  },
}
