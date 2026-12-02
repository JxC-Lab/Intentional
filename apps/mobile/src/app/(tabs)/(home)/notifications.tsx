import { router } from 'expo-router'
import { View } from 'react-native'
import { useFriends, useHangouts, useMe, useRespond } from '@/api/hooks'
import { Body, EmptyState, Loading, MetaLine, MiniAvatar, FeedRow, LinkText, Screen, Tap, Title, TopBar } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { displayStart, isReceived, myParticipation } from '@/features/hangouts/model'
import { BellButton, PlusButton } from '@/features/nav/HomeHeader'
import { formatTime, strings, t } from '@/i18n'

/** Received invitations, answerable in place (`POST /hangouts/{id}/respond`). */
export default function Notifications() {
  const { colors } = useTheme()
  const me = useMe()
  const hangouts = useHangouts()
  const friends = useFriends()
  const respond = useRespond()

  const body = () => {
    if (!me.data || !hangouts.data) return <Loading />
    const meId = me.data.id
    const received = hangouts.data.filter(h => isReceived(h, meId) && h.status !== 'cancelled')
    if (received.length === 0) return <EmptyState>{strings.notifications.empty}</EmptyState>
    const small = { borderWidth: 1, borderColor: colors.accent, borderRadius: 9, paddingVertical: 1, paddingHorizontal: 6 } as const
    return (
      <Body contentStyle={{ paddingTop: 30, paddingHorizontal: 28 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 28 }}>
          <Txt size={15} weight="600" color="textMuted">{strings.notifications.received} ⇕</Txt>
          <Txt size={15} weight="600" color="textMuted">{strings.notifications.all} ⇕</Txt>
        </View>
        {received.map(h => {
          const mine = myParticipation(h, meId)
          const circle = friends.data?.find(f => f.id === h.creator.id)?.circle
          const title = h.title.charAt(0).toLowerCase() + h.title.slice(1)
          const busy = respond.isPending && respond.variables?.id === h.id
          return (
            <FeedRow
              key={h.id}
              image={h.image_url}
              avatar={<MiniAvatar uri={h.creator.avatar_url} circle={circle ? strings.circles[circle] : undefined} />}
              who={h.creator.display_name.split(' ')[0] ?? ''}
              text={t(strings.list.invitesYou, { title })}
              meta={<MetaLine time={formatTime(displayStart(h))} />}
              footer={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5, minHeight: 20 }}>
                  <Tap onPress={() => router.push(mine === 'invited' ? `/invite/${h.id}` : `/hangout/${h.id}`)} accessibilityRole="link" style={{ flex: 1 }}>
                    <LinkText numberOfLines={1}>{strings.list.details}</LinkText>
                  </Tap>
                  {mine === 'invited' ? (
                    <>
                      <Tap disabled={busy} onPress={() => respond.mutate({ id: h.id, status: 'declined' })} style={[small, { backgroundColor: colors.cream }]}>
                        <Txt size={11} color="accent">{strings.invite.decline}</Txt>
                      </Tap>
                      <Tap disabled={busy} onPress={() => respond.mutate({ id: h.id, status: 'accepted' })} style={[small, { backgroundColor: colors.accent, paddingHorizontal: 7 }]}>
                        <Txt size={11} color="onAccent">{strings.invite.accept}</Txt>
                      </Tap>
                    </>
                  ) : (
                    <Txt size={11} color="accent" accessibilityLiveRegion="polite">{mine === 'accepted' ? strings.status.accepted : strings.status.declined}</Txt>
                  )}
                </View>
              }
            />
          )
        })}
      </Body>
    )
  }

  return (
    <Screen>
      <TopBar style={{ paddingLeft: 28, paddingRight: 20, paddingBottom: 14, gap: 22 }}>
        <Title flex>{strings.header.notifications}</Title>
        <PlusButton />
        <BellButton onPress={() => router.back()} />
      </TopBar>
      {body()}
    </Screen>
  )
}
