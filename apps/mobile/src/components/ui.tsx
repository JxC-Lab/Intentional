import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View, type PressableProps, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { createStyles, layout, radius, segmentShadow, Txt, useTheme, type Palette, type TxtProps } from '@/design-system'
import { strings } from '@/i18n'
import { ChevronLeftIcon, ClockIcon, PinIcon } from './icons'
import { Photo } from './Photo'

/** Pressable with a pressed state, a11y role and a ≥44pt hit area. */
export function Tap({ style, children, accessibilityRole = 'button', hitSlop = 8, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Pressable {...rest} accessibilityRole={accessibilityRole} hitSlop={hitSlop} style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>
      {children}
    </Pressable>
  )
}

/** White header bar under the status bar, with the v2 hairline at the bottom. */
export function TopBar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets()
  const s = useBarStyles()
  return <View accessibilityRole="header" style={[s.bar, { paddingTop: insets.top, height: insets.top + layout.headerContent }, style]}>{children}</View>
}
const useBarStyles = createStyles(c => ({
  bar: { backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: c.cardBorder },
}))

/** Scrollable body with the app background and clearance for the floating tab bar. */
export function Body({ children, contentStyle, tabBar = true, refreshing, onRefresh, ...rest }: ScrollViewProps & { contentStyle?: StyleProp<ViewStyle>; tabBar?: boolean; refreshing?: boolean; onRefresh?: () => void }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      {...rest}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} /> : undefined}
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[{ paddingTop: 22, paddingHorizontal: layout.gutter, paddingBottom: (tabBar ? layout.tabBarClearance : 32) + insets.bottom }, contentStyle]}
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
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 }}>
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

/**
 * Main call to action. `block`: full width, label on the left and « › » on the right (v2 cards and
 * Agenda). Default: centred pill, kept for forms.
 */
