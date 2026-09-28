import { router } from 'expo-router'
import { Linking, View } from 'react-native'
import { useFriends } from '@/api/hooks'
import { Body, FriendAvatar, Loading, PrimaryButton, Screen, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { useDeviceContacts } from '@/features/contacts/useDeviceContacts'
import { useDraft } from '@/features/create/DraftProvider'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { strings } from '@/i18n'

const initials = (name: string) => name.split(/\s+/).map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase()

/** "Mon invité·e": friends (`GET /friends`) + address-book contacts not on the app yet. */
export default function Picker() {
  const s = useStyles()
  const { colors } = useTheme()
  const { draft, update } = useDraft()
  const friends = useFriends()
  const contacts = useDeviceContacts()

  const toggleFriend = (id: string) =>
    update({ inviteeIds: draft.inviteeIds.includes(id) ? draft.inviteeIds.filter(x => x !== id) : [...draft.inviteeIds, id] })
  const toggleExternal = ({ name, phoneHash }: { name: string; phoneHash: string }) =>
    update({ externals: draft.externals.some(e => e.phoneHash === phoneHash) ? draft.externals.filter(e => e.phoneHash !== phoneHash) : [...draft.externals, { name, phoneHash }] })

  return (
    <Screen>
      <HomeHeader />
      <Body contentStyle={{ paddingTop: 22, paddingHorizontal: 16 }}>
        <View style={s.card}>
          <Txt size={17} color="accent" style={{ marginBottom: 14 }} accessibilityRole="header">{strings.picker.title}</Txt>
          {!friends.data ? <Loading /> : friends.data.filter(f => f.status === 'accepted').map(f => {
            const on = draft.inviteeIds.includes(f.id)
            return (
              <Tap key={f.id} onPress={() => toggleFriend(f.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${f.display_name}, ${strings.circles[f.circle]}`} style={s.row}>
                <FriendAvatar uri={f.avatar_url} />
                <View style={{ flex: 1 }}>
                  <Txt size={16} weight="600">{f.display_name}</Txt>
                  <Txt size={11} color="textMuted">{f.note ?? strings.picker.available}</Txt>
                </View>
                <View style={s.circleTag}><Txt size={11} color="onAccent">{strings.circles[f.circle]}</Txt></View>
                <View style={[s.check, { backgroundColor: on ? colors.accent : colors.surface }]} />
              </Tap>
            )
          })}

          <Txt size={12} weight="600" color="textMuted" style={{ marginTop: 16, marginBottom: 6 }}>{strings.picker.fromContacts}</Txt>
          {contacts.data?.status === 'denied' ? (
            <View style={{ gap: 8, paddingVertical: 8 }}>
              <Txt size={12} color="textSecondary">{strings.picker.contactsDenied}</Txt>
              <Tap onPress={() => void Linking.openSettings()} accessibilityRole="link"><Txt size={12} weight="600" color="accent">{strings.picker.openSettings}</Txt></Tap>
            </View>
          ) : contacts.data?.status === 'ready' ? (
            contacts.data.notOnApp.map(c => {
              const on = draft.externals.some(e => e.phoneHash === c.phoneHash)
              return (
                <View key={c.phoneHash} style={s.row}>
                  <View style={s.initials}><Txt size={12} weight="700" color="accent">{initials(c.name)}</Txt></View>
                  <View style={{ flex: 1 }}>
                    <Txt size={15} weight="600">{c.name}</Txt>
                    <Txt size={11} color="textMuted">{strings.picker.notOnApp}</Txt>
                  </View>
                  <Tap onPress={() => toggleExternal(c)} accessibilityState={{ selected: on }} style={[s.smsBtn, on && { backgroundColor: colors.accent }]}>
                    <Txt size={11} weight="600" color={on ? 'onAccent' : 'accent'}>{on ? strings.picker.invited : strings.picker.inviteSms}</Txt>
                  </Tap>
                </View>
              )
            })
          ) : <Loading />}
          <Txt size={10} color="textMuted" style={{ marginTop: 8 }}>{strings.picker.privacy}</Txt>
        </View>
        <PrimaryButton label={strings.common.validate} onPress={() => router.back()} style={{ marginTop: 18 }} />
      </Body>
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  card: { backgroundColor: c.surface, borderRadius: 18, paddingVertical: 18, paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 48 },
  circleTag: { backgroundColor: c.accent, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.accent },
  initials: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.cream, alignItems: 'center', justifyContent: 'center' },
  smsBtn: { borderWidth: 1.5, borderColor: c.accent, backgroundColor: c.surface, borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10 },
}))
