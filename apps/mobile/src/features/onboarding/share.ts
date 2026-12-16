import { Platform, Share } from 'react-native'
import { strings, t } from '@/i18n'

/** Where the invitation link points: the PWA itself on the web demo, the app's site otherwise. */
const appUrl = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://intentional.app')

/**
 * Shares an invitation to join Intentional (« Partager mon lien », « Inviter »).
 * Native: the system share sheet. Web: the share sheet when the browser has one, else the clipboard.
 */
export async function shareInvite(name?: string): Promise<'shared' | 'copied' | 'failed'> {
  const message = t(name ? strings.welcome.shareMessageTo : strings.welcome.shareMessage, { name: name ?? '', url: appUrl() })
  try {
    if (Platform.OS !== 'web') {
      await Share.share({ message })
      return 'shared'
    }
    const nav = globalThis.navigator as Navigator | undefined
    if (nav?.share) {
      await nav.share({ text: message })
      return 'shared'
    }
    if (nav?.clipboard) {
      await nav.clipboard.writeText(message)
      return 'copied'
    }
  } catch {
    // Share sheet closed without sharing, or clipboard refused.
  }
  return 'failed'
}
