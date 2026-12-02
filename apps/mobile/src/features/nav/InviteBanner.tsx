import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { formatDay, formatTime, strings, t } from '@/i18n'
import { displayStart } from '@/features/hangouts/model'
import { usePendingInvites } from './HomeHeader'

const SHOW_AFTER_MS = 1800
const HIDE_AFTER_MS = 7000

/**
 * In-app banner announcing the newest pending invitation (mockup "push" drop-down).
 * Real push notifications (FCM/APNs, lot L5) will carry the same content with Accept/Decline actions.
 */
export function InviteBanner() {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const invite = usePendingInvites()[0]
  const [shownFor, setShownFor] = useState<string | null>(null)
  const [visible, setVisible] = useState(false)
  const [y] = useState(() => new Animated.Value(-160))

  useEffect(() => {
    if (!invite || shownFor === invite.id) return
    const show = setTimeout(() => {
      setShownFor(invite.id)
      setVisible(true)
      Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 7 }).start()
    }, SHOW_AFTER_MS)
    return () => clearTimeout(show)
  }, [invite, shownFor, y])

  useEffect(() => {
    if (!visible) return
    const hide = setTimeout(() => setVisible(false), HIDE_AFTER_MS)
    return () => clearTimeout(hide)
  }, [visible])

  if (!visible || !invite) return null
  const when = displayStart(invite)
  return (
    <Animated.View style={{ position: 'absolute', top: insets.top + 3, left: 10, right: 10, zIndex: 35, transform: [{ translateY: y }] }}>
      <Tap
        accessibilityRole="alert"
        onPress={() => {
          setVisible(false)
          router.push(`/invite/${invite.id}`)
        }}
        style={{ backgroundColor: colors.surface, borderRadius: 22, padding: 12, paddingHorizontal: 14, flexDirection: 'row', gap: 10, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 10 }}
      >
        <Txt size={10} weight="700" color="onAccent" style={{ width: 36, height: 36, borderRadius: 9, overflow: 'hidden', backgroundColor: colors.accent, textAlign: 'center', lineHeight: 36 }} maxFontSizeMultiplier={1} accessible={false}>{strings.push.appIcon}</Txt>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={11} color="textMuted">{strings.push.app}</Txt>
            <Txt size={11} color="textMuted">{strings.push.now}</Txt>
          </View>
          <Txt size={13} weight="700">{t(strings.push.title, { name: invite.creator.display_name.split(' ')[0] ?? '' })}</Txt>
          <Txt size={12} color="textSecondary">{[invite.category, formatDay(when), formatTime(when), invite.place_name].filter(Boolean).join(' · ')}</Txt>
          <Txt size={11} color="textMuted" style={{ marginTop: 2 }}>{strings.push.cta}</Txt>
        </View>
      </Tap>
    </Animated.View>
  )
}
