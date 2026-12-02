import { useState } from 'react'
import { Alert, Linking, Platform, Share, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '@/api'
import { useFriends, useMe, useUpdateMe } from '@/api/hooks'
import type { Circle } from '@/api/types'
import { HourglassIcon } from '@/components/icons'
import { Body, FriendAvatar, Loading, Pill, Screen, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme, useThemeController, type ThemeName } from '@/design-system'
import { useSession } from '@/features/session/SessionProvider'
import { strings, t } from '@/i18n'

const CIRCLES: Circle[] = ['intime', 'proche', 'large']
/** react-native-web colours the "on" thumb separately (not in RN's types). */
const webSwitchProps = (color: string) => (Platform.OS === 'web' ? ({ activeThumbColor: color } as object) : {})
const THEMES: ThemeName[] = ['light', 'dim', 'dark']

/** Profile, friend circles and account settings (theme, privacy, RGPD rights — §10). */
export default function Profile() {
  const s = useStyles()
  const { colors } = useTheme()
  const { setThemeName } = useThemeController()
  const insets = useSafeAreaInsets()
  const me = useMe()
  const friends = useFriends()
  const updateMe = useUpdateMe()
  const { signOut, forget } = useSession()
  const [circle, setCircle] = useState<Circle>('intime')
  const [exportInfo, setExportInfo] = useState<string | null>(null)

  if (!me.data) return <Screen><Loading /></Screen>
  const inCircle = (friends.data ?? []).filter(f => f.circle === circle && f.status === 'accepted')

  const pickTheme = (theme: ThemeName) => {
    setThemeName(theme)
    updateMe.mutate({ theme })
  }
  const exportData = async () => {
    const json = JSON.stringify(await api.exportMe(), null, 2)
    setExportInfo(t(strings.profile.exported, { size: Math.ceil(json.length / 1024) }))
    await Share.share({ message: json, title: 'intentional-export.json' }).catch(() => {})
  }
  const deleteAccount = () =>
    Alert.alert(strings.profile.deleteAccount, strings.profile.deleteConfirm, [
      { text: strings.common.cancel, style: 'cancel' },
      { text: strings.profile.deleteAccount, style: 'destructive', onPress: () => void api.deleteMe().then(forget) },
    ])

  return (
    <Screen>
      <Body contentStyle={{ paddingTop: insets.top + 24, paddingHorizontal: 10, gap: 9 }}>
        <View style={[s.card, { paddingBottom: 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={s.miniCal} accessible={false}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <Txt key={i} size={4} color="accent" style={{ width: '14.28%', textAlign: 'center' }} maxFontSizeMultiplier={1}>{d}</Txt>)}
            </View>
            <View style={s.avatar} />
            <View style={{ flex: 1, marginLeft: 16, minWidth: 0 }}>
              <Txt size={14} color="accent" accessibilityRole="header">{me.data.display_name}</Txt>
              {me.data.city ? <Txt size={13} color="textMuted" style={{ marginTop: 8 }}>{me.data.city}</Txt> : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 22 }} accessibilityRole="tablist">
            {CIRCLES.map(k => {
              const on = circle === k
              return (
                <Tap key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setCircle(k)} style={{ alignItems: 'center', gap: 4 }}>
                  <View style={[s.circleIcon, { backgroundColor: on ? colors.accent : colors.inactive }]}><HourglassIcon color="#fff" /></View>
                  <Txt size={12} color={on ? 'accent' : 'textMuted'}>{strings.circles[k]}</Txt>
                </Tap>
              )
            })}
          </View>
        </View>

        <View style={s.card}>
          <Txt size={14} color="accent" style={{ marginBottom: 12 }}>{t(strings.profile.circle, { circle })}</Txt>
          {!friends.data ? <Loading /> : inCircle.map(f => (
            <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
              <FriendAvatar uri={f.avatar_url} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={16} weight="600">{f.display_name}</Txt>
                <Txt size={11} color="textMuted">{f.note ?? strings.profile.noHangout}</Txt>
              </View>
              <View style={s.tag}><Txt size={13} color="onAccent">{circle}</Txt></View>
            </View>
          ))}
        </View>

        <View style={[s.card, { gap: 14 }]}>
          <Txt size={14} color="accent" accessibilityRole="header">{strings.profile.settings}</Txt>
          <View style={s.settingRow}>
            <Txt size={14}>{strings.profile.theme}</Txt>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {THEMES.map(name => <Pill key={name} label={strings.profile.themes[name]} on={me.data.theme === name} onPress={() => pickTheme(name)} size={12} padH={8} offColor="accent" />)}
            </View>
          </View>
          <View style={s.settingRow}>
            <Txt size={14}>{strings.profile.private}</Txt>
            <Switch
              value={me.data.is_private}
              onValueChange={is_private => updateMe.mutate({ is_private })}
              trackColor={{ true: colors.accent, false: colors.inactive }}
              thumbColor={colors.surface}
              {...webSwitchProps(colors.surface)}
              accessibilityLabel={strings.profile.private}
            />
          </View>
          <Tap onPress={() => void Linking.openSettings()} accessibilityRole="link"><Txt size={14} color="accent">{strings.profile.permissions}</Txt></Tap>
          <Tap onPress={() => void exportData()}><Txt size={14} color="accent">{strings.profile.exportData}</Txt></Tap>
          {exportInfo ? <Txt size={11} color="textMuted" accessibilityLiveRegion="polite">{exportInfo}</Txt> : null}
          <Tap onPress={() => void signOut()}><Txt size={14} color="accent">{strings.profile.logout}</Txt></Tap>
          <Tap onPress={deleteAccount}><Txt size={14} weight="600" color="accent">{strings.profile.deleteAccount}</Txt></Tap>
        </View>
      </Body>
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  card: { backgroundColor: c.surface, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 20 },
  miniCal: { width: 62, height: 50, borderRadius: 4, backgroundColor: c.surfaceInset, flexDirection: 'row', flexWrap: 'wrap', paddingTop: 10, paddingHorizontal: 5, alignContent: 'flex-start' },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.brand, marginLeft: 28 },
  circleIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  tag: { backgroundColor: c.accent, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 36 },
}))
