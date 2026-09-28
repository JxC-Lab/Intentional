import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '@/api'
import { Loading, PrimaryButton } from '@/components/ui'
import { Txt } from '@/design-system'
import { rememberInviteToken } from '@/features/session/pendingInvite'
import { useSession } from '@/features/session/SessionProvider'
import { strings } from '@/i18n'

/**
 * Universal / App Link `https://intentional.app/i/{token}`.
 * Signed in: `POST /invites/claim` then open the hangout. Signed out: remember the token, go to login.
 */
export default function ClaimInvite() {
  const { token } = useLocalSearchParams<{ token: string }>()
  const { status } = useSession()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (status !== 'signedIn' || !token) return
    api.claimInvite(token)
      .then(h => router.replace(`/hangout/${h.id}`))
      .catch(() => setFailed(true))
  }, [status, token])

  useEffect(() => {
    if (status === 'signedOut') rememberInviteToken(token ?? null)
  }, [status, token])

  if (status === 'signedOut') return <Redirect href="/login" />
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 40 }}>
      {failed ? (
        <>
          <Txt align="center" color="textSecondary">{strings.claim.failed}</Txt>
          <PrimaryButton label={strings.invite.myHangouts} onPress={() => router.replace('/')} />
        </>
      ) : (
        <>
          <Loading />
          <Txt color="textMuted">{strings.claim.loading}</Txt>
        </>
      )}
    </View>
  )
}
