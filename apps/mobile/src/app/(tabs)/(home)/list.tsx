import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useFriends, useHangouts, useMe } from '@/api/hooks'
import { Body, CreamSegmented, EmptyState, ErrorState, Loading, Pill, Screen, SectionLabel } from '@/components/ui'
import { HangoutRow } from '@/features/hangouts/HangoutRow'
import { isReceived, matchesFilter, rowStatus } from '@/features/hangouts/model'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { strings, t } from '@/i18n'

type Dir = 'received' | 'sent'
type Filter = 'all' | 'accepted' | 'declined'
const FILTER_LABEL: Record<Filter, string> = { all: strings.list.all, accepted: strings.list.acceptedFilter, declined: strings.list.declinedFilter }

/** « Mes hangouts » — Reçus / Envoyés and Tous / Accepté / Refusé (`GET /hangouts`). */
export default function HangoutList() {
  const me = useMe()
  const hangouts = useHangouts()
  const friends = useFriends()
  const params = useLocalSearchParams<{ dir?: Dir }>()
  const [dir, setDir] = useState<Dir>(params.dir ?? 'received')
  // After creating a hangout the form navigates here with dir=sent: switch to « Envoyés » once.
  const [seenParam, setSeenParam] = useState(params.dir)
  if (params.dir !== seenParam) {
    setSeenParam(params.dir)
    if (params.dir) setDir(params.dir)
  }
  const [filter, setFilter] = useState<Filter>('all')

  const body = () => {
    if (hangouts.isError || me.isError) return <ErrorState onRetry={() => { void hangouts.refetch(); void me.refetch() }} />
    if (!hangouts.data || !me.data) return <Loading />
    const meId = me.data.id
    if (hangouts.data.length === 0) return <EmptyState>{strings.list.empty}</EmptyState>
    const items = hangouts.data.filter(h => isReceived(h, meId) === (dir === 'received') && matchesFilter(rowStatus(h, meId), filter))
    return (
      <Body refreshing={hangouts.isRefetching} onRefresh={() => void hangouts.refetch()}>
        <CreamSegmented
          style={{ marginBottom: 22 }}
          value={dir}
          onChange={setDir}
          options={[{ value: 'received', label: strings.list.received }, { value: 'sent', label: strings.list.sent }]}
        />
        <SectionLabel
          right={
            <View style={{ flexDirection: 'row', gap: 4 }} accessibilityRole="radiogroup">
              {(Object.keys(FILTER_LABEL) as Filter[]).map(f => <Pill key={f} small label={FILTER_LABEL[f]} on={filter === f} onPress={() => setFilter(f)} />)}
            </View>
          }
        >
          {t(dir === 'received' ? strings.list.sectionReceived : strings.list.sectionSent, { count: items.length })}
        </SectionLabel>
        <View style={{ gap: 10 }}>
          {items.map(h => <HangoutRow key={h.id} h={h} meId={meId} friends={friends.data ?? []} />)}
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
