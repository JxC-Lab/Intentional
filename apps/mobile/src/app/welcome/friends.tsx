import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import Svg, { Path, Rect } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFriends, useRequestFriend } from '@/api/hooks'
import type { FriendshipStatus } from '@/api/types'
import { Avatar, Card, Loading, PrimaryButton, SectionLabel, Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { useDeviceContacts } from '@/features/contacts/useDeviceContacts'
import { Progress } from '@/features/onboarding/Progress'
import { shareInvite } from '@/features/onboarding/share'
import { useAuthStyles } from '@/features/session/authStyles'
import { strings, t } from '@/i18n'

const initials = (name: string) => name.split(/\s+/).map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase()

/** Outlined small button of the rows (« Ajouter », « Inviter »), filled once done. */
function RowButton({ label, done, onPress, accessibilityLabel }: { label: string; done: boolean; onPress: () => void; accessibilityLabel: string }) {
  const { colors } = useTheme()
  return (
    <Tap
      onPress={onPress}
      disabled={done}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: done }}
      style={{ borderWidth: 1.5, borderColor: colors.accent, backgroundColor: done ? colors.accent : colors.surface, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 }}
    >
      <Txt size={12} weight="600" color={done ? 'onAccent' : 'accent'}>{label}</Txt>
    </Tap>
  )
}

/**
 * First launch, step 2 of 2 (maquette « Retrouve tes ami·es »). After the person agrees, the address
 * book is hashed on the phone and matched (`POST /contacts/match`); people found get a friend request
 * (`POST /friends/requests`), the others an invitation link. Also opened from the home checklist
 * (`?from=home`), without the steps bar.
 */
