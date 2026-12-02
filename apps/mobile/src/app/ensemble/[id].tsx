import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ApiError, isMockApi } from '@/api'
import { useHangout, useMe, useVerifyPurchase } from '@/api/hooks'
import { BackButton, Loading, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { ENSEMBLE_QUESTIONS } from '@/features/ensemble/questions'
import { otherNames } from '@/features/hangouts/model'
import { joinNames, strings, t } from '@/i18n'

/** #Ensemble card session (lot L6). Locked until a store purchase or a physical-box code is verified. */
export default function Ensemble() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const s = useStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const me = useMe()
  const hangout = useHangout(id)
  const verify = useVerifyPurchase()
  const [level, setLevel] = useState(0)
  const [card, setCard] = useState(0)
  const [code, setCode] = useState('')

  if (!me.data) return <View style={[s.root, { paddingTop: insets.top + 15 }]}><Loading /></View>
  const questions = ENSEMBLE_QUESTIONS[level] ?? []
  const names = hangout.data ? joinNames([...otherNames(hangout.data, me.data.id), strings.common.you]) : ''

  const header = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <BackButton onPress={() => router.back()} inverted />
      <Txt size={18} weight="700" color="onAccentSoft" accessibilityRole="header">{strings.ensemble.title}</Txt>
      <Txt size={12} weight="600" color="onAccentSoft" style={{ minWidth: 40, textAlign: 'right' }}>{me.data.ensemble_unlocked ? `${card + 1} / ${questions.length}` : ''}</Txt>
    </View>
  )

  if (!me.data.ensemble_unlocked) {
    return (
      <View style={[s.root, { paddingTop: insets.top + 15, paddingBottom: insets.bottom + 40 }]}>
        {header}
        <View style={[s.card, { justifyContent: 'center', gap: 16 }]}>
          <Txt size={22} weight="600">{strings.ensemble.lockedTitle}</Txt>
          <Txt size={13} color="textSecondary" lineHeight={19}>{strings.ensemble.lockedBody}</Txt>
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            placeholder={strings.ensemble.codePlaceholder}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={strings.ensemble.codePlaceholder}
            style={s.input}
          />
          {verify.error ? <Txt size={12} color="accent">{verify.error instanceof ApiError ? strings.ensemble.invalidCode : strings.common.error}</Txt> : null}
          {isMockApi ? <Txt size={11} color="textMuted">{strings.ensemble.mockHint}</Txt> : null}
        </View>
        <Tap onPress={() => verify.mutate({ kind: 'physical_code', value: code })} disabled={verify.isPending || !code.trim()} style={[s.next, { flex: 0, opacity: code.trim() ? 1 : 0.6 }]}>
          <Txt size={15} weight="600" color="accent">{strings.ensemble.unlock}</Txt>
        </Tap>
      </View>
    )
  }

  return (
    <View style={[s.root, { paddingTop: insets.top + 15, paddingBottom: insets.bottom + 40 }]}>
      {header}
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="tablist">
        {strings.ensemble.levels.map((l, i) => {
          const on = level === i
          return (
            <Tap key={l} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { setLevel(i); setCard(0) }} style={[s.level, on && { backgroundColor: colors.onAccentSoft }]}>
              <Txt size={12} weight="600" color={on ? 'accent' : 'onAccentSoft'}>{l}</Txt>
            </Tap>
          )
        })}
      </View>
      <View style={s.card} accessibilityLiveRegion="polite">
        <Txt size={12} weight="700" color="accent" style={{ letterSpacing: 0.7 }}>{strings.ensemble.levelNames[level]}</Txt>
        <Txt size={24} weight="600" lineHeight={31}>{questions[card]}</Txt>
        <Txt size={11} weight="600" color="textMuted">{t(strings.ensemble.footer, { names, place: hangout.data?.place_name ?? '' })}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Tap onPress={() => setCard((card + questions.length - 1) % questions.length)} style={s.prev}>
          <Txt size={15} weight="600" color="onAccentSoft">{strings.ensemble.prev}</Txt>
        </Tap>
        <Tap onPress={() => setCard((card + 1) % questions.length)} style={s.next}>
          <Txt size={15} weight="600" color="accent">{strings.ensemble.next}</Txt>
        </Tap>
      </View>
    </View>
  )
}

const useStyles = createStyles(c => ({
  root: { flex: 1, backgroundColor: c.accent, paddingHorizontal: 26, gap: 18 },
  level: { flex: 1, borderRadius: 14, paddingVertical: 7, alignItems: 'center', backgroundColor: 'rgba(0,0,0,.14)' }, // darkening keeps cream labels AA (a white tint dropped them to 3.7:1)
  card: { flex: 1, backgroundColor: c.cream, borderRadius: 32, paddingVertical: 30, paddingHorizontal: 26, justifyContent: 'space-between', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 18 }, elevation: 10 },
  prev: { flex: 1, borderWidth: 2, borderColor: c.onAccentSoft, borderRadius: 24, padding: 13, alignItems: 'center' },
  next: { flex: 1.4, backgroundColor: c.surface, borderRadius: 24, padding: 13, alignItems: 'center' },
  input: { backgroundColor: c.surface, borderRadius: 14, height: 48, paddingHorizontal: 16, fontFamily: 'Montserrat_600SemiBold', fontSize: 16, color: c.text, letterSpacing: 1 },
}))
