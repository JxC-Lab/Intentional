import { View } from 'react-native'
import { useEvents } from '@/api/hooks'
import { Body, ErrorState, Loading, Screen, SectionLabel } from '@/components/ui'
import { Txt } from '@/design-system'
import { EventCard } from '@/features/feed/CoverCard'
import { useNearby } from '@/features/feed/useNearby'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { strings, t } from '@/i18n'

/** « Découvrir » — public events nearby (`GET /events`, lot L7). */
export default function Discover() {
  const events = useEvents(useNearby())

  const body = () => {
    if (events.isError) return <ErrorState onRetry={() => void events.refetch()} />
    if (!events.data) return <Loading />
    const city = events.data[0]?.city ?? strings.common.lille
    return (
      <Body refreshing={events.isRefetching} onRefresh={() => void events.refetch()}>
        <Txt size={22} weight="700" style={{ letterSpacing: -0.44, marginHorizontal: 2, marginBottom: 2 }} accessibilityRole="header">{strings.discover.heading}</Txt>
        <Txt size={14} color="textMuted" style={{ marginHorizontal: 2, marginBottom: 20 }}>{t(strings.discover.city, { city })}</Txt>
        <SectionLabel>{t(strings.discover.section, { count: events.data.length })}</SectionLabel>
        <View style={{ gap: 14 }}>
          {events.data.map(e => <EventCard key={e.id} e={e} />)}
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
