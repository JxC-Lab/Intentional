import { palettes, type Palette, type ThemeName } from '@/design-system/theme'

// WCAG 2.1 relative luminance / contrast ratio.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x! + 0.05) / (y! + 0.05)
}

type Pair = [fg: keyof Palette, bg: keyof Palette]
/** Every text/background pairing used in the app. */
const TEXT_PAIRS: Pair[] = [
  ['text', 'bg'], ['text', 'surface'], ['text', 'cream'], ['text', 'surfaceInset'],
  ['textSecondary', 'bg'], ['textSecondary', 'surface'], ['textSecondary', 'cream'],
  ['textMuted', 'bg'], ['textMuted', 'surface'],
  ['accent', 'bg'], ['accent', 'surface'], ['accent', 'cream'],
  ['onAccent', 'accent'], ['onAccentSoft', 'accent'],
  ['onPopover', 'popover'], ['onBubble', 'bubble'],
  ['onInverse', 'inverse'],
  ['success', 'surface'], ['success', 'bg'], ['warning', 'surface'], ['warning', 'bg'],
  // Design v2: cream segmented control, status pills, secondary buttons, quotes in cards.
  ['segInactive', 'cream'], ['textMuted', 'subtle'], ['textMuted', 'cream'],
  ['textSecondary', 'surfaceInset'], ['textMuted', 'surfaceInset'],
]
/** Non-text UI (icons, focus rings, controls) needs 3:1 (WCAG 1.4.11). */
const UI_PAIRS: Pair[] = [['accent', 'bubble'], ['textMuted', 'bubble'], ['brand', 'surface']]

describe.each(Object.keys(palettes) as ThemeName[])('%s theme', name => {
  const p = palettes[name]
  test.each(TEXT_PAIRS)('%s on %s ≥ 4.5:1', (fg, bg) => {
    expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5)
  })
  test.each(UI_PAIRS)('%s on %s ≥ 3:1', (fg, bg) => {
    expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(3)
  })
})
