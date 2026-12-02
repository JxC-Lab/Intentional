/**
 * Intentional design tokens — Light / Dim / Dark.
 *
 * Values are extracted from the Claude Design / Figma mockups, then adjusted where the mockups
 * failed WCAG 2.1 AA (cahier des charges §4 and §11). Every `text*` token is checked against every
 * surface it is used on in `__tests__/theme.contrast.test.ts`.
 *
 * Mockup → token adjustments (light):
 *   - accent #E8421E → #CB3616: #E8421E is only 4.0:1 on white and 3.6:1 on #F4F4F4.
 *     #E8421E is kept as `brand` for non-text surfaces (intro, splash, decorative dots).
 *   - grey labels #B5B5B5 / #C8C8C8 / #8A8583 → #6B6B6B: the originals were 1.7–3.6:1.
 *   - inactive segment label #C9A99F → #8A6459 (`segInactive`): #C9A99F is 2.0:1 on cream, and the
 *     handoff's #8C6A60 is 4.38:1; #8A6459 keeps the pinkish-cream look at 4.7:1.
 */
export type ThemeName = 'light' | 'dim' | 'dark'

export interface Palette {
  /** Brand orange, decorative only (splash, intro, dots). Never behind small text. */
  brand: string
  /** Accent for text, icons and filled controls. AA with `onAccent` and on `bg`/`surface`/`cream`. */
  accent: string
  /** Text/icons placed on `accent` fills. */
  onAccent: string
  /** Secondary text on `accent` fills (the mockups' cream). */
  onAccentSoft: string
  /** Soft highlight surface (matching banners, pending badges). */
  cream: string
  /** App background behind cards. */
  bg: string
  /** Cards, headers, tab bar, inputs. */
  surface: string
  /** Inset fields inside a surface (date and time chips). */
  surfaceInset: string
  /** Primary text. */
  text: string
  /** Body copy with less emphasis. */
  textSecondary: string
  /** Labels, meta lines, placeholders. */
  textMuted: string
  /** Popovers (calendar, time, filters): background and text. */
  popover: string
  onPopover: string
  /** Received chat bubble and quoted messages. */
  bubble: string
  onBubble: string
  /** Hairlines between list rows (legacy orange rule, kept for the #Ensemble screens). */
  divider: string
  /** 1px border of cards and of the header's bottom edge. */
  cardBorder: string
  /** Secondary buttons ("✕ Décliner") and the declined / busy status pill. */
  subtle: string
  /** Label of an inactive option in the cream segmented control. */
  segInactive: string
  /** Unselected circle/level indicators (non-text). */
  inactive: string
  /** Access tags on events. */
  success: string
  warning: string
  /** Emphasis card (#Ensemble launcher). */
  inverse: string
  onInverse: string
  onInverseMuted: string
  /** Scrim behind the push banner and sheets. */
  shadow: string
  skeleton: string
}

const light: Palette = {
  brand: '#E8421E',
  accent: '#CB3616',
  onAccent: '#FFFFFF',
  onAccentSoft: '#FDF3DC',
  cream: '#FDF3DC',
  bg: '#F4F4F4',
  surface: '#FFFFFF',
  surfaceInset: '#F4F4F4',
  text: '#111111',
  textSecondary: '#3A3533',
  textMuted: '#6B6B6B',
  popover: '#5E5E5E',
  onPopover: '#FFFFFF',
  bubble: '#E7E6EB',
  onBubble: '#111111',
  divider: '#F0C9BE',
  cardBorder: '#EDEAE7',
  subtle: '#F1EFEC',
  segInactive: '#8A6459',
  inactive: '#BDBDBD',
  success: '#4E6B3A',
  warning: '#7F6500',
  inverse: '#111111',
  onInverse: '#FDF3DC',
  onInverseMuted: '#BDB6B2',
  shadow: '#3C1E14',
  skeleton: '#D6D6D6',
}

const dim: Palette = {
  brand: '#E8421E',
  accent: '#FF7A57',
  onAccent: '#1A1110',
  onAccentSoft: '#2A1712',
  cream: '#3A2A24',
  bg: '#242120',
  surface: '#2F2B2A',
  surfaceInset: '#3E3836',
  text: '#F2EEEC',
  textSecondary: '#D9D2CF',
  textMuted: '#ABA4A1',
  popover: '#4A4442',
  onPopover: '#F2EEEC',
  bubble: '#3E3836',
  onBubble: '#F2EEEC',
  divider: '#4A3A35',
  cardBorder: '#3A3433',
  subtle: '#3E3836',
  segInactive: '#C9A99F',
  inactive: '#6A6260',
  success: '#9BC27F',
  warning: '#E0C04A',
  inverse: '#F2EEEC',
  onInverse: '#1A1110',
  onInverseMuted: '#4A4442',
  shadow: '#000000',
  skeleton: '#4A4442',
}

const dark: Palette = {
  ...dim,
  bg: '#0E0D0D',
  surface: '#1B1918',
  surfaceInset: '#2A2726',
  cream: '#2E1F1A',
  text: '#F5F2F0',
  textSecondary: '#D9D2CF',
  textMuted: '#A39C99',
  popover: '#34302F',
  bubble: '#2A2726',
  divider: '#3A2E2A',
  cardBorder: '#2A2726',
  subtle: '#2A2726',
  segInactive: '#BFA39A',
  inactive: '#5A5351',
  skeleton: '#34302F',
}

export const palettes: Record<ThemeName, Palette> = { light, dim, dark }

/** Montserrat family per weight: Android needs one family per weight for custom fonts. */
export const fonts = {
  '400': 'Montserrat_400Regular',
  '500': 'Montserrat_500Medium',
  '600': 'Montserrat_600SemiBold',
  '700': 'Montserrat_700Bold',
} as const
export type FontWeight = keyof typeof fonts

export const radius = { xs: 3, cell: 8, sm: 10, md: 14, card: 18, lg: 22, xl: 26, pill: 999 } as const
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 28 } as const

/** Layout constants measured on the 393×852 mockup frame. */
export const layout = {
  headerContent: 61, // header height (108) minus iOS status bar (47)
  tabBarHeight: 52,
  tabBarBottom: 26,
  tabBarSide: 28,
  /** Bottom padding for scroll views so content clears the floating tab bar. */
  tabBarClearance: 110,
  /** Minimum touch target (WCAG 2.5.5 / platform guidelines). */
  minTouch: 44,
  /** Horizontal padding of screen bodies in the v2 design. */
  gutter: 18,
} as const

/** Shadow of the active option in `CreamSegmented` (iOS shadow* + Android elevation). */
export const segmentShadow = { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 } as const

export interface Theme {
  name: ThemeName
  colors: Palette
  dark: boolean
}

export const makeTheme = (name: ThemeName): Theme => ({ name, colors: palettes[name], dark: name !== 'light' })
