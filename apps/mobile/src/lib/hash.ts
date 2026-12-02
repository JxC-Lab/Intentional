import * as Crypto from 'expo-crypto'

const SALT = process.env.EXPO_PUBLIC_PHONE_HASH_SALT ?? 'intentional-dev-salt'

/** SHA-256(salt + E.164), hex — must match the backend's `users.phone_hash`. */
export function hashPhone(e164: string, salt = SALT): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}${e164}`)
}
