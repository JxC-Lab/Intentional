import { router } from 'expo-router'
import { View } from 'react-native'
import { useFriends, useHangouts, useMe, useRespond } from '@/api/hooks'
import { ActionPair, Avatar, Body, EmptyState, ErrorState, FeedRow, LinkText, Loading, MetaLine, Screen, SectionLabel, StatusPill, Tap } from '@/components/ui'
import { displayStart, isReceived, myParticipation } from '@/features/hangouts/model'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { formatTime, strings, t } from '@/i18n'

/** Received invitations, answerable in place (`POST /hangouts/{id}/respond`). */
export default function Notifications() {
  const me = useMe()
  const hangouts = useHangouts()
  const friends = useFriends()
  const respond = useRespond()

  const body = () => {
    if (hangouts.isError) return <ErrorState onRetry={() => void hangouts.refetch()} />
    if (!me.data || !hangouts.data) return <Loading />
    const meId = me.data.id
    const received = hangouts.data.filter(h => isReceived(h, meId) && h.status !== 'cancelled')
    if (received.length === 0) return <EmptyState>{strings.notifications.empty}</EmptyState>
    return (
      <Body>
        <SectionLabel>{t(strings.notifications.section, { count: received.length })}</SectionLabel>
        <View style={{ gap: 10 }}>
          {received.map(h => {
            const mine = myParticipation(h, meId)
            const circle = friends.data?.find(f => f.id === h.creator.id)?.circle
            const who = h.creator.display_name.split(' ')[0] ?? ''
            const title = h.title.charAt(0).toLowerCase() + h.title.slice(1)
            const busy = respond.isPending && respond.variables?.id === h.id
            const open = () => router.push(mine === 'invited' ? `/invite/${h.id}` : `/hangout/${h.id}`)
            return (
              <FeedRow
                key={h.id}
                image={h.image_url}
                avatar={<Avatar uri={h.creator.avatar_url} name={who} size={22} />}
                who={who}
                tag={circle ? strings.circles[circle] : undefined}
                text={t(strings.list.invitesYou, { title })}
                meta={<MetaLine time={formatTime(displayStart(h))} place={h.place_name?.split(', ').pop() ?? strings.common.lille} />}
                footer={mine === 'invited' || mine === 'maybe' ? (
                  <ActionPair
                    compact
                    disabled={busy}
                    style={{ marginTop: 4 }}
                    secondary={{ label: strings.home.decline, onPress: () => respond.mutate({ id: h.id, status: 'declined' }) }}
                    primary={{ label: strings.home.accept, onPress: () => respond.mutate({ id: h.id, status: 'accepted' }) }}
                  />
                ) : (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2, minHeight: 24 }}>
                    <Tap onPress={open} accessibilityRole="link"><LinkText>{strings.list.details} ›</LinkText></Tap>
                    <StatusPill tone={mine === 'accepted' ? 'accepted' : 'declined'} label={mine === 'accepted' ? strings.status.accepted : strings.status.declined} />
                  </View>
                )}
              />
            )
          })}
        </View>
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
