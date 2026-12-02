import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, TextInput, View } from 'react-native'
import { api, ApiError } from '@/api'
import { useCreateHangout, useFriends } from '@/api/hooks'
import { AddIcon, CalendarCheckIcon, DocIcon, PeopleIcon, PinIcon, SortIcon } from '@/components/icons'
import { Body, Pill, PrimaryButton, Screen, Segmented, Tap } from '@/components/ui'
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

type Popover = null | 'start' | 'end' | 'startTime' | 'endTime' | 'place'

/** "Nouveau hangout" (planned) — `POST /hangouts`, then SMS invitations for contacts not on the app. */
export default function CreateHangout() {
  const s = useStyles()
  const { colors } = useTheme()
  const { draft, update, reset, setOutbox } = useDraft()
  const friends = useFriends()
  const create = useCreateHangout()
  const [open, setOpen] = useState<Popover>(null)
  const [error, setError] = useState<string | null>(null)
  const toggle = (p: Popover) => setOpen(open === p ? null : p)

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
      } else router.navigate({ pathname: '/', params: { dir: 'sent' } })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : strings.common.error)
    }
  }

  const dateChip = (key: 'start' | 'end', value: Date) => (
    <View style={s.dateRow}>
      <Txt size={14} color="textMuted" numberOfLines={1} style={{ minWidth: 42 }}>{key === 'start' ? strings.create.start : strings.create.end}</Txt>
      <Tap onPress={() => toggle(key)} style={s.inset} accessibilityLabel={`${key === 'start' ? strings.create.start : strings.create.end} ${formatDate(value)}`} accessibilityState={{ expanded: open === key }}>
        <Txt size={14} align="center">{formatDate(value)}</Txt>
      </Tap>
    </View>
  )
  const timeChip = (key: 'startTime' | 'endTime') => (
    <Tap onPress={() => toggle(key)} style={s.timeChip} accessibilityState={{ expanded: open === key }}>
      <Txt size={14}>{t(strings.create.at, { time: draft[key] })}</Txt>
    </Tap>
  )

  return (
    <Screen>
      <HomeHeader />
      <Body contentStyle={{ paddingTop: 16, paddingHorizontal: 30 }}>
        <Segmented
          style={{ marginBottom: 14 }}
          value="planned"
          onChange={() => router.replace('/improv')}
          options={[{ value: 'planned', label: strings.create.planned }, { value: 'improv', label: strings.create.improvised }]}
        />
        <View style={s.chips}>
          {strings.create.categories.map(c => (
            <Pill key={c} label={c} on={draft.category === c} onPress={() => update({ category: draft.category === c ? null : c })} />
          ))}
        </View>

        <View style={{ gap: 14 }}>
          <View style={s.bigPill}>
            <Txt size={16} color={draft.category ? 'text' : 'textMuted'}>{draft.category ? t(strings.create.typeValue, { category: draft.category.toLowerCase() }) : strings.create.typePlaceholder}</Txt>
          </View>

          <Tap onPress={() => router.push('/picker')} style={{ flexDirection: 'row', height: 62 }} accessibilityLabel={names.length ? joinNames(names) : strings.create.invitee}>
            <View style={s.peopleIcon}><PeopleIcon color={colors.accent} fill={colors.surface} /></View>
            <View style={s.inviteeField}>
              <Txt size={15} numberOfLines={1} style={{ flex: 1 }} color={names.length ? 'text' : 'textMuted'}>{names.length ? names.join(', ') : strings.create.invitee}</Txt>
              <AddIcon color={colors.textMuted} />
            </View>
          </Tap>

          {draft.inviteeIds.length > 0 && (preview.data || preview.isFetching) ? (
            <View style={s.matchBanner} accessibilityLiveRegion="polite">
              <CalendarCheckIcon color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Txt size={12} weight="700" color="accent">{firstSlot ? strings.create.matchTitle : strings.create.matchNone}</Txt>
                {firstSlot ? <Txt size={11} color="textSecondary">{t(strings.create.matchValue, { date: formatSlot(new Date(firstSlot.start)), names: joinNames(names) })}</Txt> : null}
              </View>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 4, minHeight: 88 }}>
            <View style={[s.dateBox, { flex: 1.7, borderTopLeftRadius: 30, borderBottomLeftRadius: 30, paddingLeft: 16, paddingRight: 10 }]}>
              {dateChip('start', draft.startDay)}
              {dateChip('end', draft.endDay)}
            </View>
            <View style={[s.dateBox, { flex: 1, borderTopRightRadius: 30, borderBottomRightRadius: 30, alignItems: 'flex-end', paddingHorizontal: 14 }]}>
              {timeChip('startTime')}
              {timeChip('endTime')}
            </View>
          </View>

          {open === 'start' || open === 'end' ? (
            <View style={s.popoverAnchor}>
              <Calendar
                value={open === 'start' ? draft.startDay : draft.endDay}
                min={open === 'start' ? new Date() : draft.startDay}
                onPick={d => {
                  if (open === 'start') update({ startDay: d, endDay: d > draft.endDay ? d : draft.endDay })
                  else update({ endDay: d })
                  setOpen(null)
                }}
              />
            </View>
          ) : null}
          {open === 'startTime' || open === 'endTime' ? (
            <View style={[s.popoverAnchor, { alignItems: 'flex-end' }]}>
              <View style={s.timeList}>
                <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }} contentContainerStyle={{ paddingVertical: 6 }}>
                  {TIMES.map(time => {
                    const on = draft[open] === time
                    return (
                      <Tap key={time} hitSlop={0} onPress={() => { update({ [open]: time }); setOpen(null) }} accessibilityState={{ selected: on }} style={{ paddingVertical: 4, alignItems: 'center' }}>
                        <Txt size={on ? 16 : 13} weight={on ? '700' : '500'} color="onPopover">{time}</Txt>
                      </Tap>
                    )
                  })}
                </ScrollView>
              </View>
            </View>
          ) : null}

          <View>
            <Tap onPress={() => toggle('place')} style={s.rowPill} accessibilityState={{ expanded: open === 'place' }}>
              <PinIcon size={16} color={colors.accent} />
              <Txt size={16} style={{ flex: 1 }} color={draft.place ? 'text' : 'textMuted'} numberOfLines={1}>{draft.place ?? strings.create.place}</Txt>
              <SortIcon width={10} color={colors.textMuted} />
            </Tap>
            {open === 'place' ? (
              <View style={s.placeMenu} accessibilityRole="menu">
                <Tap accessibilityRole="menuitem" disabled accessibilityState={{ disabled: true }} onPress={() => {}}>
                  <Txt size={13} weight="700" color="onPopover" style={{ opacity: 0.6 }}>{strings.create.placeReservation} · {strings.create.soon}</Txt>
                </Tap>
                <Tap accessibilityRole="menuitem" onPress={() => { update({ place: draft.place ?? '' }); setOpen(null) }}>
                  <Txt size={13} weight="700" color="onPopover">{strings.create.placeFree}</Txt>
                </Tap>
              </View>
            ) : null}
            {draft.place !== null ? (
              <TextInput
                value={draft.place}
                onChangeText={place => update({ place })}
                placeholder={strings.create.placeFreeValue}
                placeholderTextColor={colors.textMuted}
                accessibilityLabel={strings.create.place}
                style={[s.input, { marginTop: 8 }]}
              />
            ) : null}
          </View>

          <View style={s.rowPill}>
            <DocIcon size={16} color={colors.accent} fill={colors.surface} />
            <TextInput
              value={draft.description}
              onChangeText={description => update({ description })}
              placeholder={strings.create.description}
              placeholderTextColor={colors.text}
              accessibilityLabel={strings.create.description}
              style={{ flex: 1, fontFamily: 'Montserrat_500Medium', fontSize: 16, color: colors.text, paddingVertical: 0 }}
              maxLength={280}
            />
          </View>
          <View style={[s.rowPill, { paddingHorizontal: 38 }]} accessibilityState={{ disabled: true }}>
            <Txt size={16}>{strings.create.image}<Txt size={16} color="textMuted"> {strings.common.optional}</Txt></Txt>
          </View>
        </View>

        {error ? <Txt size={12} color="accent" align="center" style={{ marginTop: 14 }} accessibilityLiveRegion="assertive">{error}</Txt> : null}
        <PrimaryButton label={strings.create.submit} onPress={submit} loading={create.isPending} size={17} style={{ marginTop: 26 }} />
      </Body>
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 7, justifyContent: 'center', marginBottom: 20 },
  bigPill: { backgroundColor: c.surface, borderRadius: 31, minHeight: 62, justifyContent: 'center', paddingHorizontal: 30 },
  peopleIcon: { width: 84, height: 62, borderRadius: 31, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', zIndex: 1, borderRightWidth: 4, borderRightColor: c.bg },
  inviteeField: { flex: 1, marginLeft: -12, height: 62, borderRadius: 31, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 36, paddingRight: 18 },
  matchBanner: { backgroundColor: c.cream, borderWidth: 1.5, borderColor: c.accent, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateBox: { backgroundColor: c.surface, justifyContent: 'center', gap: 8, paddingVertical: 12 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  inset: { flex: 1, backgroundColor: c.surfaceInset, borderRadius: 10, paddingVertical: 2 },
  timeChip: { backgroundColor: c.surfaceInset, borderRadius: 10, paddingVertical: 2, paddingHorizontal: 10 },
  popoverAnchor: { marginTop: -8, zIndex: 6 },
  timeList: { width: 110, backgroundColor: c.popover, borderRadius: 6, overflow: 'hidden' },
  rowPill: { backgroundColor: c.surface, borderRadius: 26, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20 },
  placeMenu: { position: 'absolute', right: 14, top: 14, backgroundColor: c.popover, borderRadius: 6, paddingVertical: 8, paddingHorizontal: 20, gap: 8, zIndex: 6 },
  input: { backgroundColor: c.surface, borderRadius: 26, height: 48, paddingHorizontal: 20, fontFamily: 'Montserrat_500Medium', fontSize: 15, color: c.text },
}))
