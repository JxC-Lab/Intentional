import { LinearGradient } from 'expo-linear-gradient'
import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { useCancelHangout, useConfirmHangout, useConversations, useHangout, useMatching, useMe } from '@/api/hooks'
import type { Hangout, MatchingResult } from '@/api/types'
import { Photo } from '@/components/Photo'
import { Body, Card, ErrorState, Loading, Screen, Tap } from '@/components/ui'
import { ChevronLeftIcon, ClockIcon, PinIcon, UsersIcon } from '@/components/icons'
import { createStyles, Txt, useTheme } from '@/design-system'
import { otherNames } from '@/features/hangouts/model'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { formatDay, formatLongDay, formatSlot, formatTime, joinNames, strings, t } from '@/i18n'

const dayKey = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const shortDay = (d: Date) => formatDay(d).replace(/ \S+$/, '') // "Dim 6"

/** Five-day strip around the best slot, highlighting days that have a proposal (mockup grid). */
function DayStrip({ slots }: { slots: MatchingResult['slots'] }) {
  const { colors } = useTheme()
  const first = slots[0]
  if (!first) return null
  const center = new Date(first.start)
  const withSlots = new Set(slots.map(s => dayKey(new Date(s.start))))
  const days = [-3, -2, -1, 0, 1].map(o => new Date(center.getFullYear(), center.getMonth(), center.getDate() + o))
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginTop: 10 }}>
      {days.map(d => {
        const on = withSlots.has(dayKey(d))
        return (
          <View key={d.getTime()} style={{ flex: 1, borderRadius: 8, paddingVertical: 6, alignItems: 'center', backgroundColor: on ? colors.accent : colors.surface, borderWidth: on ? 0 : 1, borderColor: colors.cardBorder }}>
            <Txt size={10} weight="600" color={on ? 'onAccent' : 'textMuted'} maxFontSizeMultiplier={1.3}>{shortDay(d)}</Txt>
          </View>
        )
      })}
    </View>
  )
}

