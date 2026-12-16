import { router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMe, useUpdateMe } from '@/api/hooks'
import { Avatar, Loading, Pill, PrimaryButton } from '@/components/ui'
import { Txt, useTheme } from '@/design-system'
import { CITIES, initialName } from '@/features/onboarding/model'
import { Progress } from '@/features/onboarding/Progress'
import { useAuthStyles } from '@/features/session/authStyles'
import { strings } from '@/i18n'

/**
 * First launch, step 1 of 2 (maquette « Ton profil »): first name and city → `PATCH /users/me`.
 * The profile photo of the mockup waits for an upload route in the API contract.
 */
export default function WelcomeProfile() {
  const s = useAuthStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const me = useMe()
  const update = useUpdateMe()
  // null = not edited yet: the field shows what the profile already has.
  const [edited, setName] = useState<string | null>(null)
  const [picked, setCity] = useState<string | null>(null)

  if (!me.data) return <Loading />
  const name = edited ?? initialName(me.data)
  const city = picked ?? me.data.city ?? CITIES[0]
  const trimmed = name.trim()

  const next = () => {
    if (!trimmed) return
    update.mutate({ display_name: trimmed, city }, { onSuccess: () => router.replace('/welcome/friends') })
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={[s.root, { flexGrow: 1, paddingTop: insets.top + 19, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <Progress index={1} />
        <Txt weight="700" style={s.title} accessibilityRole="header">{strings.welcome.profileTitle}</Txt>
        <Txt size={13} color="textMuted" lineHeight={18}>{strings.welcome.profileHelp}</Txt>
        <View style={{ alignSelf: 'center', marginVertical: 14 }}>
          <Avatar uri={me.data.avatar_url} name={trimmed || '?'} size={104} ring={3} />
        </View>
        <Txt size={12} weight="600" color="textMuted">{strings.welcome.firstName}</Txt>
        <TextInput
          value={name}
          onChangeText={setName}
          onSubmitEditing={next}
          placeholder={strings.welcome.firstNamePlaceholder}
          placeholderTextColor={colors.textMuted}
          autoComplete="given-name"
          textContentType="givenName"
          autoCapitalize="words"
          maxLength={100}
          accessibilityLabel={strings.welcome.firstName}
          style={s.input}
        />
        <Txt size={12} weight="600" color="textMuted" style={{ marginTop: 6 }}>{strings.welcome.city}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
          {CITIES.map(c => <Pill key={c} label={c} on={city === c} onPress={() => setCity(c)} />)}
        </View>
        {update.isError ? <Txt size={12} color="accent">{strings.common.error}</Txt> : null}
        <View style={s.spacer} />
        <PrimaryButton label={strings.welcome.next} onPress={next} disabled={!trimmed} loading={update.isPending} style={s.cta} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
