import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View, type PressableProps, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { createStyles, layout, Txt, useTheme, type Palette, type TxtProps } from '@/design-system'
import { strings } from '@/i18n'
import { ClockIcon, PinIcon } from './icons'
import { Photo } from './Photo'

/** Pressable with a pressed state, a11y role and a ≥44pt hit area. */
export function Tap({ style, children, accessibilityRole = 'button', hitSlop = 8, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Pressable {...rest} accessibilityRole={accessibilityRole} hitSlop={hitSlop} style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>
      {children}
    </Pressable>
  )
}

/** White header bar under the status bar; content aligned to its bottom edge like the mockups. */
export function TopBar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets()
  const s = useBarStyles()
  return <View accessibilityRole="header" style={[s.bar, { paddingTop: insets.top, height: insets.top + layout.headerContent }, style]}>{children}</View>
}
const useBarStyles = createStyles(c => ({
  bar: { backgroundColor: c.surface, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 28, paddingBottom: 16 },
}))

export const Title = ({ children, flex }: { children: ReactNode; flex?: boolean }) => (
  <Txt size={19} color="accent" style={flex ? { flex: 1 } : undefined} accessibilityRole="header">{children}</Txt>
)

/** Scrollable body with the mockup's background and clearance for the floating tab bar. */
export function Body({ children, contentStyle, tabBar = true, refreshing, onRefresh, ...rest }: ScrollViewProps & { contentStyle?: StyleProp<ViewStyle>; tabBar?: boolean; refreshing?: boolean; onRefresh?: () => void }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      {...rest}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} /> : undefined}
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[{ paddingBottom: (tabBar ? layout.tabBarClearance : 32) + insets.bottom }, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  )
}

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  return <View style={[{ flex: 1, backgroundColor: colors.bg }, style]}>{children}</View>
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 60, paddingBottom: 80 }}>
      <Txt size={14} color="textMuted" align="center" lineHeight={19}>{children}</Txt>
    </View>
  )
}

export function Loading() {
  const { colors } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.accent} accessibilityLabel={strings.common.loading} />
    </View>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 40 }}>
      <Txt color="textSecondary" align="center">{strings.common.error}</Txt>
      <PrimaryButton label={strings.common.retry} onPress={onRetry} />
    </View>
  )
}

