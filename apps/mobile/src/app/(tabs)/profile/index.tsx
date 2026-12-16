import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, Share, Switch, View } from 'react-native'
import { api, isMockApi } from '@/api'
import type { MockApi } from '@/api/mock/MockApi'
import { useFriends, useMe, useUpdateMe } from '@/api/hooks'
import type { Circle } from '@/api/types'
import { PinIcon } from '@/components/icons'
import { Avatar, Body, Card, CircleTag, CreamSegmented, Loading, Pill, Screen, SectionLabel, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme, useThemeController, type ThemeName } from '@/design-system'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { useSession } from '@/features/session/SessionProvider'
import { strings, t } from '@/i18n'
import { confirmAction } from '@/lib/confirm'

const CIRCLES: Circle[] = ['intime', 'proche', 'large']
/** react-native-web colours the "on" thumb separately (not in RN's types). */
const webSwitchProps = (color: string) => (Platform.OS === 'web' ? ({ activeThumbColor: color } as object) : {})
const THEMES: ThemeName[] = ['light', 'dim', 'dark']

/** Profile, friend circles, « Mon agenda » and account settings (theme, privacy, RGPD rights — §10). */
export default function Profile() {
  const s = useStyles()
  const { colors } = useTheme()
  const { setThemeName } = useThemeController()
  const me = useMe()
  const friends = useFriends()
  const updateMe = useUpdateMe()
  const { signOut, forget } = useSession()
  const [circle, setCircle] = useState<Circle>('intime')
  const [exportInfo, setExportInfo] = useState<string | null>(null)

  if (!me.data) return <Screen><HomeHeader /><Loading /></Screen>
  const accepted = (friends.data ?? []).filter(f => f.status === 'accepted')
  const inCircle = accepted.filter(f => f.circle === circle)

  const pickTheme = (theme: ThemeName) => {
    setThemeName(theme)
    updateMe.mutate({ theme })
  }
  const exportData = async () => {
    const json = JSON.stringify(await api.exportMe(), null, 2)
    setExportInfo(t(strings.profile.exported, { size: Math.ceil(json.length / 1024) }))
    await Share.share({ message: json, title: 'intentional-export.json' }).catch(() => {})
  }
  const deleteAccount = async () => {
    if (await confirmAction(strings.profile.deleteAccount, strings.profile.deleteConfirm, strings.profile.deleteAccount, strings.common.cancel)) {
      await api.deleteMe()
      await forget()
    }
  }
  /** Demo only: every account and answer is erased, and the app starts again at the intro. */
  const resetDemo = async () => {
    if (await confirmAction(strings.profile.resetDemo, strings.profile.resetDemoConfirm, strings.profile.resetDemoAction, strings.common.cancel)) {
      ;(api as MockApi).resetDemo()
      await forget()
    }
  }

  return (
    <Screen>
      <HomeHeader />
      <Body>
        <Card padding={16} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22 }}>
          <Avatar uri={me.data.avatar_url} name={me.data.display_name} size={64} ring={3} />
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Txt size={18} weight="700" numberOfLines={1} accessibilityRole="header">{me.data.display_name}</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <PinIcon size={12} color={colors.accent} />
              <Txt size={12} color="textMuted">{t(strings.profile.summary, { city: me.data.city ?? strings.common.lille, count: accepted.length })}</Txt>
            </View>
          </View>
          <Tap onPress={() => router.push('/profile/agenda')} style={s.outline}>
            <Txt size={11} weight="700" color="accent">{strings.profile.myAgenda}</Txt>
          </Tap>
        </Card>

        <CreamSegmented
          style={{ marginBottom: 22 }}
          value={circle}
          onChange={setCircle}
          options={CIRCLES.map(k => ({ value: k, label: strings.circles[k] }))}
        />
        <SectionLabel>{t(strings.profile.circle, { circle: strings.circles[circle].toLowerCase(), count: inCircle.length })}</SectionLabel>
        <Card padding={{ v: 4, h: 14 }} style={{ marginBottom: 22 }}>
          {!friends.data ? <Loading /> : inCircle.map((f, i) => (
            <View key={f.id} style={[s.friendRow, i < inCircle.length - 1 && s.separator]}>
              <Avatar uri={f.avatar_url} name={f.display_name} size={38} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={14} weight="700" numberOfLines={1}>{f.display_name}</Txt>
                <Txt size={11} color="textMuted" numberOfLines={1}>{f.note ?? strings.profile.noHangout}</Txt>
              </View>
              <CircleTag label={strings.circles[f.circle]} />
            </View>
          ))}
        </Card>

        <SectionLabel>{strings.profile.settings}</SectionLabel>
        <Card padding={16} style={{ gap: 14 }}>
          <View style={s.settingRow}>
            <Txt size={14}>{strings.profile.theme}</Txt>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {THEMES.map(name => <Pill key={name} small label={strings.profile.themes[name]} on={me.data.theme === name} onPress={() => pickTheme(name)} />)}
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
          <Tap onPress={() => void deleteAccount()}><Txt size={14} weight="600" color="accent">{strings.profile.deleteAccount}</Txt></Tap>
        </Card>

        {isMockApi ? (
          <>
            <SectionLabel style={{ marginTop: 22 }}>{strings.profile.demo}</SectionLabel>
            <Card padding={16} style={{ gap: 12 }}>
              <Txt size={12} color="textMuted" lineHeight={17}>{strings.profile.resetDemoHelp}</Txt>
              <Tap onPress={() => void resetDemo()} style={s.outline}><Txt size={13} weight="600" color="accent">{strings.profile.resetDemo}</Txt></Tap>
            </Card>
          </>
        ) : null}
      </Body>
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  outline: { borderWidth: 1.5, borderColor: c.accent, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10, alignSelf: 'center' },
  friendRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  separator: { borderBottomWidth: 1, borderBottomColor: c.surfaceInset },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 36 },
}))