function MatchingCard({ h, meId }: { h: Hangout; meId: string }) {
  const s = useStyles()
  const { colors } = useTheme()
  const matching = useMatching(h.id, h.status === 'pending')
  const confirm = useConfirmHangout(h.id)
  const isCreator = h.creator.id === meId

  if (h.status === 'confirmed' && h.confirmed_start) {
    const start = new Date(h.confirmed_start)
    return (
      <View style={s.matchCard}>
        <Txt size={13} weight="700" color="accent">{strings.detail.confirmedTitle}</Txt>
        <Txt size={12} color="textSecondary" style={{ marginTop: 3 }}>{formatSlot(start)}</Txt>
      </View>
    )
  }
  if (!matching.data) return <View style={s.matchCard}><Loading /></View>
  const { slots, complete, participant_ids } = matching.data
  const first = slots[0]
  return (
    <View style={s.matchCard}>
      <Txt size={13} weight="700" color="accent">{strings.detail.matchTitle}</Txt>
      <Txt size={12} color="textSecondary" style={{ marginTop: 3 }}>
        {!first ? strings.detail.matchEmpty
          : complete ? t(strings.detail.matchBody, { date: formatLongDay(new Date(first.start)), count: participant_ids.length === 2 ? strings.detail.two : participant_ids.length })
          : t(strings.detail.matchFallback, { count: participant_ids.length, total: h.participants.length })}
      </Txt>
      <DayStrip slots={slots} />
      {isCreator && slots.length ? (
        <View style={{ gap: 6, marginTop: 12 }}>
          {slots.map(slot => (
            <Tap key={slot.start} disabled={confirm.isPending} onPress={() => confirm.mutate(slot)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 }}>
              <Txt size={12}>{formatSlot(new Date(slot.start))} – {formatTime(new Date(slot.end))}</Txt>
              <Txt size={11} weight="600" color="accent">{strings.detail.confirm}</Txt>
            </Tap>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** Hangout detail with agenda matching (`GET /hangouts/{id}/matching`, §7). */
export default function HangoutDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const s = useStyles()
  const { colors } = useTheme()
  const me = useMe()
  const hangout = useHangout(id)
  const conversations = useConversations()
  const cancel = useCancelHangout(id)

  const body = () => {
    if (hangout.isError) return <ErrorState onRetry={() => void hangout.refetch()} />
    if (!hangout.data || !me.data) return <Loading />
    const h = hangout.data
    const meId = me.data.id
    const start = h.confirmed_start ? new Date(h.confirmed_start) : null
    const end = h.confirmed_end ? new Date(h.confirmed_end) : null
    const others = otherNames(h, meId)
    const contact = h.creator.id === meId ? others[0] : h.creator.display_name.split(' ')[0]
    const conversation = conversations.data?.find(c => c.title === contact)

    return (
      <Body contentStyle={{ paddingTop: 0, paddingHorizontal: 0 }}>
        <View style={{ height: 190 }}>
          <Photo uri={h.image_url} placeholderColor="#333" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']} locations={[0.35, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <Tap onPress={() => router.back()} accessibilityLabel={strings.common.back} style={s.back}><ChevronLeftIcon color={colors.accent} /></Tap>
          <Txt size={22} weight="700" style={{ position: 'absolute', left: 24, bottom: 14, color: '#fff', textShadowColor: 'rgba(0,0,0,.4)', textShadowRadius: 8 }} accessibilityRole="header">{h.title}</Txt>
        </View>
        <View style={{ paddingVertical: 18, paddingHorizontal: 18, gap: 12 }}>
          <Card padding={{ v: 14, h: 16 }} style={{ gap: 9 }}>
            {h.place_name ? <View style={s.infoRow}><PinIcon size={14} color={colors.accent} /><Txt size={13}>{h.place_name}</Txt></View> : null}
            {start ? <View style={s.infoRow}><ClockIcon size={14} color={colors.accent} /><Txt size={13}>{formatSlot(start)}{end ? ` – ${formatTime(end)}` : ''}</Txt></View> : null}
            <View style={s.infoRow}><UsersIcon size={14} color={colors.accent} /><Txt size={13} style={{ flex: 1 }}>{joinNames([...others, strings.common.you])}</Txt></View>
          </Card>
          {h.status !== 'cancelled' ? <MatchingCard h={h} meId={meId} /> : null}
          <Tap onPress={() => router.push(`/ensemble/${h.id}`)} style={[s.ensemble, { backgroundColor: colors.inverse }]}>
            <View>
              <Txt size={15} weight="700" style={{ color: colors.onInverse }}>{strings.detail.ensemble}</Txt>
              <Txt size={11} style={{ color: colors.onInverseMuted, marginTop: 2 }}>{strings.detail.ensembleSub}</Txt>
            </View>
            <Txt size={22} style={{ color: colors.brand }}>›</Txt>
          </Tap>
          {contact ? (
            <Card padding={{ v: 14, h: 16 }} onPress={() => router.push(conversation ? `/chat/${conversation.id}` : '/chat')}>
              <Txt size={14} weight="600" color="accent">{t(strings.detail.write, { name: contact })}</Txt>
            </Card>
          ) : null}
          {h.creator.id === meId && h.status !== 'cancelled' ? (
            <Tap onPress={() => cancel.mutate(undefined, { onSuccess: () => router.back() })} style={{ alignSelf: 'center', paddingVertical: 8 }}>
              <Txt size={12} weight="600" color="textMuted">{strings.detail.cancelHangout}</Txt>
            </Tap>
          ) : null}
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

const useStyles = createStyles(c => ({
  back: { position: 'absolute', left: 14, top: 12, width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  infoRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  matchCard: { backgroundColor: c.cream, borderWidth: 1.5, borderColor: c.accent, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 },
  ensemble: { borderRadius: 18, paddingVertical: 16, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
}))
