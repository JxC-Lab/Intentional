import { useState } from 'react'
import { View } from 'react-native'
import { Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { formatDate, formatMonth, strings } from '@/i18n'

const WEEKDAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S']
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/** Month popover from the mockup (grey card, Sunday-first grid). Days before `min` are disabled. */
export function Calendar({ value, min, onPick }: { value: Date; min: Date; onPick: (d: Date) => void }) {
  const { colors } = useTheme()
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1))
  const offset = month.getDay()
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, i) => {
    const n = i - offset + 1
    return n >= 1 && n <= daysInMonth ? new Date(month.getFullYear(), month.getMonth(), n) : null
  })
  const minDay = new Date(min.getFullYear(), min.getMonth(), min.getDate())
  const shift = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))

  return (
    <View style={{ width: 252, backgroundColor: colors.popover, borderRadius: 6, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10, backgroundColor: 'rgba(255,255,255,.08)' }}>
        <Txt size={12} color="onPopover">{formatMonth(month)}</Txt>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Tap onPress={() => shift(-1)} accessibilityLabel={strings.create.prevMonth} style={{ paddingHorizontal: 10, paddingVertical: 2 }}><Txt size={14} color="onPopover">‹</Txt></Tap>
          <Tap onPress={() => shift(1)} accessibilityLabel={strings.create.nextMonth} style={{ paddingHorizontal: 10, paddingVertical: 2 }}><Txt size={14} color="onPopover">›</Txt></Tap>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 8 }}>
        {WEEKDAYS.map((w, i) => (
          <View key={`w${i}`} style={{ width: '14.28%', alignItems: 'center', paddingBottom: 4 }}><Txt size={10} weight="600" color="onPopover">{w}</Txt></View>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: '14.28%', height: 30 }} />
          const selected = sameDay(d, value)
          const disabled = d < minDay
          return (
            <Tap
              key={i}
              disabled={disabled}
              hitSlop={0}
              onPress={() => onPick(d)}
              accessibilityLabel={formatDate(d)}
              accessibilityState={{ selected, disabled }}
              style={{ width: '14.28%', height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 4, backgroundColor: selected ? colors.surface : 'transparent', opacity: disabled ? 0.4 : 1 }}
            >
              <Txt size={11} weight={selected ? '700' : '500'} color={selected ? 'text' : 'onPopover'}>{d.getDate()}</Txt>
            </Tap>
          )
        })}
      </View>
    </View>
  )
}
