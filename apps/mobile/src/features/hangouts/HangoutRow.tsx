import { router } from 'expo-router'
import { View } from 'react-native'
import type { Friend, Hangout } from '@/api/types'
import { Avatar, FeedRow, LinkText, MetaLine, StatusPill, Tap } from '@/components/ui'
import { formatTime, joinNames, strings, t } from '@/i18n'
import { displayStart, isPendingInvite, isReceived, otherNames, rowStatus, statusPill } from './model'

/** Card of « Mes hangouts »: who, what, when, where, then « Plus de détails › » and the status pill. */
export function HangoutRow({ h, meId, friends }: { h: Hangout; meId: string; friends: Friend[] }) {
  const received = isReceived(h, meId)
  const other = received ? h.creator : h.participants.find(p => p.user?.id !== meId)?.user ?? null
  const circle = friends.find(f => f.id === other?.id)?.circle
  const who = received ? h.creator.display_name.split(' ')[0] ?? '' : otherNames(h, meId)[0] ?? ''
  const title = h.title.charAt(0).toLowerCase() + h.title.slice(1)
  const text = received ? t(strings.list.invitesYou, { title }) : t(strings.list.youInvited, { names: joinNames(otherNames(h, meId)), title })
  const open = () => router.push(isPendingInvite(h, meId) ? `/invite/${h.id}` : `/hangout/${h.id}`)
  const pill = statusPill(rowStatus(h, meId))

  return (
    <FeedRow
      image={h.image_url}
      avatar={<Avatar uri={other?.avatar_url} name={who} size={22} />}
      who={who}
      tag={circle ? strings.circles[circle] : undefined}
      text={text}
      meta={<MetaLine time={formatTime(displayStart(h))} place={h.place_name?.split(', ').pop() ?? strings.common.lille} />}
      footer={
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2, minHeight: 24 }}>
          <Tap onPress={open} accessibilityRole="link" accessibilityLabel={`${strings.list.details} — ${who} ${text}`}>
            <LinkText numberOfLines={1}>{strings.list.details} ›</LinkText>
          </Tap>
          <StatusPill tone={pill.tone} label={strings.status[pill.label]} />
        </View>
      }
    />
  )
}
