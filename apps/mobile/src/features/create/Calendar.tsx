import { useState } from 'react'
import { View } from 'react-native'
import { Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { formatDate, formatMonth, strings } from '@/i18n'

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/** Month grid shown in the date sheet (Monday first, like the Agenda). Days before `min` are disabled. */
export function Calendar({ value, min, onPick }: { value: Date; min: Date; onPick: (d: Date) => void }) {
  const { colors } = useTheme()
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1))
  const offset = (month.getDay() + 6) % 7
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, i) => {
    const n = i - offset + 1
    return n >= 1 && n <= daysInMonth ? new Date(month.getFullYear(), month.getMonth(), n) : null
  })
  const minDay = new Date(min.getFullYear(), min.getMonth(), min.getDate())
  const shift = (delta: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))

  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <Txt size={14} weight="700">{formatMonth(month)}</Txt>
        <View style={{ flexDirection: 'row' }}>
          <Tap onPress={() => shift(-1)} accessibilityLabel={strings.create.prevMonth} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Txt size={18} weight="700" color="accent">‹</Txt></Tap>
          <Tap onPress={() => shift(1)} accessibilityLabel={strings.create.nextMonth} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Txt size={18} weight="700" color="accent">›</Txt></Tap>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {WEEKDAYS.map((w, i) => (
          <View key={`w${i}`} style={{ width: '14.28%', alignItems: 'center', paddingBottom: 6 }}><Txt size={11} weight="600" color="textMuted">{w}</Txt></View>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: '14.28%', height: 40 }} />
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
              style={{ width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: selected ? colors.accent : 'transparent', opacity: disabled ? 0.35 : 1 }}
            >
              <Txt size={13} weight={selected ? '700' : '500'} color={selected ? 'onAccent' : 'text'}>{d.getDate()}</Txt>
            </Tap>
          )
        })}
      </View>
    </View>
  )
}
