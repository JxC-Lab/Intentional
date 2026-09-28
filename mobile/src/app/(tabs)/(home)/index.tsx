import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useFriends, useHangouts, useMe } from '@/api/hooks'
import { SortIcon } from '@/components/icons'
import { Body, EmptyState, ErrorState, Loading, Screen, Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { HangoutRow } from '@/features/hangouts/HangoutRow'
import { isReceived, matchesFilter, rowStatus } from '@/features/hangouts/model'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { strings } from '@/i18n'

type Filter = 'all' | 'accepted' | 'declined'
const FILTER_LABEL: Record<Filter, string> = { all: strings.list.all, accepted: strings.list.acceptedFilter, declined: strings.list.declinedFilter }

/** "Mes hangouts" — Reçu/Envoyé toggle and Tous/Accepté/Refusé filter (`GET /hangouts`). */
export default function HangoutList() {
  const { colors } = useTheme()
  const me = useMe()
  const hangouts = useHangouts()
  const friends = useFriends()
  const params = useLocalSearchParams<{ dir?: 'sent' | 'received' }>()
  const [dir, setDir] = useState<'received' | 'sent'>(params.dir ?? 'received')
  // After creating a hangout the form navigates here with dir=sent: switch to "Envoyé" once.
  const [seenParam, setSeenParam] = useState(params.dir)
  if (params.dir !== seenParam) {
    setSeenParam(params.dir)
    if (params.dir) setDir(params.dir)
  }
  const [filter, setFilter] = useState<Filter>('all')
  const [filterOpen, setFilterOpen] = useState(false)

  const body = () => {
    if (hangouts.isError || me.isError) return <ErrorState onRetry={() => { void hangouts.refetch(); void me.refetch() }} />
    if (!hangouts.data || !me.data) return <Loading />
    const meId = me.data.id
    if (hangouts.data.length === 0) return <EmptyState>{strings.list.empty}</EmptyState>
    const items = hangouts.data.filter(h => isReceived(h, meId) === (dir === 'received') && matchesFilter(rowStatus(h, meId), filter))
    const toggle = { flexDirection: 'row', alignItems: 'center', gap: 6 } as const
    return (
      <Body contentStyle={{ paddingTop: 30, paddingHorizontal: 28 }} refreshing={hangouts.isRefetching} onRefresh={() => void hangouts.refetch()}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28, zIndex: 5 }}>
          <Tap onPress={() => setDir(dir === 'received' ? 'sent' : 'received')} style={toggle} accessibilityHint={dir === 'received' ? strings.list.sent : strings.list.received}>
            <Txt size={15} weight="600" color="textMuted">{dir === 'received' ? strings.list.received : strings.list.sent}</Txt>
            <SortIcon color={colors.textMuted} />
          </Tap>
          <Tap onPress={() => setFilterOpen(!filterOpen)} style={toggle} accessibilityState={{ expanded: filterOpen }}>
            <Txt size={15} weight="600" color="textMuted">{FILTER_LABEL[filter]}</Txt>
            <SortIcon color={colors.textMuted} />
          </Tap>
          {filterOpen && (
            <View accessibilityRole="menu" style={{ position: 'absolute', right: 14, top: -8, backgroundColor: colors.popover, borderRadius: 26, paddingVertical: 10, paddingHorizontal: 26, gap: 4 }}>
              {(Object.keys(FILTER_LABEL) as Filter[]).map(f => (
                <Tap key={f} accessibilityRole="menuitem" onPress={() => { setFilter(f); setFilterOpen(false) }}>
                  <Txt size={12} weight="600" color="onPopover">{FILTER_LABEL[f]}</Txt>
                </Tap>
              ))}
            </View>
          )}
        </View>
        {items.map(h => <HangoutRow key={h.id} h={h} meId={meId} friends={friends.data ?? []} />)}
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