export default function WelcomeFriends() {
  const s = useAuthStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { from } = useLocalSearchParams<{ from?: string }>()
  const fromHome = from === 'home'
  const [allowed, setAllowed] = useState(false)
  const contacts = useDeviceContacts(allowed)
  const friends = useFriends()
  const request = useRequestFriend()
  const [invited, setInvited] = useState<string[]>([])
  const [link, setLink] = useState<'idle' | 'shared' | 'copied'>('idle')

  const statusOf = (id: string): FriendshipStatus | null => friends.data?.find(f => f.id === id)?.status ?? null
  // The explicit group path: a bare « / » also names the signed-out intro, which is protected.
  const finish = () => (fromHome ? router.back() : router.replace('/(tabs)/(home)'))
  const share = async () => {
    const r = await shareInvite()
    if (r !== 'failed') setLink(r)
  }
  const linkLabel = link === 'copied' ? strings.welcome.linkCopied : link === 'shared' ? strings.welcome.linkShared : strings.welcome.shareLink

  const ask = () => (
    <>
      <Txt size={13} color="textMuted" lineHeight={18}>{strings.welcome.friendsHelp}</Txt>
      <View style={{ alignSelf: 'center', flexDirection: 'row', marginVertical: 18, paddingLeft: 16 }} accessible={false}>
        {['mock://chloe', 'mock://lilou', 'mock://dan'].map(uri => (
          <Avatar key={uri} uri={uri} size={72} style={{ marginLeft: -16, borderWidth: 4, borderColor: colors.bg }} />
        ))}
      </View>
      <Card padding={{ v: 14, h: 16 }} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Rect x={3} y={11} width={18} height={11} rx={2} />
          <Path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </Svg>
        <Txt size={12} color="textSecondary" lineHeight={17} style={{ flex: 1 }}>{strings.welcome.privacy}</Txt>
      </Card>
      <View style={s.spacer} />
      <PrimaryButton label={strings.welcome.allowContacts} onPress={() => setAllowed(true)} style={s.cta} />
      <Tap onPress={share} style={{ alignSelf: 'stretch', borderWidth: 1.5, borderColor: colors.accent, borderRadius: 26, paddingVertical: 12, alignItems: 'center' }}>
        <Txt size={14} weight="600" color="accent">{linkLabel}</Txt>
      </Tap>
      <Tap onPress={finish} style={{ alignSelf: 'center', padding: 6 }}>
        <Txt size={13} weight="600" color="textMuted">{fromHome ? strings.welcome.backHome : strings.welcome.later}</Txt>
      </Tap>
    </>
  )

  const list = () => {
    if (!contacts.data) return <View style={{ paddingVertical: 40 }}><Loading /></View>
    if (contacts.data.status === 'denied') {
      return (
        <>
          <Txt size={13} color="textMuted" lineHeight={18}>{strings.welcome.denied}</Txt>
          <View style={s.spacer} />
          <Tap onPress={share} style={{ alignSelf: 'stretch', borderWidth: 1.5, borderColor: colors.accent, borderRadius: 26, paddingVertical: 12, alignItems: 'center' }}>
            <Txt size={14} weight="600" color="accent">{linkLabel}</Txt>
          </Tap>
          <PrimaryButton label={fromHome ? strings.welcome.backHome : strings.welcome.continueWithout} onPress={finish} style={s.cta} />
        </>
      )
    }
    const { onApp, notOnApp } = contacts.data
    const toAdd = onApp.filter(u => !statusOf(u.id))
    const anyAdded = onApp.some(u => statusOf(u.id))
    const found = onApp.length === 0 ? strings.welcome.foundNone : onApp.length === 1 ? strings.welcome.foundOne : t(strings.welcome.found, { count: onApp.length })
    return (
      <>
        <Txt size={13} color="textMuted" lineHeight={18}>{found}</Txt>
        {onApp.length ? (
          <Card padding={{ v: 12, h: 16 }}>
            <SectionLabel
              style={{ marginBottom: 4 }}
              right={toAdd.length ? (
                <Tap onPress={() => toAdd.forEach(u => request.mutate(u.id))}><Txt size={12} weight="600" color="accent">{strings.welcome.addAll}</Txt></Tap>
              ) : undefined}
            >
              {t(strings.welcome.onApp, { count: onApp.length })}
            </SectionLabel>
            {onApp.map(u => {
              const st = statusOf(u.id)
              return (
                <View key={u.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                  <Avatar uri={u.avatar_url} name={u.display_name} size={40} />
                  <Txt size={15} weight="600" style={{ flex: 1 }} numberOfLines={1}>{u.display_name}</Txt>
                  <RowButton
                    label={st === 'accepted' ? strings.welcome.friend : st ? strings.welcome.requested : strings.welcome.add}
                    done={!!st}
                    onPress={() => request.mutate(u.id)}
                    accessibilityLabel={t(strings.welcome.addLabel, { name: u.display_name })}
                  />
                </View>
              )
            })}
          </Card>
        ) : null}
        <Card padding={{ v: 12, h: 16 }}>
          {notOnApp.length ? <SectionLabel style={{ marginBottom: 4 }}>{strings.welcome.notOnApp}</SectionLabel> : null}
          {notOnApp.map(c => {
            const done = invited.includes(c.phoneHash)
            return (
              <View key={c.phoneHash} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt size={13} weight="700" color="accent">{initials(c.name)}</Txt>
                </View>
                <Txt size={15} weight="600" style={{ flex: 1 }} numberOfLines={1}>{c.name}</Txt>
                <RowButton
                  label={done ? strings.welcome.invited : strings.welcome.invite}
                  done={done}
                  onPress={async () => {
                    if ((await shareInvite(c.name.split(' ')[0])) !== 'failed') setInvited([...invited, c.phoneHash])
                  }}
                  accessibilityLabel={t(strings.welcome.inviteLabel, { name: c.name })}
                />
              </View>
            )
          })}
          <Tap onPress={share} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, paddingBottom: 6, ...(notOnApp.length ? { borderTopWidth: 1, borderTopColor: colors.surfaceInset, marginTop: 4 } : null) }}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
              <Path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
            </Svg>
            <Txt size={13} weight="600" color="accent">{linkLabel}</Txt>
          </Tap>
        </Card>
        <View style={s.spacer} />
        <PrimaryButton
          label={fromHome ? strings.welcome.backHome : anyAdded ? strings.welcome.continue : strings.welcome.continueWithout}
          onPress={finish}
          style={s.cta}
        />
      </>
    )
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={[s.root, { flexGrow: 1, paddingTop: insets.top + 19, paddingBottom: insets.bottom + 24 }]}>
      {fromHome ? null : <Progress index={2} />}
      <Txt weight="700" style={[s.title, fromHome && { marginTop: 4 }]} accessibilityRole="header">{strings.welcome.friendsTitle}</Txt>
      {allowed ? list() : ask()}
    </ScrollView>
  )
}