export function PrimaryButton({ label, onPress, disabled, loading, block, size, style }: {
  label: string; onPress: () => void; disabled?: boolean; loading?: boolean; block?: boolean; size?: number; style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTheme()
  const textSize = size ?? (block ? 15 : 16)
  const shape: ViewStyle = block
    ? { alignSelf: 'stretch', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }
    : { alignSelf: 'center', borderRadius: 28, paddingVertical: textSize > 16 ? 15 : 13, paddingHorizontal: 44, justifyContent: 'center', alignItems: 'center' }
  return (
    <Tap
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      accessibilityLabel={label}
      style={[shape, { backgroundColor: colors.accent, minHeight: layout.minTouch, opacity: disabled ? 0.5 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={colors.onAccent} /> : (
        <>
          <Txt size={textSize} weight={block ? '600' : '500'} color="onAccent">{label}</Txt>
          {block ? <Txt size={textSize} weight="600" color="onAccent" accessible={false}>›</Txt> : null}
        </>
      )}
    </Tap>
  )
}

/** Selectable chip (categories, durations, filters, theme). */
export function Pill({ label, on, onPress, size = 13, small }: { label: string; on: boolean; onPress: () => void; size?: number; small?: boolean }) {
  const { colors } = useTheme()
  return (
    <Tap
      onPress={onPress}
      accessibilityState={{ selected: on }}
      style={{
        borderRadius: 12, paddingHorizontal: small ? 10 : 12, paddingVertical: small ? 4 : 6,
        backgroundColor: on ? colors.accent : colors.surface, borderWidth: small ? 0 : 1, borderColor: on ? colors.accent : colors.cardBorder,
      }}
    >
      <Txt size={small ? 11 : size} weight={small ? '700' : '600'} color={on ? 'onAccent' : 'textMuted'}>{label}</Txt>
    </Tap>
  )
}

/** Bare chevron in headers. `inverted` keeps the cream pill used on the orange #Ensemble screen. */
export const BackButton = ({ onPress, label, inverted }: { onPress: () => void; label?: string; inverted?: boolean }) => {
  const { colors } = useTheme()
  if (inverted) {
    return (
      <Tap onPress={onPress} accessibilityLabel={strings.common.back} style={{ backgroundColor: colors.cream, borderRadius: 16, paddingVertical: 4, paddingHorizontal: 12 }}>
        <Txt size={16} weight="700" color="accent">{label ?? '‹'}</Txt>
      </Tap>
    )
  }
  return (
    <Tap onPress={onPress} accessibilityLabel={strings.common.back} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32 }}>
      <ChevronLeftIcon color={colors.accent} />
      {label ? <Txt size={13} weight="700" color="accent">{label}</Txt> : null}
    </Tap>
  )
}

const initialsOf = (name: string) => name.split(/\s+/).map(w => w[0] ?? '').join('').slice(0, 2).toUpperCase()

/** Round photo. Without a photo, the person's initials on cream. `ring` draws the cream halo. */
export function Avatar({ uri, name, size = 34, ring, border, style }: { uri: string | null | undefined; name?: string; size?: number; ring?: number; border?: keyof Palette; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  const frame: ViewStyle = {
    width: size, height: size, borderRadius: size / 2, overflow: 'hidden', flexShrink: 0,
    ...(ring ? { borderWidth: ring, borderColor: colors.cream } : border ? { borderWidth: 2, borderColor: colors[border] } : null),
  }
  if (!uri && name) {
    return (
      <View style={[frame, { backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' }, style]} accessible={false}>
        <Txt size={Math.max(9, size * 0.34)} weight="700" color="accent" maxFontSizeMultiplier={1}>{initialsOf(name)}</Txt>
      </View>
    )
  }
  return (
    <View style={[frame, style]}>
      <Photo uri={uri ?? 'mock://jaad'} style={{ width: '100%', height: '100%' }} />
    </View>
  )
}

/** White card with the v2 hairline border. Pressable when `onPress` is given. */
export function Card({ children, padding = 12, onPress, style, accessibilityLabel }: {
  children: ReactNode; padding?: number | { v: number; h: number }; onPress?: () => void; style?: StyleProp<ViewStyle>; accessibilityLabel?: string
}) {
  const s = useCardStyles()
  const pad = typeof padding === 'number' ? { padding } : { paddingVertical: padding.v, paddingHorizontal: padding.h }
  if (onPress) return <Tap onPress={onPress} hitSlop={0} style={[s.card, pad, style]} accessibilityLabel={accessibilityLabel}>{children}</Tap>
  return <View style={[s.card, pad, style]}>{children}</View>
}
const useCardStyles = createStyles(c => ({
  card: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.cardBorder, borderRadius: radius.card, overflow: 'hidden' },
}))

/** Uppercase section title (« À VENIR · 4 ») with an optional « Voir tout › » action or custom right side. */
export function SectionLabel({ children, action, right, style }: { children: string; action?: { label: string; onPress: () => void }; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 2, gap: 8, minHeight: 20 }, style]}>
      <Txt size={12} weight="700" color="textMuted" style={{ letterSpacing: 0.72, flexShrink: 1 }} accessibilityRole="header">{children.toUpperCase()}</Txt>
      {action ? (
        <Tap onPress={action.onPress} accessibilityRole="link">
          <Txt size={12} weight="600" color="accent">{action.label} ›</Txt>
        </Tap>
      ) : right}
    </View>
  )
}

/** Centred cream segmented control (Hangout / Évènements, Reçus / Envoyés, Planifié / Improvisé…). */
export function CreamSegmented<T extends string>({ options, value, onChange, style, padH = 22 }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle>; padH?: number
}) {
  const { colors } = useTheme()
  return (
    <View accessibilityRole="tablist" style={[{ alignSelf: 'center', flexDirection: 'row', backgroundColor: colors.cream, borderRadius: 24, padding: 5, gap: 2 }, style]}>
      {options.map(o => {
        const on = o.value === value
        return (
          <Tap
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => !on && onChange(o.value)}
            hitSlop={4}
            style={[{ borderRadius: 20, paddingVertical: 9, paddingHorizontal: padH, backgroundColor: on ? colors.surface : 'transparent' }, on && segmentShadow]}
          >
            <Txt size={14} weight="700" color={on ? 'accent' : 'segInactive'} numberOfLines={1}>{o.label}</Txt>
          </Tap>
        )
      })}
    </View>
  )
}

export type PillTone = 'accepted' | 'pending' | 'declined'
const PILL_COLORS: Record<PillTone, [bg: keyof Palette, fg: keyof Palette]> = {
  accepted: ['accent', 'onAccent'],
  pending: ['cream', 'accent'],
  declined: ['subtle', 'textMuted'],
}

