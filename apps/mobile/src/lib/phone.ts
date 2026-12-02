/**
 * Phone number helpers for the hashed contact matching (cahier des charges §10, "Minimisation").
 * Numbers are normalised to E.164 and hashed on the device; only hashes reach `/contacts/match`.
 */
const DEFAULT_COUNTRY_CODE = '33' // France (launch market; Belgium is +32 and already typed in E.164)

/** Normalises a user-typed or address-book number to E.164, or returns null if it can't. */
export function toE164(raw: string, defaultCountryCode = DEFAULT_COUNTRY_CODE): string | null {
  const trimmed = raw.trim()
  let digits = trimmed.replace(/[^\d]/g, '')
  if (trimmed.startsWith('+')) {
    // already international
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2)
  } else if (digits.startsWith('0')) {
    digits = defaultCountryCode + digits.slice(1)
  } else {
    return null
  }
  if (digits.length < 8 || digits.length > 15) return null
  return `+${digits}`
}

/** Pretty-prints a French E.164 number: +33612345678 → 06 12 34 56 78. */
export function formatFrench(e164: string) {
  if (!e164.startsWith('+33') || e164.length !== 12) return e164
  return ('0' + e164.slice(3)).replace(/(\d{2})(?=\d)/g, '$1 ')
}
