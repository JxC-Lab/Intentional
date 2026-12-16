import { View } from 'react-native'
import { Txt, useTheme } from '@/design-system'
import { useAuthStyles } from '@/features/session/authStyles'
import { strings, t } from '@/i18n'

/** « 1 / 2 » bar of the first-launch steps. */
export function Progress({ index, count = 2 }: { index: number; count?: number }) {
  const s = useAuthStyles()
  const { colors } = useTheme()
  return (
    <View style={s.progress} accessible accessibilityLabel={t(strings.welcome.step, { index, count })}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[s.progressBar, { backgroundColor: i < index ? colors.accent : colors.inactive }]} />
      ))}
      <Txt size={11} weight="600" color="textMuted" style={{ marginLeft: 6 }}>{`${index} / ${count}`}</Txt>
    </View>
  )
}
