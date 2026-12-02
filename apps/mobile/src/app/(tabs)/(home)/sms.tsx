import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Share, View } from 'react-native'
import { api } from '@/api'
import { useHangout, useMe } from '@/api/hooks'
import { Body, ErrorState, Loading, PrimaryButton, Screen } from '@/components/ui'
import { createStyles, Txt } from '@/design-system'
import { useDraft } from '@/features/create/DraftProvider'
import { displayStart } from '@/features/hangouts/model'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { formatSlot, formatTime, strings, t } from '@/i18n'

/**
 * L3 — invitation for someone not on the app: `POST /hangouts/{id}/invites` returns a unique link,
 * the pre-written message goes out through the native share sheet (§9: native share by default).
 */
export default function SmsInvite() {
  const s = useStyles()
  const { outbox, setOutbox } = useDraft()
  const me = useMe()
  const hangout = useHangout(outbox?.hangoutId ?? '')
  const [index, setIndex] = useState(0)
  const name = outbox?.names[index]

  const link = useQuery({
    queryKey: ['invite-link', outbox?.hangoutId, name],
    queryFn: () => api.createInvite(outbox!.hangoutId, name!),
    enabled: !!outbox && !!name,
    staleTime: Infinity,
  })

  const done = () => {
    setOutbox(null)
    router.navigate({ pathname: '/', params: { dir: 'sent' } })
  }

  if (!outbox || !name) return <Screen><HomeHeader /><ErrorState onRetry={done} /></Screen>
  if (link.isError) return <Screen><HomeHeader /><ErrorState onRetry={() => void link.refetch()} /></Screen>
  if (!hangout.data || !link.data || !me.data) return <Screen><HomeHeader /><Loading /></Screen>

  const h = hangout.data
  const title = h.title.charAt(0).toLowerCase() + h.title.slice(1)
  const message = t(strings.sms.body, { title, when: formatSlot(displayStart(h)), place: h.place_name ?? '', url: link.data.url }).replace(/\n\n\n/g, '\n\n')
  const last = index >= outbox.names.length - 1

  const send = async () => {
    // Some browsers refuse Web Share; the invite link already exists, so move on either way.
    const res = await Share.share({ message }).catch(() => null)
    if (res?.action === Share.dismissedAction) return
    if (last) done()
    else setIndex(index + 1)
  }

  return (
    <Screen>
      <HomeHeader />
      <Body contentStyle={{ paddingTop: 22, paddingHorizontal: 22, gap: 14 }}>
        <Txt size={17} color="accent" accessibilityRole="header">{t(strings.sms.title, { name })}</Txt>
        <Txt size={12} color="textSecondary" lineHeight={17}>{strings.sms.help}</Txt>
        <View style={s.phone}>
          <Txt size={10} color="textMuted" align="center" style={{ marginBottom: 10 }}>{t(strings.sms.meta, { time: formatTime(new Date()) })}</Txt>
          <View style={s.bubble}><Txt size={13} color="onBubble" lineHeight={18}>{message}</Txt></View>
          <Txt size={10} color="textMuted" style={{ marginTop: 6 }}>{t(strings.sms.footer, { name: me.data.display_name })}</Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={s.info}><Txt size={12} weight="700" color="accent">{strings.sms.autoTitle}</Txt><Txt size={11} color="textSecondary" style={{ marginTop: 2 }}>{strings.sms.autoBody}</Txt></View>
          <View style={s.info}><Txt size={12} weight="700" color="accent">{strings.sms.linkTitle}</Txt><Txt size={11} color="textSecondary" style={{ marginTop: 2 }}>{strings.sms.linkBody}</Txt></View>
        </View>
        <PrimaryButton label={last ? strings.sms.send : strings.sms.next} onPress={() => void send()} style={{ marginTop: 6 }} />
      </Body>
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  phone: { backgroundColor: c.surface, borderRadius: 22, padding: 16 },
  bubble: { backgroundColor: c.bubble, borderRadius: 18, borderBottomLeftRadius: 4, paddingVertical: 12, paddingHorizontal: 14, maxWidth: '88%' },
  info: { flex: 1, backgroundColor: c.surface, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14 },
}))
