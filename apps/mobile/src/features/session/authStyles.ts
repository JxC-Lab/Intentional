import { createStyles } from '@/design-system'

/** Sign-in and first-launch screens (maquette « Connexion », « Ton profil », « Retrouve tes ami·es »). */
export const useAuthStyles = createStyles(c => ({
  root: { flex: 1, backgroundColor: c.bg, paddingHorizontal: 26, gap: 12 },
  wordmark: { fontSize: 21, letterSpacing: -0.4 },
  title: { fontSize: 24, letterSpacing: -0.5, marginTop: 18 },
  input: { minWidth: 0, backgroundColor: c.surface, borderRadius: 16, height: 54, paddingHorizontal: 16, fontFamily: 'Montserrat_600SemiBold', fontSize: 16, color: c.text },
  prefix: { backgroundColor: c.surface, borderRadius: 16, height: 54, paddingHorizontal: 14, justifyContent: 'center' },
  codeBox: { flex: 1, height: 56, borderRadius: 14, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  spacer: { flex: 1, minHeight: 20 },
  cta: { alignSelf: 'stretch' },
  progress: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  progressBar: { flex: 1, height: 5, borderRadius: 3 },
}))