/** Status of a hangout or of a person (Accepté, En attente, Indisponible, Dispo, Occupé·e). */
export function StatusPill({ tone, label }: { tone: PillTone; label: string }) {
  const { colors } = useTheme()
  const [bg, fg] = PILL_COLORS[tone]
  return (
    <View style={{ backgroundColor: colors[bg], borderRadius: 10, paddingVertical: 3, paddingHorizontal: 10 }}>
      <Txt size={11} weight="700" color={fg} numberOfLines={1}>{label}</Txt>
    </View>
  )
}

/** Friend circle tag (Intime / Proche / Large). */
export function CircleTag({ label }: { label: string }) {
  const { colors } = useTheme()
  return (
    <View style={{ backgroundColor: colors.cream, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
      <Txt size={10} weight="700" color="accent" numberOfLines={1}>{label}</Txt>
    </View>
  )
}

/**
 * Secondary + primary answer buttons (« ✕ Décliner » / « ✓ Accepter »). `compact` is the smaller
 * variant used in notification rows. Without `secondary`, the primary button takes the whole width.
 */
export function ActionPair({ secondary, primary, disabled, compact, style }: {
  secondary?: { label: string; onPress: () => void }; primary: { label: string; onPress: () => void }; disabled?: boolean; compact?: boolean; style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTheme()
  const btn: ViewStyle = { flex: 1, borderRadius: compact ? 12 : 14, padding: compact ? 8 : 11, alignItems: 'center', justifyContent: 'center', minHeight: compact ? 36 : layout.minTouch }
  const size = compact ? 12 : 14
  return (
    <View style={[{ flexDirection: 'row', gap: 8 }, style]}>
      {secondary ? (
        <Tap disabled={disabled} onPress={secondary.onPress} hitSlop={0} style={[btn, { backgroundColor: colors.subtle }]}>
          <Txt size={size} weight="600" color="textMuted" numberOfLines={1}>{secondary.label}</Txt>
        </Tap>
      ) : null}
      <Tap disabled={disabled} onPress={primary.onPress} hitSlop={0} style={[btn, { backgroundColor: colors.accent }]}>
        <Txt size={size} weight="600" color="onAccent" numberOfLines={1}>{primary.label}</Txt>
      </Tap>
    </View>
  )
}

/** Replaces `ActionPair` once answered: « Accepté ✓ · Voir le détail › », « Indisponible · Annuler ». */
export function DoneBar({ label, action, style }: { label: string; action?: { label: string; onPress: () => void }; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.cream, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, minHeight: layout.minTouch }, style]}>
      <Txt size={13} weight="700" color="accent" accessibilityLiveRegion="polite">{label}</Txt>
      {action ? (
        <Tap onPress={action.onPress} accessibilityRole="link">
          <Txt size={12} weight="600" color="accent">{action.label}</Txt>
        </Tap>
      ) : null}
    </View>
  )
}

/** « 🕒 18:00   📍 Lille » under a feed row. */
export function MetaLine({ time, place = strings.common.lille }: { time: string; place?: string }) {
  const { colors } = useTheme()
  const item = { flexDirection: 'row', gap: 4, alignItems: 'center', flexShrink: 1 } as const
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={item}><ClockIcon size={12} color={colors.accent} /><Txt size={11} color="textMuted">{time}</Txt></View>
      <View style={item}><PinIcon size={12} color={colors.accent} /><Txt size={11} color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>{place}</Txt></View>
    </View>
  )
}

/** Thumbnail + content card shared by Mes hangouts and Notifications. */
export function FeedRow({ image, avatar, who, tag, text, meta, footer }: {
  image: string | null; avatar: ReactNode; who: string; tag?: string; text: string; meta: ReactNode; footer: ReactNode
}) {
  return (
    <Card padding={12} style={{ flexDirection: 'row', gap: 12 }}>
      <Photo uri={image} style={{ width: 72, height: 72, borderRadius: 12, flexShrink: 0 }} />
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {avatar}
          <Txt size={13} weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>{who}</Txt>
          {tag ? <CircleTag label={tag} /> : null}
        </View>
        <Txt size={12.5} color="textSecondary">{text}</Txt>
        {meta}
        {footer}
      </View>
    </Card>
  )
}

export const LinkText = ({ children, ...rest }: TxtProps) => <Txt size={12} weight="600" color="accent" {...rest}>{children}</Txt>
