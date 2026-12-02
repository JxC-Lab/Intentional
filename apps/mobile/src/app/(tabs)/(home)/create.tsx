import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ScrollView, TextInput, View } from 'react-native'
import { api, ApiError } from '@/api'
import { useCreateHangout, useFriends } from '@/api/hooks'
import { AddIcon, CalendarCheckIcon, DocIcon, PinIcon, UsersIcon } from '@/components/icons'
import { Sheet } from '@/components/Sheet'
import { Body, Card, CreamSegmented, Pill, PrimaryButton, Screen, Tap } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { Calendar } from '@/features/create/Calendar'
import { useDraft } from '@/features/create/DraftProvider'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { formatDate, formatSlot, joinNames, strings, t } from '@/i18n'

const MAX_INVITEES = 15 // RM-02
const TIMES = Array.from({ length: 31 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`) // 08:00 → 23:00

const withTime = (day: Date, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date(day)
  d.setHours(h ?? 0, m ?? 0, 0, 0)
  return d
}
const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

type SheetKind = null | 'start' | 'end' | 'startTime' | 'endTime' | 'place'

/** Labelled field card of the form. */
function Field({ label, icon, children, onPress, a11y }: { label: string; icon?: ReactNode; children: ReactNode; onPress?: () => void; a11y?: string }) {
  const inner = (
    <>
      <Txt size={11} weight="600" color="textMuted" style={{ marginBottom: 4 }}>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {icon}
        <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      </View>
    </>
  )
  return <Card padding={{ v: 12, h: 16 }} onPress={onPress} accessibilityLabel={a11y}>{inner}</Card>
}

/**
 * « Nouveau hangout » (planned) — `POST /hangouts`, then SMS invitations for contacts not on the app.
 * Accepts `start` (ISO) and `invitees` (comma-separated ids) from « Proposer ce créneau » in the Agenda.
 */
export default function CreateHangout() {
  const s = useStyles()
  const { colors } = useTheme()
  const { draft, update, reset, setOutbox } = useDraft()
  const friends = useFriends()
  const create = useCreateHangout()
  const params = useLocalSearchParams<{ start?: string; invitees?: string }>()
  const [sheet, setSheet] = useState<SheetKind>(null)
  const [error, setError] = useState<string | null>(null)

  // Agenda → « Proposer ce créneau »: pre-fill the window and the invitees once per proposal.
  const proposalKey = params.start ? `${params.start}|${params.invitees ?? ''}` : null
  const seenProposal = useRef<string | null>(null)
  useEffect(() => {
    if (!proposalKey || proposalKey === seenProposal.current || !params.start) return
    seenProposal.current = proposalKey
    const start = new Date(params.start)
    if (Number.isNaN(start.getTime())) return
    const end = new Date(Math.min(start.getTime() + 2 * 3_600_000, withTime(start, '23:00').getTime()))
    update({
      startDay: startOfDay(start), endDay: startOfDay(start), startTime: hhmm(start), endTime: hhmm(end),
      inviteeIds: params.invitees ? params.invitees.split(',').filter(Boolean) : draft.inviteeIds,
    })
  }, [proposalKey, params.start, params.invitees, update, draft.inviteeIds])

  const duration = Math.max(15, minutes(draft.endTime) - minutes(draft.startTime) || 60)
  const window = { search_from: withTime(draft.startDay, draft.startTime).toISOString(), search_to: withTime(draft.endDay, draft.endTime).toISOString() }
  const names = [...(friends.data ?? []).filter(f => draft.inviteeIds.includes(f.id)).map(f => f.display_name), ...draft.externals.map(e => e.name)]

  // PROPOSED endpoint (not in §6): live preview of the common slot while filling the form.
  const preview = useQuery({
    queryKey: ['matching-preview', draft.inviteeIds, window.search_from, window.search_to, duration],
    queryFn: () => api.previewMatching({ invitee_ids: draft.inviteeIds, ...window, duration_min: duration }),
    enabled: draft.inviteeIds.length > 0,
    retry: false,
  })
  const firstSlot = preview.data?.slots[0]

  const submit = async () => {
    setError(null)
    if (names.length === 0) return setError(strings.create.missingInvitee)
    if (names.length > MAX_INVITEES) return setError(t(strings.create.tooMany, { max: MAX_INVITEES + 1 }))
    try {
      const h = await create.mutateAsync({
        title: draft.category ? t(strings.create.typeValue, { category: draft.category.toLowerCase() }) : strings.create.defaultTitle,
        category: draft.category,
        duration_min: duration,
        ...window,
        place_name: draft.place,
        description: draft.description.trim() || null,
        invitee_ids: draft.inviteeIds,
      })
      const externals = draft.externals
      reset()
      if (externals.length) {
        setOutbox({ hangoutId: h.id, names: externals.map(e => e.name) })
        router.replace('/sms')
      } else router.navigate({ pathname: '/list', params: { dir: 'sent' } })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : strings.common.error)
    }
  }

  const chip = (key: Exclude<SheetKind, null | 'place'>, text: string, a11y: string) => (
    <Tap onPress={() => setSheet(key)} style={s.chip} accessibilityLabel={`${a11y}, ${text}`}>
      <Txt size={14} align="center">{text}</Txt>
    </Tap>
  )

  return (
    <Screen>
      <HomeHeader />
      <Body>
        <CreamSegmented
          style={{ marginBottom: 18 }}
          value="planned"
          onChange={() => router.replace('/improv')}
          options={[{ value: 'planned', label: strings.create.planned }, { value: 'improv', label: strings.create.improvised }]}
        />
        <View style={s.chips}>
          {strings.create.categories.map(c => (
            <Pill key={c} label={c} on={draft.category === c} onPress={() => update({ category: draft.category === c ? null : c })} />
          ))}
        </View>

        <View style={{ gap: 10 }}>
          <Field label={strings.create.typeLabel}>
            <Txt size={16} color={draft.category ? 'text' : 'textMuted'}>{draft.category ? t(strings.create.typeValue, { category: draft.category.toLowerCase() }) : strings.create.typePlaceholder}</Txt>
          </Field>

          <Field
            label={strings.create.inviteesLabel}
            icon={<UsersIcon size={18} color={colors.accent} />}
            onPress={() => router.push('/picker')}
            a11y={`${strings.create.inviteesLabel}: ${names.length ? joinNames(names) : strings.create.invitee}`}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Txt size={15} numberOfLines={1} style={{ flex: 1 }} color={names.length ? 'text' : 'textMuted'}>{names.length ? names.join(', ') : strings.create.invitee}</Txt>
              <AddIcon size={20} color={colors.accent} />
            </View>
          </Field>

          {draft.inviteeIds.length > 0 && (preview.data || preview.isFetching) ? (
            <View style={s.matchBanner} accessibilityLiveRegion="polite">
              <CalendarCheckIcon color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Txt size={12} weight="700" color="accent">{firstSlot ? strings.create.matchTitle : strings.create.matchNone}</Txt>
                {firstSlot ? <Txt size={11} color="textSecondary">{t(strings.create.matchValue, { date: formatSlot(new Date(firstSlot.start)), names: joinNames(names) })}</Txt> : null}
              </View>
            </View>
          ) : null}

          <Field label={strings.create.whenLabel}>
            <View style={{ gap: 8 }}>
              {(['start', 'end'] as const).map(k => (
                <View key={k} style={s.whenRow}>
                  <Txt size={13} color="textMuted" numberOfLines={1} style={{ width: 44 }}>{k === 'start' ? strings.create.start : strings.create.end}</Txt>
                  {chip(k, formatDate(k === 'start' ? draft.startDay : draft.endDay), k === 'start' ? strings.create.startDay : strings.create.endDay)}
                  {chip(k === 'start' ? 'startTime' : 'endTime', t(strings.create.at, { time: k === 'start' ? draft.startTime : draft.endTime }), k === 'start' ? strings.create.startTime : strings.create.endTime)}
                </View>
              ))}
            </View>
          </Field>

          <Field label={strings.create.placeLabel} icon={<PinIcon size={16} color={colors.accent} />} onPress={draft.place === null ? () => setSheet('place') : undefined} a11y={draft.place === null ? strings.create.place : undefined}>
            {draft.place === null ? (
              <Txt size={15} color="textMuted">{strings.create.place}</Txt>
            ) : (
              <TextInput
                value={draft.place}
                onChangeText={place => update({ place })}
                placeholder={strings.create.placeFreeValue}
                placeholderTextColor={colors.textMuted}
                accessibilityLabel={strings.create.place}
                style={s.input}
              />
            )}
          </Field>

          <Field label={strings.create.descriptionLabel} icon={<DocIcon size={16} color={colors.accent} fill={colors.surface} />}>
            <TextInput
              value={draft.description}
              onChangeText={description => update({ description })}
              placeholder={strings.create.description}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={strings.create.description}
              style={s.input}
              maxLength={280}
            />
          </Field>

          <Card padding={{ v: 14, h: 16 }} style={{ opacity: 0.7 }}>
            <Txt size={15}>{strings.create.image}<Txt size={15} color="textMuted"> {strings.common.optional}</Txt></Txt>
          </Card>
        </View>

        {error ? <Txt size={12} color="accent" align="center" style={{ marginTop: 14 }} accessibilityLiveRegion="assertive">{error}</Txt> : null}
        <PrimaryButton block label={strings.create.submit} onPress={submit} loading={create.isPending} style={{ marginTop: 22 }} />
      </Body>

      <Sheet visible={sheet === 'start' || sheet === 'end'} title={sheet === 'end' ? strings.create.endDay : strings.create.startDay} onClose={() => setSheet(null)}>
        {sheet === 'start' || sheet === 'end' ? (
          <Calendar
            value={sheet === 'start' ? draft.startDay : draft.endDay}
            min={sheet === 'start' ? new Date() : draft.startDay}
            onPick={d => {
              if (sheet === 'start') update({ startDay: d, endDay: d > draft.endDay ? d : draft.endDay })
              else update({ endDay: d })
              setSheet(null)
            }}
          />
        ) : null}
      </Sheet>

      <Sheet visible={sheet === 'startTime' || sheet === 'endTime'} title={sheet === 'endTime' ? strings.create.endTime : strings.create.startTime} onClose={() => setSheet(null)}>
        <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {sheet === 'startTime' || sheet === 'endTime' ? TIMES.map(time => (
            <Pill key={time} label={time} on={draft[sheet] === time} onPress={() => { update({ [sheet]: time }); setSheet(null) }} />
          )) : null}
        </ScrollView>
      </Sheet>

      <Sheet visible={sheet === 'place'} title={strings.create.place} onClose={() => setSheet(null)}>
        <View style={{ gap: 10 }}>
          <Card padding={14} style={{ opacity: 0.5 }}>
            <Txt size={14} weight="600">{strings.create.placeReservation} · {strings.create.soon}</Txt>
          </Card>
          <Card padding={14} onPress={() => { update({ place: '' }); setSheet(null) }}>
            <Txt size={14} weight="600" color="accent">{strings.create.placeFree}</Txt>
          </Card>
        </View>
      </Sheet>
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 18 },
  matchBanner: { backgroundColor: c.cream, borderWidth: 1.5, borderColor: c.accent, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: { flex: 1, backgroundColor: c.surfaceInset, borderRadius: 10, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
  input: { fontFamily: 'Montserrat_500Medium', fontSize: 15, color: c.text, paddingVertical: 2 },
}))
