import { useEffect, useState } from 'react'
import { View } from 'react-native'
import * as Location from 'expo-location'
import { useEvents, useJoinEvent } from '@/api/hooks'
import { BellIcon } from '@/components/icons'
import { Body, ErrorState, FeedRow, LinkText, Loading, MetaLine, Screen, Tap, Title, TopBar } from '@/components/ui'
import { Photo } from '@/components/Photo'
import { Txt, useTheme } from '@/design-system'
import { PlusButton } from '@/features/nav/HomeHeader'
import { formatLongDay, formatTime, strings, t } from '@/i18n'
import { LILLE_GRAND_PLACE, type LatLng } from '@/lib/geo'

/** Uses the last known position if location was already granted; never prompts from this tab. */
function useNearby(): LatLng {
  const [pos, setPos] = useState(LILLE_GRAND_PLACE)
  useEffect(() => {
    void Location.getForegroundPermissionsAsync().then(async p => {
      if (!p.granted) return
      const last = await Location.getLastKnownPositionAsync()
      if (last) setPos({ lat: last.coords.latitude, lng: last.coords.longitude })
    }).catch(() => {})
  }, [])
  return pos
}

/** "Découvrir" — public events nearby (`GET /events`, lot L7). */
export default function Discover() {
  const { colors } = useTheme()
  const events = useEvents(useNearby())
  const join = useJoinEvent()
  const today = new Date()

  const body = () => {
    if (events.isError) return <ErrorState onRetry={() => void events.refetch()} />
    if (!events.data) return <Loading />
    const city = events.data[0]?.city ?? strings.common.lille
    return (
      <Body contentStyle={{ paddingTop: 30, paddingHorizontal: 24 }} refreshing={events.isRefetching} onRefresh={() => void events.refetch()}>
        <Txt size={17} weight="700">{strings.discover.heading}</Txt>
        <Txt size={17} weight="700" color="textMuted">{t(strings.discover.city, { city })}</Txt>
        <Txt size={10} weight="700" style={{ marginTop: 18, marginBottom: 20 }}>
          {strings.discover.today} / <Txt size={10} weight="600" color="textMuted">{formatLongDay(today)}</Txt>
        </Txt>
        {events.data.map(e => (
          <FeedRow
            key={e.id}
            image={e.image_url}
            avatar={<Photo uri={e.organizer.avatar_url} style={{ width: 20, height: 17, borderRadius: 3 }} />}
            who={e.organizer.display_name}
            text={e.description ?? e.title}
            meta={<MetaLine time={formatTime(new Date(e.starts_at))} place={e.city} />}
            footer={
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <Tap onPress={() => join.mutate(e.id)} disabled={join.isPending} accessibilityState={{ selected: e.joined }}>
                  <LinkText>{e.joined ? strings.discover.joined : strings.discover.join}</LinkText>
                </Tap>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {e.is_paid ? <><Txt size={10.5} color="warning">{strings.discover.paid}</Txt><Txt size={10.5} color="textMuted">|</Txt></> : null}
                  <Txt size={10.5} color="success">{e.is_public ? strings.discover.public : strings.discover.private}</Txt>
                </View>
              </View>
            }
          />
        ))}
      </Body>
    )
  }

  return (
    <Screen>
      <TopBar style={{ paddingLeft: 28, paddingRight: 24 }}>
        <Title flex>{strings.discover.title}</Title>
        <View style={{ marginRight: 22 }}><PlusButton /></View>
        <View accessible={false}><BellIcon color={colors.accent} /></View>
      </TopBar>
      {body()}
    </Screen>
  )
}
