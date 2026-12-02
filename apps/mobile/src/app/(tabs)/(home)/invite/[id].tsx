import { useLocalSearchParams } from 'expo-router'
import { useFriends, useHangout, useMe } from '@/api/hooks'
import { Body, ErrorState, Loading, Screen } from '@/components/ui'
import { Txt } from '@/design-system'
import { InvitationCard } from '@/features/feed/CoverCard'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { strings, t } from '@/i18n'

/** « Chloé t'invite » — the home feed's invitation card, opened from a notification or a link. */
export default function Invite() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const me = useMe()
  const hangout = useHangout(id)
  const friends = useFriends()

  const body = () => {
    if (hangout.isError) return <ErrorState onRetry={() => void hangout.refetch()} />
    if (!hangout.data || !me.data) return <Loading />
    const h = hangout.data
    return (
      <Body>
        <Txt size={22} weight="700" style={{ letterSpacing: -0.44, marginHorizontal: 2, marginBottom: 14 }} accessibilityRole="header">
          {t(strings.invite.title, { name: h.creator.display_name.split(' ')[0] ?? '' })}
        </Txt>
        <InvitationCard h={h} meId={me.data.id} friends={friends.data ?? []} />
      </Body>
    )
  }

  return (
    <Screen>
      <HomeHeader />
      {body()}
    </Screen>
  )
}
