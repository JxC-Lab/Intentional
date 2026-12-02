import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, useColorScheme } from 'react-native'
import { makeTheme, type Theme, type ThemeName } from './theme'

interface ThemeCtx {
  theme: Theme
  /** Explicit choice from the profile; `null` follows the OS until the user picks one. */
  setThemeName: (name: ThemeName | null) => void
}

const Ctx = createContext<ThemeCtx | null>(null)

export function ThemeProvider({ children, initial = null }: { children: ReactNode; initial?: ThemeName | null }) {
  const system = useColorScheme()
  const [chosen, setThemeName] = useState<ThemeName | null>(initial)
  const name: ThemeName = chosen ?? (system === 'dark' ? 'dark' : 'light')
  const value = useMemo(() => ({ theme: makeTheme(name), setThemeName }), [name])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useThemeController() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>')
  return ctx
}

export const useTheme = () => useThemeController().theme

/**
 * Theme-aware StyleSheet factory, memoised per theme.
 *
 *   const useStyles = createStyles(c => ({ card: { backgroundColor: c.surface } }))
 *   const s = useStyles()
 */
export function createStyles<T extends StyleSheet.NamedStyles<T>>(factory: (c: Theme['colors'], theme: Theme) => T) {
  const cache = new Map<string, T>()
  return function useStyles(): T {
    const theme = useTheme()
    let styles = cache.get(theme.name)
    if (!styles) {
      styles = StyleSheet.create(factory(theme.colors, theme))
      cache.set(theme.name, styles)
    }
    return styles
  }
}
