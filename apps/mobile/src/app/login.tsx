import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api, ApiError, isMockApi } from '@/api'
import { PrimaryButton } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { useAuthStyles } from '@/features/session/authStyles'
import { strings } from '@/i18n'
import { toE164 } from '@/lib/phone'

/** « 6 12 34 56 78 » typed after the « +33 » prefix counts as a French number too. */
const parsePhone = (raw: string) => toE164(raw) ?? (/^\s*[1-9]/.test(raw) ? toE164(`0${raw.trim()}`) : null)

/** L1 — step 1: phone number → `POST /auth/otp/request`. */
export default function Login() {
  const s = useAuthStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [raw, setRaw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const phone = parsePhone(raw)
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
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.root, { paddingTop: insets.top + 37, paddingBottom: insets.bottom + 24 }]}>
      <Txt weight="700" color="accent" style={s.wordmark}>{strings.header.logo}</Txt>
      <Txt weight="700" style={s.title} accessibilityRole="header">{strings.auth.phoneLabel}</Txt>
      <Txt size={13} color="textMuted" lineHeight={18}>{strings.auth.phoneHelp}</Txt>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <View style={s.prefix} accessible accessibilityLabel={strings.auth.prefixLabel}>
          <Txt size={16} weight="600">{strings.auth.prefix}</Txt>
        </View>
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
          style={[s.input, { flex: 1 }]}
        />
      </View>
      {error ? <Txt size={12} color="accent" accessibilityLiveRegion="polite">{error}</Txt> : null}
      {isMockApi ? <Txt size={12} color="textMuted" lineHeight={17}>{strings.auth.mockPhoneHint}</Txt> : null}
      <View style={s.spacer} />
      <PrimaryButton label={strings.auth.sendCode} onPress={submit} loading={busy} style={s.cta} />
      <Txt size={11} color="textMuted" lineHeight={15} style={{ textAlign: 'center' }}>{strings.auth.terms}</Txt>
    </KeyboardAvoidingView>
  )
}
