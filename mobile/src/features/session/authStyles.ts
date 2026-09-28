import { createStyles } from '@/design-system'

export const useAuthStyles = createStyles(c => ({
  root: { flex: 1, backgroundColor: c.bg, paddingHorizontal: 28, gap: 22 },
  card: { backgroundColor: c.surface, borderRadius: 22, padding: 20, gap: 12 },
  input: { backgroundColor: c.surfaceInset, borderRadius: 14, height: 48, paddingHorizontal: 16, fontFamily: 'Montserrat_500Medium', fontSize: 18, color: c.text, letterSpacing: 1 },
}))
