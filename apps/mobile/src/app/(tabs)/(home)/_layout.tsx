import { Stack } from 'expo-router'
import { useTheme } from '@/design-system'
import { DraftProvider } from '@/features/create/DraftProvider'

export default function HomeLayout() {
  const { colors } = useTheme()
  return (
    <DraftProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </DraftProvider>
  )
}
