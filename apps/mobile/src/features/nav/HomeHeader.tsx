import { router } from 'expo-router'
import { View } from 'react-native'
import { useHangouts, useMe } from '@/api/hooks'
import { BellOutlineIcon, CalendarIcon, PlusIcon } from '@/components/icons'
import { Avatar, Tap, TopBar } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { isPendingInvite } from '@/features/hangouts/model'
import { strings, t } from '@/i18n'

export function usePendingInvites() {
  const { data: me } = useMe()
  const { data } = useHangouts()
  return me && data ? data.filter(h => isPendingInvite(h, me.id)) : []
}

/** Bell with a dot when invitations are pending; the count stays in the accessibility label. */
function BellButton() {
  const { colors } = useTheme()
  const count = usePendingInvites().length
  return (
    <Tap
      onPress={() => router.push('/notifications')}
      accessibilityLabel={count ? `${strings.header.notifications}, ${t(strings.header.notificationsBadge, { count })}` : strings.header.notifications}
    >
      <View>
        <BellOutlineIcon color={colors.accent} />
        {count ? <View style={{ position: 'absolute', top: 0, right: 1, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent, borderWidth: 1.5, borderColor: colors.surface }} /> : null}
      </View>
    </Tap>
  )
}

/**
 * Header of every main screen (v2): « + » · logotype · agenda · bell · my avatar.
 * Conversation keeps its own header; #Ensemble and the intro have none.
 */
export function HomeHeader() {
  const { colors } = useTheme()
  const { data: me } = useMe()
  return (
    <TopBar>
      <View style={{ width: 40 }}>
        <Tap onPress={() => router.push('/create')} accessibilityLabel={strings.header.create} style={{ alignSelf: 'flex-start' }}>
          <PlusIcon color={colors.accent} />
        </Tap>
      </View>
      <Tap onPress={() => router.navigate('/')} accessibilityRole="link" accessibilityLabel={strings.header.home} style={{ flex: 1, alignItems: 'center' }}>
        <Txt size={21} weight="700" color="accent" style={{ letterSpacing: -0.42 }} numberOfLines={1}>{strings.header.logo}</Txt>
      </Tap>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Tap onPress={() => router.push('/profile/agenda')} accessibilityLabel={strings.header.agenda}>
          <CalendarIcon color={colors.accent} />
        </Tap>
        <BellButton />
        <Tap onPress={() => router.navigate('/profile')} accessibilityLabel={strings.header.profile} hitSlop={4}>
          <Avatar uri={me?.avatar_url} name={me?.display_name} size={38} ring={2} />
        </Tap>
      </View>
    </TopBar>
  )
}
