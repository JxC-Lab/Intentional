import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useJoinEvent, useRespond } from '@/api/hooks'
import type { EventItem, Friend, Hangout } from '@/api/types'
import { PinIcon, UsersIcon } from '@/components/icons'
import { Photo } from '@/components/Photo'
import { ActionPair, Avatar, Card, DoneBar, Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { displayStart, myParticipation } from '@/features/hangouts/model'
import { formatSlot, strings, t } from '@/i18n'

function Cover({ onPress, label, children }: { onPress?: () => void; label: string; children: ReactNode }) {
  if (onPress) return <Tap onPress={onPress} hitSlop={0} accessibilityLabel={label} style={{ height: 150 }}>{children}</Tap>
  return <View style={{ height: 150 }} accessible accessibilityLabel={label}>{children}</View>
}

/** Image card of the home feed and Découvrir: cover, host, place, people, quote, then actions. */
export function CoverCard({ image, tag, title, when, host, place, people, quote, footer, onPress }: {
  image: string | null
  tag: string
  title: string
  when: string
  host: { avatar: string | null; name: string; sub?: string }
  place?: string | null
  people?: string
  quote?: string | null
  footer: ReactNode
  onPress?: () => void
}) {
  const { colors } = useTheme()
  const line = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const
  return (
    <Card padding={0}>
      <Cover onPress={onPress} label={`${title}, ${when}`}>
        <Photo uri={image} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']} locations={[0.4, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View style={{ position: 'absolute', left: 12, top: 12, backgroundColor: colors.cream, borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10 }}>
          <Txt size={11} weight="700" color="accent">{tag}</Txt>
        </View>
        <View style={{ position: 'absolute', left: 14, right: 14, bottom: 10 }}>
          <Txt size={17} weight="700" style={{ color: '#fff' }} numberOfLines={1}>{title}</Txt>
          <Txt size={11} style={{ color: 'rgba(255,255,255,0.92)', marginTop: 1 }}>{when}</Txt>
        </View>
      </Cover>
      <View style={{ paddingTop: 12, paddingHorizontal: 16, paddingBottom: 16, gap: 9 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar uri={host.avatar} name={host.name} size={34} />
          <View style={{ flexShrink: 1 }}>
            <Txt size={13} weight="700" numberOfLines={1}>{host.name}</Txt>
            {host.sub ? <Txt size={10} color="accent">{host.sub}</Txt> : null}
          </View>
        </View>
        {place ? <View style={line}><PinIcon size={13} color={colors.accent} /><Txt size={12} color="textMuted" style={{ flexShrink: 1 }}>{place}</Txt></View> : null}
        {people ? <View style={line}><UsersIcon size={13} color={colors.accent} /><Txt size={12} color="textMuted">{people}</Txt></View> : null}
        {quote ? (
          <View style={{ backgroundColor: colors.surfaceInset, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 14 }}>
            <Txt size={12} color="textSecondary">« {quote} »</Txt>
          </View>
        ) : null}
        <View style={{ marginTop: 3 }}>{footer}</View>
      </View>
    </Card>
  )
}

/** Received invitation: Décliner / Accepter, then a DoneBar (`POST /hangouts/{id}/respond`). */
export function InvitationCard({ h, meId, friends }: { h: Hangout; meId: string; friends: Friend[] }) {
  const respond = useRespond()
  const mine = myParticipation(h, meId)
  const circle = friends.find(f => f.id === h.creator.id)?.circle
  const busy = respond.isPending && respond.variables?.id === h.id
  const answer = (status: 'accepted' | 'declined' | 'maybe') => respond.mutate({ id: h.id, status })

  let footer: ReactNode
  if (mine === 'accepted') footer = <DoneBar label={strings.home.accepted} action={{ label: strings.home.seeDetail, onPress: () => router.push(`/hangout/${h.id}`) }} />
  // « Annuler » sends `maybe`, which the contract defines as withdrawing an answer (POST /hangouts/{id}/respond).
  else if (mine === 'declined') footer = <DoneBar label={strings.home.declined} action={{ label: strings.home.undo, onPress: () => answer('maybe') }} />
  else footer = (
    <ActionPair
      disabled={busy}
      secondary={{ label: strings.home.decline, onPress: () => answer('declined') }}
      primary={{ label: strings.home.accept, onPress: () => answer('accepted') }}
    />
  )

  return (
    <CoverCard
      image={h.image_url}
      tag={h.category ?? strings.home.hangouts}
      title={h.title}
      when={formatSlot(displayStart(h))}
      host={{ avatar: h.creator.avatar_url, name: h.creator.display_name, sub: circle ? t(strings.home.circle, { circle: strings.circles[circle].toLowerCase() }) : undefined }}
      place={h.place_name}
      people={t(strings.home.participants, { count: h.participants.length })}
      quote={h.description}
      footer={footer}
      onPress={() => router.push(mine === 'invited' ? `/invite/${h.id}` : `/hangout/${h.id}`)}
    />
  )
}

/** Public event: Détails / Rejoindre, then « Inscrit·e ✓ » (`POST /events/{id}/join`). */
export function EventCard({ e, onDetails }: { e: EventItem; onDetails?: () => void }) {
  const join = useJoinEvent()
  const busy = join.isPending && join.variables === e.id
  return (
    <CoverCard
      image={e.image_url}
      tag={e.is_public ? strings.discover.public : strings.discover.private}
      title={e.title}
      when={formatSlot(new Date(e.starts_at))}
      host={{ avatar: e.organizer.avatar_url, name: e.organizer.display_name, sub: e.is_paid ? strings.home.paid : strings.home.free }}
      place={e.place_name ?? e.city}
      people={e.capacity ? t(strings.home.seats, { count: e.capacity }) : undefined}
      quote={e.description}
      footer={e.joined
        ? <DoneBar label={strings.home.joined} action={{ label: strings.home.undo, onPress: () => join.mutate(e.id) }} />
        : <ActionPair disabled={busy} secondary={onDetails ? { label: strings.home.details, onPress: onDetails } : undefined} primary={{ label: strings.home.join, onPress: () => join.mutate(e.id) }} />}
    />
  )
}
