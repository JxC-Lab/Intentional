import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Photo, INTRO_SLIDES } from '@/components/Photo'
import { Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { strings, t } from '@/i18n'

/** Hourglass and logo advance on their own; quotes and photos advance on tap. */
const AUTO_SLIDES = 2
const AUTO_MS = 1500

export default function Intro() {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [step, setStep] = useState(0)
  const count = INTRO_SLIDES.length

  useEffect(() => {
    if (step >= AUTO_SLIDES) return
    const timer = setTimeout(() => setStep(s => s + 1), AUTO_MS)
    return () => clearTimeout(timer)
  }, [step])

  const finish = () => router.replace('/login')
  const next = () => (step >= count - 1 ? finish() : setStep(step + 1))

  return (
    <View style={{ flex: 1, backgroundColor: colors.brand }}>
      <Pressable
        onPress={next}
        style={{ flex: 1 }}
        accessibilityRole="button"
        accessibilityLabel={t(strings.intro.slide, { index: step + 1, count })}
        accessibilityHint={strings.intro.next}
      >
        <Photo uri={null} source={INTRO_SLIDES[step]} placeholderColor={colors.brand} style={{ flex: 1 }} />
      </Pressable>
      <Tap onPress={finish} style={{ position: 'absolute', top: insets.top + 9, right: 20, backgroundColor: 'rgba(253,243,220,.18)', borderRadius: 12, paddingVertical: 5, paddingHorizontal: 12 }}>
        <Txt size={12} weight="600" style={{ color: '#FDF3DC' }}>{strings.intro.skip}</Txt>
      </Tap>
      <View pointerEvents="none" style={{ position: 'absolute', bottom: insets.bottom + 30, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {INTRO_SLIDES.map((_, i) => (
          <View key={i} style={{ width: i === step ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: '#FDF3DC', opacity: i === step ? 1 : 0.45 }} />
        ))}
      </View>
    </View>
  )
}
