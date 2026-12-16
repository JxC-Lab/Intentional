import { useQuery } from '@tanstack/react-query'
import { Contact, ContactField, getPermissionsAsync, requestPermissionsAsync } from 'expo-contacts'
import { Platform } from 'react-native'
import { api, isMockApi } from '@/api'
import { DEMO_PHONES } from '@/api/mock/demo'
import type { PublicUser } from '@/api/types'
import { hashPhone } from '@/lib/hash'
import { toE164 } from '@/lib/phone'

export interface DeviceContact {
  name: string
  phoneHash: string
}

export type ContactsState =
  | { status: 'denied' }
  | { status: 'ready'; onApp: PublicUser[]; notOnApp: DeviceContact[] }

/** Demo address book (web, or a device with no contact): four people are on the app (`mock/seed.ts`). */
const DEMO: { name: string; phone: string }[] = [
  { name: 'Chloé S.', phone: DEMO_PHONES.chloe },
  { name: 'Lilou M.', phone: DEMO_PHONES.lilou },
  { name: 'Jules', phone: DEMO_PHONES.jules },
  { name: 'Isaure P.', phone: DEMO_PHONES.isaure },
  { name: 'Marie L.', phone: '+33611111111' },
  { name: 'Théo B.', phone: '+33622222222' },
]

async function readAddressBook(): Promise<{ name: string; phone: string }[] | null> {
  if (Platform.OS === 'web') return isMockApi ? DEMO : []
  const current = await getPermissionsAsync()
  const perm = current.granted ? current : await requestPermissionsAsync()
  if (!perm.granted) return null
  const rows = await Contact.getAllDetails([ContactField.FULL_NAME, ContactField.PHONES])
  const out = rows.flatMap(r => (r.phones ?? []).map(p => ({ name: r.fullName ?? p.number ?? '', phone: p.number ?? '' })))
  return out.length || !isMockApi ? out : DEMO
}

/**
 * L1 contact import: numbers are normalised to E.164 and hashed on the device; only the hashes are
 * sent to `POST /contacts/match`. Contacts not on the app never leave the phone.
 */
export async function loadContacts(): Promise<ContactsState> {
  const book = await readAddressBook()
  if (!book) return { status: 'denied' }
  const byHash = new Map<string, DeviceContact>()
  for (const { name, phone } of book) {
    const e164 = toE164(phone)
    if (!e164) continue
    const phoneHash = await hashPhone(e164)
    if (!byHash.has(phoneHash)) byHash.set(phoneHash, { name, phoneHash })
  }
  const matches = byHash.size ? await api.matchContacts([...byHash.keys()]) : []
  const matched = new Set(matches.map(m => m.phone_hash))
  return {
    status: 'ready',
    onApp: matches.map(m => m.user),
    notOnApp: [...byHash.values()].filter(c => !matched.has(c.phoneHash)).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
  }
}

/** `enabled: false` until the person agreed: on a phone, reading the address book asks for the permission. */
export const useDeviceContacts = (enabled = true) => useQuery({ queryKey: ['device-contacts'], queryFn: loadContacts, staleTime: 5 * 60_000, enabled })
