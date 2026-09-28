import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api, ApiError } from '@/api'
import { PrimaryButton } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { useAuthStyles } from '@/features/session/authStyles'
import { strings } from '@/i18n'
import { toE164 } from '@/lib/phone'

/** L1 — step 1: phone number → `POST /auth/otp/request`. */
export default function Login() {
  const s = useAuthStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [raw, setRaw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const phone = toE164(raw)
    if (!phone) return setError(strings.auth.invalidPhone)
    setBusy(true)
    setError(null)
    try {
      await api.requestOtp(phone)
      router.push({ pathname: '/verify', params: { phone } })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : strings.common.error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.root, { paddingTop: insets.top + 60 }]}>
      <Txt size={22} color="accent" accessibilityRole="header">{strings.auth.title}</Txt>
      <View style={s.card}>
        <Txt size={14} weight="600">{strings.auth.phoneLabel}</Txt>
        <TextInput
          value={raw}
          onChangeText={setRaw}
          onSubmitEditing={submit}
          placeholder={strings.auth.phonePlaceholder}
          placeholderTextColor={colors.textMuted}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          accessibilityLabel={strings.auth.phoneLabel}
          style={s.input}
        />
        {error ? <Txt size={12} color="accent" accessibilityLiveRegion="polite">{error}</Txt> : null}
        <Txt size={12} color="textSecondary" lineHeight={17}>{strings.auth.phoneHelp}</Txt>
      </View>
      <PrimaryButton label={strings.auth.sendCode} onPress={submit} loading={busy} />
    </KeyboardAvoidingView>
  )
}
