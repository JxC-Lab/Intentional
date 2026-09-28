import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, ScrollView, View } from 'react-native'
import { useFriends, useMe } from '@/api/hooks'
import { PinFilledIcon, SendIcon } from '@/components/icons'
import { Photo } from '@/components/Photo'
import { Body, Loading, Pill, Screen, Segmented, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { MiniMap } from '@/features/improv/MiniMap'
import { useCurrentPlace, useLocationShare } from '@/features/improv/useLocationShare'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { formatDistance, formatDuration, formatTime, joinNames, strings, t } from '@/i18n'

const DURATIONS = [15, 60, 120, 240] // §8.1: 15 min to 4 h

/** "Improvisé" — share my position with chosen friends for a limited time (lot L4). */
export default function Improv() {
  const s = useStyles()
  const { colors } = useTheme()
  const me = useMe()
  const friends = useFriends()
  const here = useCurrentPlace()
  const { share, update, busy, start, stop } = useLocationShare()
  const [to, setTo] = useState<string[]>([])
  const [duration, setDuration] = useState(60)
  const [error, setError] = useState<string | null>(null)

  const people = (friends.data ?? []).filter(f => f.status === 'accepted')
  const toNames = people.filter(f => to.includes(f.id)).map(f => f.display_name)
  const placeName = here.place?.name ?? strings.improv.myPosition

  const onShare = async () => {
    setError(null)
    if (!here.place) return
    if (to.length === 0) return setError(strings.improv.pickFriend)
    await start(to, duration, here.place.position).catch(() => setError(strings.common.error))
  }

  return (
    <Screen>
      <HomeHeader />
      <Body contentStyle={{ paddingTop: 16, paddingHorizontal: 26, gap: 14 }}>
        <Segmented
          value="improv"
          onChange={() => router.replace('/create')}
          options={[{ value: 'planned', label: strings.create.planned }, { value: 'improv', label: strings.create.improvised }]}
        />
        <Txt size={20} color="accent" accessibilityRole="header">{strings.improv.title}</Txt>

        <View style={s.placeCard}>
          <PinFilledIcon color={colors.onAccentSoft} fill={colors.accent} />
          <View style={{ flex: 1 }}>
            {here.status === 'loading' ? <Txt size={16} weight="600" color="onAccent">{strings.improv.locating}</Txt> : null}
            {here.status === 'denied' ? (
              <Tap onPress={() => void Linking.openSettings()} accessibilityRole="link">
                <Txt size={13} weight="600" color="onAccent">{strings.improv.locationDenied}</Txt>
              </Tap>
            ) : null}
            {here.place ? (
              <>
                <Txt size={16} weight="600" color="onAccent">{placeName}</Txt>
                {here.place.area ? <Txt size={12} color="onAccentSoft">{here.place.area}</Txt> : null}
              </>
            ) : null}
          </View>
        </View>
        {here.place ? <MiniMap position={here.place.position} label={placeName} /> : null}

        <Txt size={14} weight="600">{strings.improv.to}</Txt>
        {!friends.data ? <Loading /> : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>
            {people.map(f => {
              const on = to.includes(f.id)
              return (
                <Tap key={f.id} disabled={!!share} onPress={() => setTo(on ? to.filter(x => x !== f.id) : [...to, f.id])} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ alignItems: 'center', gap: 6 }}>
                  <View style={{ borderWidth: 3, borderColor: on ? colors.accent : 'transparent', borderRadius: 31 }}>
                    <Photo uri={f.avatar_url} style={{ width: 56, height: 56, borderRadius: 28 }} />
                  </View>
                  <Txt size={12} weight="600">{f.display_name}</Txt>
                </Tap>
              )
            })}
          </ScrollView>
        )}

        <Txt size={12} weight="600" color="textMuted">{strings.improv.duration}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {DURATIONS.map(d => <Pill key={d} label={formatDuration(d)} on={duration === d} onPress={() => !share && setDuration(d)} size={13} padH={10} offColor="accent" />)}
        </View>

        {share ? (
          <Tap onPress={() => void stop()} style={[s.shareBtn, { backgroundColor: colors.inverse }]}>
            <Txt size={15} weight="600" style={{ color: colors.onInverse }}>{strings.improv.stop}</Txt>
            <Txt size={11} style={{ color: colors.onInverseMuted }}>{t(strings.improv.active, { time: formatTime(new Date(share.expires_at)) })}</Txt>
          </Tap>
        ) : (
          <Tap onPress={() => void onShare()} disabled={busy || !here.place} accessibilityState={{ disabled: busy || !here.place, busy }} style={[s.shareBtn, { opacity: here.place ? 1 : 0.5 }]}>
            <Txt size={15} weight="600" color="onAccent">{strings.improv.share}</Txt>
            <SendIcon color={colors.onAccent} />
          </Tap>
        )}
        {error ? <Txt size={12} color="accent" accessibilityLiveRegion="assertive">{error}</Txt> : null}

        {share && update ? (
          <View style={s.preview} accessibilityLiveRegion="polite">
            <Txt size={11} weight="600" color="textMuted" style={{ marginBottom: 8 }}>{t(strings.improv.preview, { names: joinNames(toNames) })}</Txt>
            <Txt size={15} weight="700" color="accent">{t(strings.improv.near, { name: me.data?.display_name ?? '' })}</Txt>
            <Txt size={12} color="textSecondary" style={{ marginTop: 2 }}>{t(strings.improv.distance, { place: update.place_name ?? placeName, distance: formatDistance(update.distance_m) })}</Txt>
            <View style={s.distanceRow}>
              <Txt size={11} weight="600">{me.data?.display_name}</Txt>
              <View style={s.dash}><Txt size={10} color="accent" style={s.dashLabel}>{formatDistance(update.distance_m)}</Txt></View>
              <Txt size={11} weight="600">{strings.common.you.charAt(0).toUpperCase() + strings.common.you.slice(1)}</Txt>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={[s.fakeBtn, { backgroundColor: colors.accent }]}><Txt size={12} weight="600" color="onAccent">{strings.improv.join}</Txt></View>
              <View style={[s.fakeBtn, { backgroundColor: colors.cream }]}><Txt size={12} weight="600" color="accent">{strings.improv.later}</Txt></View>
            </View>
          </View>
        ) : null}

        <Txt size={11} color="textMuted">{t(strings.improv.privacy, { duration: formatDuration(duration) })}</Txt>
      </Body>
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  placeCard: { backgroundColor: c.accent, borderRadius: 28, paddingVertical: 18, paddingHorizontal: 20, flexDirection: 'row', gap: 14, alignItems: 'center' },
  shareBtn: { backgroundColor: c.accent, borderRadius: 26, paddingVertical: 14, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
  preview: { backgroundColor: c.surface, borderRadius: 22, padding: 16 },
  distanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 14 },
  dash: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: c.accent },
  dashLabel: { position: 'absolute', alignSelf: 'center', top: -18 },
  fakeBtn: { flex: 1, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12 },
}))