export function PrimaryButton({ label, onPress, disabled, loading, size = 16, style }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean; size?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  return (
    <Tap
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[{ alignSelf: 'center', backgroundColor: colors.accent, borderRadius: 28, paddingVertical: size > 16 ? 15 : 13, paddingHorizontal: 44, minHeight: layout.minTouch, justifyContent: 'center', opacity: disabled ? 0.5 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={colors.onAccent} /> : <Txt size={size} color="onAccent">{label}</Txt>}
    </Tap>
  )
}

/** Small rounded pill (chips, filters). */
export function Pill({ label, on, onPress, size = 15, offColor = 'textMuted', padH = 7 }: { label: string; on: boolean; onPress: () => void; size?: number; offColor?: keyof Palette; padH?: number }) {
  const { colors } = useTheme()
  return (
    <Tap onPress={onPress} accessibilityState={{ selected: on }} style={{ borderRadius: 10, paddingHorizontal: padH, paddingVertical: 1, backgroundColor: on ? colors.accent : colors.surface }}>
      <Txt size={size} color={on ? 'onAccent' : offColor}>{label}</Txt>
    </Tap>
  )
}

export const BackButton = ({ onPress, label = '‹', inverted }: { onPress: () => void; label?: string; inverted?: boolean }) => {
  const { colors } = useTheme()
  return (
    <Tap onPress={onPress} accessibilityLabel={strings.common.back} style={{ backgroundColor: inverted ? colors.cream : colors.accent, borderRadius: 16, paddingVertical: 4, paddingHorizontal: 12 }}>
      <Txt size={16} weight="700" color={inverted ? 'accent' : 'onAccent'}>{label}</Txt>
    </Tap>
  )
}

/** Small friend avatar with the orange status dot and circle caption (list rows). */
export function MiniAvatar({ uri, circle }: { uri: string | null; circle?: string }) {
  const { colors } = useTheme()
  return (
    <View style={{ width: 20, height: 18 }}>
      <Photo uri={uri ?? 'mock://jaad'} style={{ width: 20, height: 18, borderRadius: 3 }} />
      <View style={{ position: 'absolute', right: -5, bottom: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand }} />
      {circle ? <Txt size={5} weight="600" color="accent" style={{ position: 'absolute', left: 0, top: 17 }} maxFontSizeMultiplier={1}>{circle}</Txt> : null}
    </View>
  )
}

/** Friend avatar used in the invitee picker and profile circle list. */
export function FriendAvatar({ uri }: { uri: string | null }) {
  const { colors } = useTheme()
  return (
    <View style={{ width: 34, height: 30, flexShrink: 0 }}>
      <Photo uri={uri ?? 'mock://jaad'} style={{ width: 34, height: 30, borderRadius: 3 }} />
      <View style={{ position: 'absolute', right: -6, bottom: -6, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.brand }} />
    </View>
  )
}

export function MetaLine({ time, place = strings.common.lille }: { time: string; place?: string }) {
  const { colors } = useTheme()
  const item = { flexDirection: 'row', gap: 4, alignItems: 'center' } as const
  return (
    <View style={{ flexDirection: 'row', gap: 18, marginTop: 4 }}>
      <View style={item}><ClockIcon size={10} color={colors.textMuted} /><Txt size={10} weight="600" color="textMuted">{time}</Txt></View>
      <View style={item}><PinIcon size={10} color={colors.textMuted} /><Txt size={10} weight="600" color="textMuted">{place}</Txt></View>
    </View>
  )
}

/** Thumbnail + content row shared by hangout list, notifications and events. */
export function FeedRow({ image, avatar, who, text, meta, footer, onPress, accessibilityLabel }: {
  image: string | null; avatar: ReactNode; who: string; text: string; meta: ReactNode; footer: ReactNode; onPress?: () => void; accessibilityLabel?: string
}) {
  const s = useFeedStyles()
  const body = (
    <>
      <Photo uri={image} style={s.thumb} />
      <View style={s.content}>
        <View style={s.who}>{avatar}<Txt size={13} weight="600" color="textMuted">{who}</Txt></View>
        <Txt size={12.5} weight="600" style={{ marginTop: 8 }}>{text}</Txt>
        {meta}
        {footer}
      </View>
    </>
  )
  if (!onPress) return <View style={s.row}>{body}</View>
  return <Tap onPress={onPress} style={s.row} accessibilityLabel={accessibilityLabel}>{body}</Tap>
}
const useFeedStyles = createStyles(c => ({
  row: { flexDirection: 'row', gap: 18, marginBottom: 16 },
  thumb: { width: 72, height: 72, borderRadius: 10, flexShrink: 0 },
  content: { flex: 1, minWidth: 0, borderBottomWidth: 1, borderBottomColor: c.divider, paddingBottom: 14 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 6 },
}))

export const LinkText = ({ children, ...rest }: TxtProps) => <Txt size={10.5} color="accent" {...rest}>{children}</Txt>

/** Two-way segmented control (Planifié / Improvisé). */
export function Segmented<T extends string>({ options, value, onChange, style }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  return (
    <View accessibilityRole="tablist" style={[{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 18, padding: 3 }, style]}>
      {options.map(o => {
        const on = o.value === value
        return (
          <Tap key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => !on && onChange(o.value)} style={{ flex: 1, borderRadius: 15, backgroundColor: on ? colors.accent : 'transparent', paddingVertical: 7, alignItems: 'center' }}>
            <Txt size={12} weight="600" color={on ? 'onAccent' : 'accent'}>{o.label}</Txt>
          </Tap>
        )
      })}
    </View>
  )
}

export function Badge({ count }: { count: number }) {
  const { colors } = useTheme()
  return (
    <View style={{ position: 'absolute', top: -6, right: -6, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
      <Txt size={10} weight="700" color="accent" maxFontSizeMultiplier={1.2}>{count}</Txt>
    </View>
  )
}
