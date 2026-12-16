import type { Friend, Hangout, Me } from '@/api/types'

/**
 * A new account still has the name the backend gives it at sign-up (« Membre 78 », `routers/auth.py`):
 * the profile step of the first launch asks for a real first name.
 */
export const needsProfile = (me: Me) => !me.display_name.trim() || /^Membre \d{2}$/.test(me.display_name.trim())

/** Default name shown in the field: empty while it is still the sign-up placeholder. */
export const initialName = (me: Me) => (needsProfile(me) ? '' : me.display_name)

/** Cities of the launch (cahier des charges : bêta Lille, puis Lyon et Bruxelles). */
export const CITIES = ['Lille', 'Lyon', 'Bruxelles'] as const

/**
 * The first-launch home (checklist « Pour bien démarrer ») is shown until I take part in a hangout:
 * one I proposed, or one I accepted.
 */
export const isFirstRun = (hangouts: Hangout[], meId: string) =>
  !hangouts.some(h => h.creator.id === meId || h.participants.some(p => p.user?.id === meId && p.status === 'accepted'))

/** Friends I asked or who accepted: the checklist's first step is done as soon as there is one. */
export const myFriendships = (friends: Friend[]) => friends.filter(f => f.status === 'accepted' || f.status === 'pending')
