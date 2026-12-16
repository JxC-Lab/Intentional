import { router } from 'expo-router'
import { View } from 'react-native'
import { useJoinEvent, useMyAvailability } from '@/api/hooks'
import type { EventItem, Friend, Hangout, Me } from '@/api/types'
import { Photo } from '@/components/Photo'
import { Avatar, Card, SectionLabel, StatusPill, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { InvitationCard } from '@/features/feed/CoverCard'
import { formatSlot, strings, t } from '@/i18n'
import { weekStart } from '@/lib/agenda'
import { myFriendships, needsProfile } from './model'

/** Compact event row of « Près de chez toi ». */
function EventRow({ e }: { e: EventItem }) {
  const s = useStyles()
  const join = useJoinEvent()
  return (
    <Card padding={12} style={s.row} onPress={() => router.navigate('/discover')} accessibilityLabel={`${e.title}, ${formatSlot(new Date(e.starts_at))}`}>
      <Photo uri={e.image_url} style={s.thumb} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Txt size={10} weight="700" color="accent">{(e.is_public ? strings.discover.public : strings.discover.private).toUpperCase()}</Txt>
        <Txt size={14} weight="700" numberOfLines={1}>{e.title}</Txt>
        <Txt size={11} color="textMuted" numberOfLines={1}>{`${formatSlot(new Date(e.starts_at))} · ${e.place_name ?? e.city}`}</Txt>
      </View>
      <Tap onPress={() => join.mutate(e.id)} disabled={join.isPending} accessibilityState={{ selected: e.joined }} style={[s.join, e.joined && s.joined]}>
        <Txt size={12} weight="600" color={e.joined ? 'onAccent' : 'accent'}>{e.joined ? strings.home.joined : strings.home.join}</Txt>
      </Tap>
    </Card>
  )
}

/**
 * Home of the first launch (maquette « Accueil · 1re fois »), until I take part in a first hangout:
 * a welcome, the « Pour bien démarrer » checklist (friends, slots, first hangout), the invitations
 * already received, my friends, and events nearby so the page is never empty.
 */
export function StartHome({ me, friends, hangouts, events }: { me: Me; friends: Friend[]; hangouts: Hangout[]; events: EventItem[] | undefined }) {
  const s = useStyles()
  const { colors } = useTheme()
  const mine = useMyAvailability(weekStart(new Date()))
  const people = myFriendships(friends)
  const accepted = people.filter(f => f.status === 'accepted')
  const slots = mine.data?.length ?? 0
  const pending = hangouts.filter(h => h.creator.id !== me.id && h.status !== 'cancelled' && h.participants.some(p => p.user?.id === me.id && (p.status === 'invited' || p.status === 'maybe')))
  const firstName = needsProfile(me) ? '' : me.display_name.split(' ')[0]!

  const steps = [
    {
      title: strings.welcome.stepFriends, done: people.length > 0,
      sub: people.length ? t(strings.welcome.stepFriendsDone, { count: people.length }) : strings.welcome.stepFriendsTodo,
      go: () => router.push({ pathname: '/welcome/friends', params: { from: 'home' } }),
    },
    {
      title: strings.welcome.stepSlots, done: slots > 0,
      sub: slots ? t(strings.welcome.stepSlotsDone, { count: slots }) : strings.welcome.stepSlotsTodo,
      go: () => router.navigate('/profile/agenda'),
    },
    {
      title: strings.welcome.stepHangout, done: false,
      sub: accepted.length ? strings.welcome.stepHangoutTodo : strings.welcome.stepHangoutNeedsFriend,
      go: () => (accepted.length ? router.push('/create') : router.push({ pathname: '/welcome/friends', params: { from: 'home' } })),
    },
  ]
  const done = steps.filter(x => x.done).length

  return (
    <>
      <Txt size={22} weight="700" style={{ letterSpacing: -0.4, marginHorizontal: 2, marginBottom: 4 }} accessibilityRole="header">
        {firstName ? t(strings.welcome.hello, { name: firstName }) : strings.welcome.helloAnonymous}
      </Txt>
      <Txt size={13} color="textMuted" lineHeight={18} style={{ marginHorizontal: 2, marginBottom: 18 }}>{strings.welcome.helloHelp}</Txt>

      <Card padding={{ v: 16, h: 16 }} style={{ marginBottom: 24, paddingBottom: 4 }}>
        <SectionLabel style={{ marginBottom: 10 }} right={<Txt size={12} weight="700" color="accent">{t(strings.welcome.startCount, { done })}</Txt>}>
          {strings.welcome.startTitle}
        </SectionLabel>
        <View style={s.track} accessible={false}><View style={[s.fill, { width: `${Math.round((done / 3) * 100)}%` }]} /></View>
        {steps.map((st, i) => (
          <Tap
            key={st.title}
            onPress={st.go}
            accessibilityLabel={st.done ? t(strings.welcome.stepDone, { title: st.title }) : `${st.title}. ${st.sub}`}
            style={[s.step, i > 0 && { borderTopWidth: 1, borderTopColor: colors.surfaceInset }]}
          >
            <View style={[s.mark, st.done ? { backgroundColor: colors.accent } : { borderWidth: 2, borderColor: colors.cream, backgroundColor: colors.surface }]}>
              <Txt size={13} weight="700" color={st.done ? 'onAccent' : 'accent'}>{st.done ? '✓' : String(i + 1)}</Txt>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt size={14} weight="700" color={st.done ? 'textMuted' : 'text'}>{st.title}</Txt>
              <Txt size={11.5} color="textMuted" lineHeight={16} style={{ marginTop: 2 }}>{st.sub}</Txt>
            </View>
            {st.done ? null : <Txt size={18} weight="600" color="accent" accessible={false}>›</Txt>}
          </Tap>
        ))}
      </Card>

      {pending.length ? (
        <>
          <SectionLabel action={{ label: strings.home.seeAll, onPress: () => router.push('/list') }}>{t(strings.home.invitations, { count: pending.length })}</SectionLabel>
          <View style={{ gap: 14, marginBottom: 24 }}>
            {pending.map(h => <InvitationCard key={h.id} h={h} meId={me.id} friends={friends} />)}
          </View>
        </>
      ) : null}

      {people.length ? (
        <>
          <SectionLabel action={{ label: strings.welcome.addFriends, onPress: () => router.push({ pathname: '/welcome/friends', params: { from: 'home' } }) }}>
            {t(strings.welcome.yourFriends, { count: people.length })}
          </SectionLabel>
          <Card padding={{ v: 4, h: 14 }} style={{ marginBottom: 24 }}>
            {people.map((f, i) => (
              <View key={f.id} style={[s.friend, i > 0 && { borderTopWidth: 1, borderTopColor: colors.surfaceInset }]}>
                <Avatar uri={f.avatar_url} name={f.display_name} size={34} />
                <Txt size={14} weight="600" style={{ flex: 1 }} numberOfLines={1}>{f.display_name}</Txt>
                <StatusPill tone={f.status === 'accepted' ? 'accepted' : 'pending'} label={f.status === 'accepted' ? strings.welcome.friend : strings.welcome.pending} />
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {events?.length ? (
        <>
          <SectionLabel action={{ label: strings.home.seeAll, onPress: () => router.navigate('/discover') }}>
            {t(strings.welcome.nearby, { city: me.city ?? events[0]!.city })}
          </SectionLabel>
          <View style={{ gap: 10 }}>
            {events.slice(0, 2).map(e => <EventRow key={e.id} e={e} />)}
          </View>
        </>
      ) : null}
    </>
  )
}

const useStyles = createStyles(c => ({
  track: { height: 6, borderRadius: 3, backgroundColor: c.surfaceInset, overflow: 'hidden', marginBottom: 4 },
  fill: { height: '100%', borderRadius: 3, backgroundColor: c.accent },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  mark: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 64, height: 64, borderRadius: 12 },
  join: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: c.cream },
  joined: { backgroundColor: c.accent },
}))
