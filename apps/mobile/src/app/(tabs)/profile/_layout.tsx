import { Stack } from 'expo-router'
import { useTheme } from '@/design-system'

/** Profil tab: the profile and its Agenda share the tab, so the tab stays active on the Agenda. */
export default function ProfileLayout() {
  const { colors } = useTheme()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
}
