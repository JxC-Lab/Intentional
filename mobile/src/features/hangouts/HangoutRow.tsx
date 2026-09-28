import { router } from 'expo-router'
import { View } from 'react-native'
import type { Friend, Hangout } from '@/api/types'
import { FeedRow, LinkText, MetaLine, MiniAvatar, Tap } from '@/components/ui'
import { formatTime, joinNames, strings, t } from '@/i18n'
import { displayStart, isPendingInvite, isReceived, otherNames, rowStatus } from './model'
import { StatusMark } from './StatusMark'

export function HangoutRow({ h, meId, friends }: { h: Hangout; meId: string; friends: Friend[] }) {
  const received = isReceived(h, meId)
  const other = received ? h.creator : h.participants.find(p => p.user?.id !== meId)?.user ?? null
  const circle = friends.find(f => f.id === other?.id)?.circle
  const who = received ? h.creator.display_name.split(' ')[0] ?? '' : otherNames(h, meId)[0] ?? ''
  const title = h.title.charAt(0).toLowerCase() + h.title.slice(1)
  const text = received ? t(strings.list.invitesYou, { title }) : t(strings.list.youInvited, { names: joinNames(otherNames(h, meId)), title })
  const open = () => router.push(isPendingInvite(h, meId) ? `/invite/${h.id}` : `/hangout/${h.id}`)

  return (
    <FeedRow
      image={h.image_url}
      avatar={<MiniAvatar uri={other?.avatar_url ?? null} circle={circle ? strings.circles[circle] : undefined} />}
      who={who}
      text={text}
      meta={<MetaLine time={formatTime(displayStart(h))} place={h.place_name?.split(', ').pop() ?? strings.common.lille} />}
      footer={
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, minHeight: 22 }}>
          <Tap onPress={open} accessibilityRole="link" accessibilityLabel={`${strings.list.details} — ${who} ${text}`}>
            <LinkText numberOfLines={1}>{strings.list.details}</LinkText>
          </Tap>
          <StatusMark status={rowStatus(h, meId)} />
        </View>
      }
    />
  )
}
