import { View } from 'react-native'
import { CheckIcon, CrossIcon } from '@/components/icons'
import { Txt, useTheme } from '@/design-system'
import { strings } from '@/i18n'
import type { RowStatus } from './model'

/** Right-hand status of a hangout row: text, "En attente" badge, ✓ or ✕ (mockup). */
export function StatusMark({ status }: { status: RowStatus }) {
  const { colors } = useTheme()
  switch (status) {
    case 'accepted':
      return <Txt size={11} color="accent">{strings.status.accepted}</Txt>
    case 'declined':
      return <Txt size={11} color="accent">{strings.status.declined}</Txt>
    case 'pending':
      return (
        <View style={{ backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.accent, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 }}>
          <Txt size={10} color="accent" numberOfLines={1}>{strings.status.pending}</Txt>
        </View>
      )
    case 'ok':
      return <View accessible accessibilityLabel={strings.status.accepted}><CheckIcon color={colors.accent} /></View>
    case 'no':
      return <View accessible accessibilityLabel={strings.status.declined}><CrossIcon color={colors.accent} /></View>
  }
}
