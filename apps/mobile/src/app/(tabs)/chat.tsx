import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useConversations } from '@/api/hooks'
import { Avatar, Body, Card, CreamSegmented, ErrorState, Loading, Screen, SectionLabel } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { HomeHeader } from '@/features/nav/HomeHeader'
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
      <Card padding={12} style={{ width: 226, gap: 10 }}>
        {['mock://lilou', 'mock://dan', 'mock://chloe'].map(a => (
          <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessible={false}>
            <Avatar uri={a} size={44} />
            <View style={{ flex: 1, gap: 7 }}>
              <View style={{ width: '60%', height: 12, borderRadius: 6, backgroundColor: colors.cardBorder }} />
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceInset }} />
            </View>
          </View>
        ))}
      </Card>
      <View>
        <Txt size={15} weight="700" align="center">{strings.chat.emptyTitle}</Txt>
        <Txt size={14} color="textMuted" align="center" lineHeight={19} style={{ marginTop: 8 }}>{strings.chat.emptyBody}</Txt>
      </View>
    </View>
  )
}

/** Conversations — mock-only until the chat API is specified (not in §6). */
export default function Chat() {
  const { colors } = useTheme()
  const conversations = useConversations()
  const [filter, setFilter] = useState<Filter>('all')

  const body = () => {
    if (conversations.isError) return <ErrorState onRetry={() => void conversations.refetch()} />
    if (!conversations.data) return <Loading />
    if (conversations.data.length === 0) return <EmptyChat />
    const items = conversations.data.filter(c => filter === 'all' || (filter === 'groups') === c.is_group)
    return (
      <Body refreshing={conversations.isRefetching} onRefresh={() => void conversations.refetch()}>
        <CreamSegmented style={{ marginBottom: 22 }} padH={20} value={filter} onChange={setFilter} options={FILTERS} />
        <SectionLabel>{strings.chat.section}</SectionLabel>
        <View style={{ gap: 10 }}>
          {items.map(c => {
            const at = new Date(c.last_at)
            return (
              <Card key={c.id} padding={12} onPress={() => router.push(`/chat/${c.id}`)} accessibilityLabel={`${c.title}, ${c.last_message}`} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Avatar uri={c.image_url} name={c.title} size={48} />
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Txt size={14} weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>{c.title}</Txt>
                    <Txt size={11} color="textMuted">{isYesterday(at) ? strings.chat.yesterday : formatTime(at)}</Txt>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <Txt size={12.5} color="textSecondary" numberOfLines={1} style={{ flex: 1 }}>{c.last_message}</Txt>
                    {c.unread ? (
                      <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                        <Txt size={10} weight="700" color="onAccent">{c.unread}</Txt>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Card>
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
