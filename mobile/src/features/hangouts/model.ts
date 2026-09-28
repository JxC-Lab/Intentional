import type { Hangout, ParticipantStatus } from '@/api/types'

/** How a hangout row shows its state (mockup: text, "En attente" badge, ✓ or ✕). */
export type RowStatus = 'accepted' | 'declined' | 'pending' | 'ok' | 'no'

export const isReceived = (h: Hangout, meId: string) => h.creator.id !== meId

export const myParticipation = (h: Hangout, meId: string): ParticipantStatus | null =>
  h.participants.find(p => p.user?.id === meId)?.status ?? null

export const isPendingInvite = (h: Hangout, meId: string) =>
  isReceived(h, meId) && h.status !== 'cancelled' && myParticipation(h, meId) === 'invited'

/** Everyone but me, by display name (invitees not on the app use their label). */
export const otherNames = (h: Hangout, meId: string) =>
  h.participants.filter(p => p.user?.id !== meId).map(p => p.user?.display_name ?? p.invite_label ?? '?')

export function rowStatus(h: Hangout, meId: string): RowStatus {
  if (isReceived(h, meId)) {
    const mine = myParticipation(h, meId)
    if (mine === 'accepted') return 'accepted'
    if (mine === 'declined') return 'declined'
    return 'pending'
  }
  if (h.status === 'cancelled') return 'no'
  const invitees = h.participants.filter(p => p.user?.id !== meId)
  if (invitees.some(p => p.status === 'accepted')) return 'ok'
  if (invitees.length > 0 && invitees.every(p => p.status === 'declined')) return 'no'
  return 'pending'
}

export const matchesFilter = (s: RowStatus, filter: 'all' | 'accepted' | 'declined') =>
  filter === 'all' || (filter === 'accepted' ? s === 'accepted' || s === 'ok' : s === 'declined' || s === 'no')

/** Start date to display: the confirmed slot, else the start of the search window. */
export const displayStart = (h: Hangout) => new Date(h.confirmed_start ?? h.search_from ?? h.created_at)
