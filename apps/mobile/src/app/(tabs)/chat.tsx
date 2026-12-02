import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useConversations } from '@/api/hooks'
import { Photo } from '@/components/Photo'
import { Body, ErrorState, Loading, Pill, Screen, Tap, Title, TopBar } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { formatTime, strings } from '@/i18n'

type Filter = 'all' | 'private' | 'groups'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: strings.chat.all },
  { value: 'private', label: strings.chat.private },
  { value: 'groups', label: strings.chat.groups },
]

const isYesterday = (d: Date) => {
  const y = new Date()
  y.setDate(y.getDate() - 1)
  return d.toDateString() === y.toDateString()
}

function EmptyChat() {
  const { colors } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, paddingBottom: 90, gap: 24 }}>
      <View style={{ width: 226, backgroundColor: colors.surface, borderRadius: 4, padding: 8, gap: 10, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 9, shadowOffset: { width: 0, height: 6 }, elevation: 3 }} accessible={false}>
        {['mock://lilou', 'mock://dan', 'mock://chloe'].map(a => (
          <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Photo uri={a} style={{ width: 56, height: 56, borderRadius: 28 }} />
            <View style={{ flex: 1, gap: 8 }}>
              <View style={{ width: '60%', height: 16, borderRadius: 6, backgroundColor: colors.skeleton }} />
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.skeleton }} />
            </View>
          </View>
        ))}
      </View>
      <View>
        <Txt size={15} weight="700" align="center">{strings.chat.emptyTitle}</Txt>
        <Txt size={14} align="center" lineHeight={18} style={{ marginTop: 10 }}>{strings.chat.emptyBody}</Txt>
      </View>
    </View>
  )
}

/** Conversations — mock-only until the chat API is specified (not in §6). */
export default function Chat() {
  const s = useStyles()
  const conversations = useConversations()
  const [filter, setFilter] = useState<Filter>('all')

  const body = () => {
    if (conversations.isError) return <ErrorState onRetry={() => void conversations.refetch()} />
    if (!conversations.data) return <Loading />
    if (conversations.data.length === 0) return <EmptyChat />
    const items = conversations.data.filter(c => filter === 'all' || (filter === 'groups') === c.is_group)
    return (
      <Body contentStyle={{ paddingTop: 24, paddingHorizontal: 22 }} refreshing={conversations.isRefetching} onRefresh={() => void conversations.refetch()}>
        <View style={{ flexDirection: 'row', gap: 14, marginBottom: 24 }}>
          {FILTERS.map(f => <Pill key={f.value} label={f.label} on={filter === f.value} onPress={() => setFilter(f.value)} size={16} offColor="accent" padH={8} />)}
        </View>
        {items.map(c => {
          const at = new Date(c.last_at)
          return (
            <Tap key={c.id} onPress={() => router.push(`/chat/${c.id}`)} style={s.row} accessibilityLabel={`${c.title}, ${c.last_message}`}>
              <Photo uri={c.image_url} style={{ width: 56, height: 56, borderRadius: 28 }} />
              <View style={s.content}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Txt size={16} weight="700" color="accent">{c.title}</Txt>
                  <Txt size={11} color="accent">{isYesterday(at) ? strings.chat.yesterday : formatTime(at)}</Txt>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 3 }}>
                  <Txt size={12.5} numberOfLines={2} style={{ flex: 1 }}>{c.last_message}</Txt>
                  {c.unread ? <View style={s.unread}><Txt size={10} weight="700" color="accent">{c.unread}</Txt></View> : null}
                </View>
              </View>
            </Tap>
          )
        })}
      </Body>
    )
  }

  return (
    <Screen>
      <TopBar><Title>{strings.chat.title}</Title></TopBar>
      {body()}
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  row: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  content: { flex: 1, minWidth: 0, borderBottomWidth: 1, borderBottomColor: c.divider, paddingTop: 4, paddingBottom: 16 },
  unread: { minWidth: 17, height: 17, borderRadius: 9, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
}))
