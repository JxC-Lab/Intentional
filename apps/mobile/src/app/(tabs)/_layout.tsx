import { Redirect, router, Tabs } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { useMe } from '@/api/hooks'
import { needsProfile } from '@/features/onboarding/model'
import { takeInviteToken } from '@/features/session/pendingInvite'
import { InviteBanner } from '@/features/nav/InviteBanner'
import { TabBar } from '@/features/nav/TabBar'

export default function TabsLayout() {
  // An invite link opened before signing up is claimed as soon as the user lands in the app.
  useEffect(() => {
    const token = takeInviteToken()
    if (token) router.push(`/i/${token}`)
  }, [])

  // First launch: a new account (still named « Membre 78 ») goes through « Ton profil » and
  // « Retrouve tes ami·es » before the tabs.
  const me = useMe()
  if (me.isPending) return null
  if (me.data && needsProfile(me.data)) return <Redirect href="/welcome/profile" />

  return (
    <View style={{ flex: 1 }}>
      <Tabs tabBar={props => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="(home)" />
        <Tabs.Screen name="discover" />
        <Tabs.Screen name="reservations" />
        <Tabs.Screen name="chat" />
        <Tabs.Screen name="profile" />
      </Tabs>
      <InviteBanner />
    </View>
  )
}
