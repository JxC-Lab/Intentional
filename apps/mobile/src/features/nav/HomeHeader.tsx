import { router } from 'expo-router'
import { View } from 'react-native'
import { useHangouts, useMe } from '@/api/hooks'
import { BellIcon, PlusIcon } from '@/components/icons'
import { Badge, Tap, TopBar } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { isPendingInvite } from '@/features/hangouts/model'
import { strings, t } from '@/i18n'

export function usePendingInvites() {
  const { data: me } = useMe()
  const { data } = useHangouts()
  return me && data ? data.filter(h => isPendingInvite(h, me.id)) : []
}

export function PlusButton() {
  const { colors } = useTheme()
  return (
    <Tap onPress={() => router.push('/create')} accessibilityLabel={strings.header.create} style={{ paddingBottom: 4 }}>
      <PlusIcon color={colors.accent} />
    </Tap>
  )
}

/** Bell with the pending-invitation count. `onPress` defaults to opening Notifications. */
export function BellButton({ onPress = () => router.push('/notifications') }: { onPress?: () => void }) {
  const { colors } = useTheme()
  const count = usePendingInvites().length
  return (
    <Tap onPress={onPress} accessibilityLabel={count ? `${strings.header.notifications}, ${t(strings.header.notificationsBadge, { count })}` : strings.header.notifications} style={{ paddingBottom: 6 }}>
      <View>
        <BellIcon color={colors.accent} />
        {count ? <Badge count={count} /> : null}
      </View>
    </Tap>
  )
}

/** Header of every "Accueil" screen: Mes hangout (underlined) · Mes évènements · + · bell. */
export function HomeHeader() {
  const { colors } = useTheme()
  return (
    <TopBar style={{ paddingLeft: 24, paddingRight: 20, paddingBottom: 14, gap: 14 }}>
      <Tap onPress={() => router.navigate('/')} accessibilityRole="link" style={{ paddingBottom: 4, borderBottomWidth: 3, borderBottomColor: colors.accent }}>
        <Txt size={19} color="accent" numberOfLines={1}>{strings.header.myHangouts}</Txt>
      </Tap>
      <Tap onPress={() => router.navigate('/discover')} accessibilityRole="link" style={{ paddingBottom: 7 }}>
        <Txt size={12} color="accent" numberOfLines={1}>{strings.header.myEvents}</Txt>
      </Tap>
      <View style={{ flex: 1 }} />
      <PlusButton />
      <BellButton />
    </TopBar>
  )
}
