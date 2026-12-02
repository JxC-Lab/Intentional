import { fr } from './fr'

export const strings = fr
export const LOCALE = 'fr-FR'

/** Replaces `{key}` placeholders. Strings themselves are read from `strings` so keys stay type-checked. */
export function t(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m))
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, opts)
const dayMonth = fmt({ weekday: 'short', day: 'numeric', month: 'short' })
const time = fmt({ hour: '2-digit', minute: '2-digit' })
const longDay = fmt({ weekday: 'long', day: 'numeric', month: 'long' })
const dateShort = fmt({ day: 'numeric', month: 'short', year: 'numeric' })
const monthYear = fmt({ month: 'short', year: 'numeric' })
const dayMonthOnly = fmt({ day: 'numeric', month: 'short' })
const weekdayShort = fmt({ weekday: 'short' })

/** "Dim 6 juil." */
export const formatDay = (d: Date) => cap(dayMonth.format(d))
/** "18:00" */
export const formatTime = (d: Date) => time.format(d)
/** "dimanche 6 juillet" */
export const formatLongDay = (d: Date) => longDay.format(d)
/** "6 juil. 2026" */
export const formatDate = (d: Date) => dateShort.format(d)
/** "Juil. 2026" */
export const formatMonth = (d: Date) => cap(monthYear.format(d))
/** "6 juil." */
export const formatDayMonth = (d: Date) => dayMonthOnly.format(d)
/** "Lun" */
export const formatWeekday = (d: Date) => cap(weekdayShort.format(d).replace('.', ''))
/** "Dim 6 juil. · 18:00" */
export const formatSlot = (d: Date) => `${formatDay(d)} · ${formatTime(d)}`

/** "800 m" / "1,2 km" */
export function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters / 100) * 100} m`
  return `${(meters / 1000).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} km`
}

/** "15 min" / "1 h" / "1 h 30" */
export function formatDuration(min: number) {
  if (min < 60) return t(strings.time.minutes, { n: min })
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${String(m).padStart(2, '0')}` : t(strings.time.hours, { n: h })
}

/** "Chloé, Jaad et Théo" */
export function joinNames(names: string[]) {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`
}
