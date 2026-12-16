import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ApiError, isMockApi } from '@/api'
import { PrimaryButton, Tap } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { useAuthStyles } from '@/features/session/authStyles'
import { useSession } from '@/features/session/SessionProvider'
import { strings, t } from '@/i18n'
import { formatFrench } from '@/lib/phone'

const CODE_LENGTH = 6

/** L1 — step 2: 6-digit code → `POST /auth/otp/verify`, tokens go to SecureStore. */
export default function Verify() {
  const { phone = '' } = useLocalSearchParams<{ phone: string }>()
  const { verify } = useSession()
  const s = useAuthStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [code, setCode] = useState('')
  const [focused, setFocused] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!/^\d{6}$/.test(code)) return setError(strings.auth.invalidCode)
    setBusy(true)
    setError(null)
    try {
      await verify(phone, code) // the protected stack then routes to the tabs
    } catch (e) {
      setError(e instanceof ApiError ? e.message : strings.common.error)
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.root, { paddingTop: insets.top + 37, paddingBottom: insets.bottom + 24 }]}>
      <Txt weight="700" color="accent" style={s.wordmark}>{strings.header.logo}</Txt>
      <Tap onPress={() => router.back()} style={{ alignSelf: 'flex-start', marginTop: 18 }}>
        <Txt size={13} weight="600" color="accent">{strings.auth.changeNumber}</Txt>
      </Tap>
      <Txt weight="700" style={[s.title, { marginTop: 0 }]} accessibilityRole="header">{strings.auth.codeTitle}</Txt>
      <Txt size={13} color="textMuted" lineHeight={18}>{t(strings.auth.codeHelp, { phone: formatFrench(phone) })}</Txt>

      {/* Six boxes drawn over one invisible field: typing, pasting and SMS autofill all go to the field. */}
      <View style={{ marginTop: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }} pointerEvents="none" accessible={false}>
          {Array.from({ length: CODE_LENGTH }, (_, i) => {
            const active = focused && i === Math.min(code.length, CODE_LENGTH - 1)
            return (
              <View key={i} style={[s.codeBox, { borderColor: code[i] || active ? colors.accent : colors.cardBorder }]}>
                <Txt size={22} weight="700" maxFontSizeMultiplier={1.2}>{code[i] ?? ''}</Txt>
              </View>
            )
          })}
        </View>
        <TextInput
          value={code}
          onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, CODE_LENGTH))}
          onSubmitEditing={submit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={CODE_LENGTH}
          autoFocus
          caretHidden
          accessibilityLabel={strings.auth.codeTitle}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: 'transparent', fontSize: 16 }}
        />
      </View>
      {error ? <Txt size={12} color="accent" accessibilityLiveRegion="polite">{error}</Txt> : null}
      {isMockApi ? <Txt size={12} color="textMuted">{strings.auth.mockHint}</Txt> : null}
      <View style={s.spacer} />
      <PrimaryButton label={strings.auth.verify} onPress={submit} loading={busy} style={s.cta} />
    </KeyboardAvoidingView>
  )
}
