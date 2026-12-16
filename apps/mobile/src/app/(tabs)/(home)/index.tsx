import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useEvents, useFriends, useHangouts, useMe } from '@/api/hooks'
import type { Hangout } from '@/api/types'
import { ClockIcon } from '@/components/icons'
import { Photo } from '@/components/Photo'
import { Avatar, Body, Card, CreamSegmented, ErrorState, Loading, Screen, SectionLabel } from '@/components/ui'
import { layout, Txt, useTheme } from '@/design-system'
import { EventCard, InvitationCard } from '@/features/feed/CoverCard'
import { useNearby } from '@/features/feed/useNearby'
import { displayStart, isReceived, myParticipation, upcoming } from '@/features/hangouts/model'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { isFirstRun } from '@/features/onboarding/model'
import { StartHome } from '@/features/onboarding/StartHome'
import { formatSlot, strings, t } from '@/i18n'

type Tab = 'hangouts' | 'events'

/** Card of the « À venir » carousel (fixed width, snaps by 300). */
function UpcomingCard({ h, meId }: { h: Hangout; meId: string }) {
  const { colors } = useTheme()
  const others = h.participants.filter(p => p.user && p.user.id !== meId).map(p => p.user!)
  const who = isReceived(h, meId)
    ? h.creator.display_name
    : others.length === 1 ? strings.home.meAndOne : t(strings.home.meAndMany, { count: others.length })
  const when = formatSlot(displayStart(h))
  return (
    <Card padding={12} onPress={() => router.push(`/hangout/${h.id}`)} accessibilityLabel={`${h.title}, ${who}, ${when}`} style={{ width: 290, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <Photo uri={h.image_url} style={{ width: 60, height: 60, borderRadius: 12 }} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Txt size={14} weight="700" numberOfLines={1}>{h.title}</Txt>
        <Txt size={11} color="textMuted" numberOfLines={1}>{who}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <ClockIcon size={12} color={colors.accent} />
          <Txt size={11} weight="600" color="accent" numberOfLines={1} style={{ flexShrink: 1 }}>{when}</Txt>
        </View>
      </View>
      <View style={{ flexDirection: 'row', paddingLeft: 8 }} accessible={false}>
        {others.slice(0, 3).map(u => <Avatar key={u.id} uri={u.avatar_url} name={u.display_name} size={26} border="surface" style={{ marginLeft: -8 }} />)}
      </View>
    </Card>
  )
}

/**
 * Accueil (v2): Hangout / Évènements, « À venir » carousel, then invitations or nearby events.
 * Until I take part in a first hangout, the Hangout tab is the first-launch home (`StartHome`).
 */
export default function Home() {
  const me = useMe()
  const hangouts = useHangouts()
  const friends = useFriends()
  const events = useEvents(useNearby())
  const [tab, setTab] = useState<Tab>('hangouts')
  // Invitations answered since this screen was mounted stay visible, with their DoneBar.
  const [openedAt] = useState(() => Date.now())

  const body = () => {
    if (hangouts.isError || me.isError) return <ErrorState onRetry={() => { void hangouts.refetch(); void me.refetch() }} />
    if (!hangouts.data || !me.data) return <Loading />
    const meId = me.data.id
    const firstRun = isFirstRun(hangouts.data, meId)

    const next = upcoming(hangouts.data, meId)
    const received = hangouts.data.filter(h => isReceived(h, meId) && h.status !== 'cancelled')
    const pending = received.filter(h => ['invited', 'maybe'].includes(myParticipation(h, meId) ?? ''))
    const answeredHere = (h: Hangout) => {
      const p = h.participants.find(x => x.user?.id === meId)
      return !!p?.responded_at && new Date(p.responded_at).getTime() >= openedAt
    }
    const invitations = received.filter(h => pending.includes(h) || answeredHere(h))
    const city = events.data?.[0]?.city ?? strings.common.lille

    return (
      <Body refreshing={hangouts.isRefetching} onRefresh={() => { void hangouts.refetch(); void events.refetch() }}>
        <CreamSegmented
          style={{ marginBottom: 22 }}
          padH={26}
          value={tab}
          onChange={setTab}
          options={[{ value: 'hangouts', label: strings.home.hangouts }, { value: 'events', label: strings.home.events }]}
        />

        {tab === 'hangouts' && firstRun ? (
          <StartHome me={me.data} friends={friends.data ?? []} hangouts={hangouts.data} events={events.data} />
        ) : tab === 'hangouts' ? (
          <>
            {next.length ? (
              <>
                <SectionLabel action={{ label: strings.home.seeAll, onPress: () => router.push('/list') }}>{t(strings.home.upcoming, { count: next.length })}</SectionLabel>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={300}
                  decelerationRate="fast"
                  style={{ marginHorizontal: -layout.gutter, marginBottom: 24, flexGrow: 0 }}
                  contentContainerStyle={{ paddingHorizontal: layout.gutter, gap: 10 }}
                >
                  {next.map(h => <UpcomingCard key={h.id} h={h} meId={meId} />)}
                </ScrollView>
              </>
            ) : null}
            <SectionLabel action={{ label: strings.home.seeAll, onPress: () => router.push('/list') }}>{t(strings.home.invitations, { count: pending.length })}</SectionLabel>
            {invitations.length === 0 ? (
              <Card padding={16}><Txt size={13} color="textMuted">{strings.home.noInvites}</Txt></Card>
            ) : (
              <View style={{ gap: 14 }}>
                {invitations.map(h => <InvitationCard key={h.id} h={h} meId={meId} friends={friends.data ?? []} />)}
              </View>
            )}
          </>
        ) : !events.data ? <Loading /> : (
          <>
            <SectionLabel action={{ label: strings.home.seeAll, onPress: () => router.navigate('/discover') }}>{t(strings.home.eventsIn, { city, count: events.data.length })}</SectionLabel>
            <View style={{ gap: 14 }}>
              {events.data.map(e => <EventCard key={e.id} e={e} onDetails={() => router.navigate('/discover')} />)}
            </View>
          </>
        )}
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
