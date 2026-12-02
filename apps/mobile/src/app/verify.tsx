import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ApiError, isMockApi } from '@/api'
import { BackButton, PrimaryButton } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { useAuthStyles } from '@/features/session/authStyles'
import { useSession } from '@/features/session/SessionProvider'
import { strings, t } from '@/i18n'
import { formatFrench } from '@/lib/phone'

/** L1 — step 2: 6-digit code → `POST /auth/otp/verify`, tokens go to SecureStore. */
export default function Verify() {
  const { phone = '' } = useLocalSearchParams<{ phone: string }>()
  const { verify } = useSession()
  const s = useAuthStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [code, setCode] = useState('')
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
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.root, { paddingTop: insets.top + 16 }]}>
      <View style={{ alignSelf: 'flex-start' }}><BackButton onPress={() => router.back()} /></View>
      <Txt size={22} color="accent" accessibilityRole="header">{strings.auth.codeTitle}</Txt>
      <View style={s.card}>
        <Txt size={12} color="textSecondary">{t(strings.auth.codeHelp, { phone: formatFrench(phone) })}</Txt>
        <TextInput
          value={code}
          onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, 6))}
          onSubmitEditing={submit}
          placeholder={strings.auth.codePlaceholder}
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          accessibilityLabel={strings.auth.codeTitle}
          style={[s.input, { letterSpacing: 8, textAlign: 'center' }]}
        />
        {error ? <Txt size={12} color="accent" accessibilityLiveRegion="polite">{error}</Txt> : null}
        {isMockApi ? <Txt size={11} color="textMuted">{strings.auth.mockHint}</Txt> : null}
      </View>
      <PrimaryButton label={strings.auth.verify} onPress={submit} loading={busy} />
    </KeyboardAvoidingView>
  )
}
