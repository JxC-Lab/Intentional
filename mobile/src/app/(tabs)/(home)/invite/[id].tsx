import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { useFriends, useHangout, useMe, useRespond } from '@/api/hooks'
import { ClockIcon, DocIcon, HourglassIcon, MapIcon, PersonIcon, PinIcon } from '@/components/icons'
import { Photo } from '@/components/Photo'
import { Body, ErrorState, Loading, Screen, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { displayStart, myParticipation } from '@/features/hangouts/model'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { formatDay, formatTime, strings, t } from '@/i18n'

/** "Chloé t'invite" — invitation card with Indisponible / Accepter. */
export default function Invite() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const s = useStyles()
  const { colors } = useTheme()
  const me = useMe()
  const hangout = useHangout(id)
  const friends = useFriends()
  const respond = useRespond()

  const body = () => {
    if (hangout.isError) return <ErrorState onRetry={() => void hangout.refetch()} />
    if (!hangout.data || !me.data) return <Loading />
    const h = hangout.data
    const first = h.creator.display_name.split(' ')[0] ?? ''
    const circle = friends.data?.find(f => f.id === h.creator.id)?.circle
    const mine = myParticipation(h, me.data.id)
    const when = displayStart(h)
    const onCard = { color: colors.onAccent }

    return (
      <Body contentStyle={{ paddingTop: 36, paddingHorizontal: 46 }}>
        <View style={s.titleRow}>
          <Txt size={22} color="accent" accessibilityRole="header">{t(strings.invite.title, { name: first })}</Txt>
          <View style={s.hourglass}><HourglassIcon size={10} color={colors.onAccent} strokeWidth={3} /></View>
        </View>
        <View style={s.card}>
          <View style={s.cover}>
            <Photo uri={h.image_url} style={StyleAbsolute} placeholderColor="#333" />
            <View style={[StyleAbsolute, { backgroundColor: 'rgba(0,0,0,.25)' }]} />
            <Txt size={22} weight="700" style={[onCard, { position: 'absolute', left: 24, top: 10, color: '#fff' }]}>{strings.invite.wanna}</Txt>
            <Txt size={17} style={{ position: 'absolute', left: 24, bottom: 12, color: '#fff' }}>{h.title}</Txt>
          </View>
          <View style={s.cardBody}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Photo uri={h.creator.avatar_url} style={{ width: 38, height: 38, borderRadius: 19 }} />
              <View>
                <Txt size={17} style={onCard}>{h.creator.display_name}</Txt>
                {circle ? <Txt size={10} style={onCard}>{t(strings.invite.circle, { circle: strings.circles[circle].toLowerCase() })}</Txt> : null}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <View style={{ flex: 1, gap: 9 }}>
                {h.place_name ? <View style={s.line}><PinIcon color={colors.onAccent} /><Txt size={12} style={onCard}>{h.place_name}</Txt></View> : null}
                <View style={s.line}>
                  <DocIcon color={colors.onAccent} /><Txt size={12} style={onCard}>{formatDay(when)}</Txt>
                  <ClockIcon color={colors.onAccent} /><Txt size={12} style={onCard}>{formatTime(when)}</Txt>
                </View>
                <View style={s.line}><PersonIcon color={colors.onAccent} /><Txt size={12} style={onCard}>{t(strings.invite.participants, { count: h.participants.length })}</Txt></View>
              </View>
              <Tap onPress={() => router.push(`/hangout/${h.id}`)} style={{ alignItems: 'center', gap: 4 }}>
                <MapIcon color={colors.onAccentSoft} fill={colors.accent} />
                <Txt size={9} weight="600" color="onAccentSoft">{strings.invite.map}</Txt>
              </Tap>
            </View>
            {h.description ? (
              <View style={s.bubble}><Txt size={11} color="onBubble">{h.description}</Txt></View>
            ) : null}
            {mine === 'invited' ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 22 }}>
                <Tap disabled={respond.isPending} onPress={() => respond.mutate({ id: h.id, status: 'declined' })} style={[s.answer, { backgroundColor: colors.onAccentSoft }]}>
                  <Txt size={18} color="accent">{strings.invite.decline}</Txt>
                </Tap>
                <Tap disabled={respond.isPending} onPress={() => respond.mutate({ id: h.id, status: 'accepted' })} style={[s.answer, { backgroundColor: colors.surface, paddingHorizontal: 16 }]}>
                  <Txt size={18} color="accent">{strings.invite.accept}</Txt>
                </Tap>
              </View>
            ) : (
              <View style={{ marginTop: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Txt size={14} weight="600" style={[onCard, { flexShrink: 1 }]} accessibilityLiveRegion="polite">
                  {mine === 'accepted' ? strings.invite.accepted : t(strings.invite.declined, { name: first })}
                </Txt>
                <Tap onPress={() => router.navigate('/')} style={{ backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14 }}>
                  <Txt size={12} weight="600" color="accent">{strings.invite.myHangouts}</Txt>
                </Tap>
              </View>
            )}
          </View>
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

const StyleAbsolute = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const

const useStyles = createStyles(c => ({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 24, marginBottom: 8 },
  hourglass: { width: 18, height: 18, borderRadius: 9, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: c.accent, borderRadius: 32, overflow: 'hidden', shadowColor: c.brand, shadowOpacity: 0.25, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  cover: { height: 158, borderRadius: 32, overflow: 'hidden' },
  cardBody: { paddingTop: 14, paddingHorizontal: 24, paddingBottom: 26 },
  line: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  bubble: { alignSelf: 'flex-start', marginTop: 16, backgroundColor: c.bubble, paddingVertical: 9, paddingHorizontal: 14, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomRightRadius: 16, borderBottomLeftRadius: 4 },
  answer: { borderRadius: 16, paddingVertical: 3, paddingHorizontal: 14, minHeight: 34, justifyContent: 'center' },
}))
