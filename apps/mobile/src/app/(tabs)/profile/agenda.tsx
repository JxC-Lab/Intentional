import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useFriends, useFriendsAvailability, useMe, useMyAvailability, useSaveMyAvailability } from '@/api/hooks'
import type { Availability } from '@/api/types'
import { Sheet } from '@/components/Sheet'
import { Avatar, Body, Card, CreamSegmented, ErrorState, Loading, Pill, PrimaryButton, Screen, SectionLabel, StatusPill, Tap } from '@/components/ui'
import { createStyles, layout, Txt, useTheme, type Palette } from '@/design-system'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { formatDayMonth, formatDuration, formatLongDay, formatWeekday, strings, t } from '@/i18n'
import { addRange, cellState, clampMinute, dayOf, dayRanges, DEFAULT_RANGE, formatMinute, isFree, PRESETS, proposal, removeRange, slotInterval, STEP_MINUTES, weekRange, weekStart, type Range, type SlotIndex } from '@/lib/agenda'
import type { Interval } from '@/lib/matching'

type Mode = 'me' | 'friends'
type Picked = { day: number; slot: SlotIndex } | null
/** The « Ajouter un créneau » sheet: the day, then the range being set. */
type Adding = { day: number; from: number; to: number } | null

const DAYS = [0, 1, 2, 3, 4, 5, 6]
const SLOT_INDEXES: SlotIndex[] = [0, 1, 2, 3]
const toIntervals = (slots: Availability[] | undefined): Interval[] => (slots ?? []).map(s => [new Date(s.slot_start), new Date(s.slot_end)])
const toSlots = (intervals: Interval[]): Availability[] => intervals.map(([s, e]) => ({ slot_start: s.toISOString(), slot_end: e.toISOString() }))

/**
 * « Mon agenda » (handoff v2 §5.9): set my availability as time ranges, day by day and to the quarter
 * hour; compare it with friends' free/busy slots; then propose a slot to `/create`.
 * Data: PROPOSED `/me/availability` and `/friends/availability`.
 */
export default function Agenda() {
  const s = useStyles()
  const { colors } = useTheme()
  const me = useMe()
  const friends = useFriends()
  const [view, setView] = useState<Mode>('me')
  const [weekOffset, setWeekOffset] = useState(0)
  const [chosen, setChosen] = useState<string[] | null>(null)
  const [picked, setPicked] = useState<Picked>(null)
  const [adding, setAdding] = useState<Adding>(null)

  const week = useMemo(() => weekStart(new Date(), weekOffset), [weekOffset])
  const people = (friends.data ?? []).filter(f => f.status === 'accepted')
  // Default selection: the first two friends of the Intime circle.
  const selected = chosen ?? people.filter(f => f.circle === 'intime').slice(0, 2).map(f => f.id)

  const mine = useMyAvailability(week)
  const theirs = useFriendsAvailability(selected, week)
  const save = useSaveMyAvailability(week)
  const myIntervals = toIntervals(mine.data)
  const friendIntervals = Object.fromEntries(Object.entries(theirs.data ?? {}).map(([id, slots]) => [id, toIntervals(slots)]))

  // Changing the view, the week or the selection clears the selected cell.
  const changeView = (v: Mode) => { setView(v); setPicked(null) }
  const shiftWeek = (delta: number) => { setWeekOffset(weekOffset + delta); setPicked(null) }
  const toggleFriend = (id: string) => { setChosen(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]); setPicked(null) }

  const tapCell = (day: number, slot: SlotIndex) => setPicked(picked?.day === day && picked.slot === slot ? null : { day, slot })

  /** Saves the week, keeping only what lies inside it. */
  const saveWeek = (next: Interval[]) => {
    const [from, to] = weekRange(week)
    save.mutate(toSlots(next.filter(([st, en]) => st < to && en > from)))
  }

  const cell = (day: number, slot: SlotIndex) => {
    const range = slotInterval(week, day, slot)
    const dayLabel = `${formatWeekday(dayOf(week, day))} ${formatDayMonth(dayOf(week, day))}`
    const slotLabel = strings.agenda.slots[slot]
    let bg: keyof Palette = 'surfaceInset'
    let fg: keyof Palette = 'accent'
    let text = ''
    const st = cellState(myIntervals, friendIntervals, selected, range)
    if (st.all) { bg = 'accent'; fg = 'onAccent'; text = '★' }
    else if (st.count) { bg = 'cream'; text = String(st.count) }
    const selectedCell = picked?.day === day && picked.slot === slot
    const label = st.all ? t(strings.agenda.cellAll, { day: dayLabel, slot: slotLabel }) : t(strings.agenda.cellFriends, { day: dayLabel, slot: slotLabel, count: st.count, total: selected.length })
    return (
      <Tap
        key={day}
        onPress={() => tapCell(day, slot)}
        hitSlop={{ top: 5, bottom: 5 }}
        accessibilityState={{ selected: selectedCell }}
        accessibilityLabel={label}
        style={[s.cell, { backgroundColor: colors[bg] }, selectedCell && { borderWidth: 2, borderColor: colors.text }]}
      >
        <Txt size={11} weight="700" color={fg} maxFontSizeMultiplier={1.2}>{text}</Txt>
      </Tap>
    )
  }

  const legend = [{ bg: colors.accent, label: strings.agenda.legendAll }, { bg: colors.cream, label: strings.agenda.legendCount }, { bg: colors.surfaceInset, label: strings.agenda.legendNone }]

  /** « Mes dispos »: one row per day, my ranges as chips (✕ removes), « + Ajouter » opens the sheet. */
  const myDays = () => (
    <Card padding={{ v: 2, h: 14 }} style={{ marginBottom: 14 }}>
      {DAYS.map(d => {
        const date = dayOf(week, d)
        const ranges = dayRanges(myIntervals, week, d)
        return (
          <View key={d} style={[s.dayRow, d < DAYS.length - 1 && s.separator]}>
            <View style={s.dayCol} accessible accessibilityLabel={formatLongDay(date)}>
              <Txt size={10} weight="600" color="textMuted" maxFontSizeMultiplier={1.2}>{formatWeekday(date)}</Txt>
              <Txt size={15} weight="700" maxFontSizeMultiplier={1.2}>{date.getDate()}</Txt>
            </View>
            <View style={s.chips}>
              {ranges.map(r => {
                const label = t(strings.agenda.range, { from: formatMinute(r[0]), to: formatMinute(r[1]) })
                return (
                  <View key={r[0]} style={s.chip}>
                    <Txt size={13} weight="600" color="onAccent">{label}</Txt>
                    <Tap
                      onPress={() => saveWeek(removeRange(myIntervals, week, d, r))}
                      accessibilityLabel={t(strings.agenda.remove, { range: label, day: formatLongDay(date) })}
                      hitSlop={4}
                      style={s.chipRemove}
                    >
                      <Txt size={13} weight="700" color="onAccentSoft">✕</Txt>
                    </Tap>
                  </View>
                )
              })}
              {ranges.length === 0 ? <Txt size={13} color="textMuted">{strings.agenda.notFree}</Txt> : null}
              <Tap
                onPress={() => setAdding({ day: d, from: DEFAULT_RANGE[0], to: DEFAULT_RANGE[1] })}
                accessibilityLabel={t(strings.agenda.addFor, { day: formatLongDay(date) })}
                style={s.add}
              >
                <Txt size={12} weight="700" color="accent">{strings.agenda.add}</Txt>
              </Tap>
            </View>
          </View>
        )
      })}
    </Card>
  )

  /** « Ajouter un créneau »: presets, then start and end to the quarter hour. */
  const addSheet = () => {
    const a = adding
    const invalid = !a || a.to <= a.from
    const set = (patch: Partial<NonNullable<Adding>>) => a && setAdding({ ...a, ...patch })
    const stepper = (label: string, key: 'from' | 'to') => {
      const v = a?.[key] ?? 0
      return (
        <View key={key} style={s.stepper}>
          <Txt size={11} weight="600" color="textMuted">{label}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Tap onPress={() => set({ [key]: clampMinute(v - STEP_MINUTES) })} accessibilityLabel={t(strings.agenda.earlier, { label })} style={s.stepBtn}>
              <Txt size={18} weight="700" color="accent">−</Txt>
            </Tap>
            <Txt size={20} weight="700" style={{ minWidth: 62, textAlign: 'center', fontVariant: ['tabular-nums'] }} accessibilityLiveRegion="polite">{formatMinute(v)}</Txt>
            <Tap onPress={() => set({ [key]: clampMinute(v + STEP_MINUTES) })} accessibilityLabel={t(strings.agenda.later, { label })} style={s.stepBtn}>
              <Txt size={18} weight="700" color="accent">+</Txt>
            </Tap>
          </View>
        </View>
      )
    }
    const preset = (r: Range, i: number) => {
      const hour = (m: number) => (m % 60 ? formatMinute(m) : `${m / 60} h`)
      return <Pill key={i} label={`${strings.agenda.slots[i]} · ${hour(r[0])}–${hour(r[1])}`} on={!!a && a.from === r[0] && a.to === r[1]} onPress={() => set({ from: r[0], to: r[1] })} size={12} />
    }
    return (
      <Sheet
        visible={!!a}
        title={a ? t(strings.agenda.sheetTitle, { day: formatLongDay(dayOf(week, a.day)) }) : ''}
        onClose={() => setAdding(null)}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{PRESETS.map(preset)}</View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {stepper(strings.agenda.start, 'from')}
          {stepper(strings.agenda.end, 'to')}
        </View>
        <Txt size={12} color="textMuted" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
          {invalid || !a ? strings.agenda.invalidRange : t(strings.agenda.rangeHint, { from: formatMinute(a.from), to: formatMinute(a.to), duration: formatDuration(a.to - a.from) })}
        </Txt>
        <PrimaryButton
          block
          label={strings.agenda.save}
          disabled={invalid}
          onPress={() => {
            if (!a || invalid) return
            saveWeek(addRange(myIntervals, week, a.day, [a.from, a.to]))
            setAdding(null)
          }}
        />
      </Sheet>
    )
  }

  const pickedPanel = () => {
    if (view !== 'friends' || !picked) return null
    const range = slotInterval(week, picked.day, picked.slot)
    const day = dayOf(week, picked.day)
    const rows = [
      { id: me.data?.id ?? 'me', name: strings.agenda.me, avatar: me.data?.avatar_url ?? null, free: isFree(myIntervals, range) },
      ...people.filter(f => selected.includes(f.id)).map(f => ({ id: f.id, name: f.display_name, avatar: f.avatar_url, free: isFree(friendIntervals[f.id] ?? [], range) })),
    ]
    return (
      <>
        <SectionLabel>{t(strings.agenda.selected, { day: `${formatWeekday(day)} ${formatDayMonth(day)}`, slot: strings.agenda.slots[picked.slot] })}</SectionLabel>
        <Card padding={{ v: 4, h: 14 }} style={{ marginBottom: 14 }}>
          {rows.map((p, i) => (
            <View key={p.id} style={[s.personRow, i < rows.length - 1 && s.separator]}>
              <Avatar uri={p.avatar} name={p.name} size={32} />
              <Txt size={14} weight="700" style={{ flex: 1 }} numberOfLines={1}>{p.name}</Txt>
              <StatusPill tone={p.free ? 'accepted' : 'declined'} label={p.free ? strings.status.available : strings.status.busy} />
            </View>
          ))}
        </Card>
        <PrimaryButton
          block
          label={strings.agenda.propose}
          onPress={() => router.push({ pathname: '/create', params: proposal(week, picked.day, picked.slot, friendIntervals, selected, myIntervals) })}
        />
      </>
    )
  }

  const body = () => {
    if (mine.isError) return <ErrorState onRetry={() => void mine.refetch()} />
    if (!friends.data || !mine.data) return <Loading />
    return (
      <Body>
        <CreamSegmented
          style={{ marginBottom: 18 }}
          padH={20}
          value={view}
          onChange={changeView}
          options={[{ value: 'me', label: strings.agenda.mine }, { value: 'friends', label: strings.agenda.friends }]}
        />

        {view === 'friends' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16, flexGrow: 0 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 2 }}>
            {people.map(f => {
              const on = selected.includes(f.id)
              return (
                <Tap
                  key={f.id}
                  onPress={() => toggleFriend(f.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={t(strings.agenda.friendToggle, { name: f.display_name, state: on ? strings.agenda.shown : strings.agenda.hidden })}
                  style={{ alignItems: 'center', gap: 5 }}
                >
                  <View style={[s.ring, { borderColor: on ? colors.accent : 'transparent', opacity: on ? 1 : 0.45 }]}>
                    <Avatar uri={f.avatar_url} name={f.display_name} size={44} />
                  </View>
                  <Txt size={11} weight="600" color={on ? 'text' : 'textMuted'}>{f.display_name}</Txt>
                </Tap>
              )
            })}
          </ScrollView>
        ) : null}

        <SectionLabel
          right={
            <View style={{ flexDirection: 'row' }}>
              <Tap onPress={() => shiftWeek(-1)} accessibilityLabel={strings.agenda.prevWeek} style={s.arrow}><Txt size={16} weight="700" color="accent">‹</Txt></Tap>
              <Tap onPress={() => shiftWeek(1)} accessibilityLabel={strings.agenda.nextWeek} style={s.arrow}><Txt size={16} weight="700" color="accent">›</Txt></Tap>
            </View>
          }
          style={{ marginBottom: 4 }}
        >
          {t(strings.agenda.week, { date: formatDayMonth(week) })}
        </SectionLabel>

        {view === 'me' ? myDays() : (
        <>
        <Card padding={{ v: 12, h: 10 }} style={{ gap: 5 }}>
          <View style={s.row}>
            <View style={s.labelCol} />
            {DAYS.map(d => (
              <View key={d} style={{ flex: 1, alignItems: 'center' }}>
                <Txt size={9} weight="600" color="textMuted" maxFontSizeMultiplier={1.2}>{formatWeekday(dayOf(week, d))}</Txt>
                <Txt size={13} weight="700" maxFontSizeMultiplier={1.2}>{dayOf(week, d).getDate()}</Txt>
              </View>
            ))}
          </View>
          {SLOT_INDEXES.map(slot => (
            <View key={slot} style={s.row}>
              <View style={s.labelCol}><Txt size={10} weight="600" color="textMuted" maxFontSizeMultiplier={1.2}>{strings.agenda.slots[slot]}</Txt></View>
              {DAYS.map(d => cell(d, slot))}
            </View>
          ))}
        </Card>

        <View style={s.legend}>
          {legend.map(l => (
            <View key={l.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={[s.swatch, { backgroundColor: l.bg }]} />
              <Txt size={10} weight="600" color="textMuted">{l.label}</Txt>
            </View>
          ))}
        </View>
        </>
        )}

        {view === 'me' ? (
          <View style={s.hint}><Txt size={12} color="textSecondary">{strings.agenda.hint}</Txt></View>
        ) : selected.length === 0 ? (
          <View style={s.hint}><Txt size={12} color="textSecondary">{strings.agenda.pickFriends}</Txt></View>
        ) : pickedPanel()}
      </Body>
    )
  }

  return (
    <Screen>
      <HomeHeader />
      {body()}
      {addSheet()}
    </Screen>
  )
}

const useStyles = createStyles(c => ({
  row: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  labelCol: { width: 44 },
  cell: { flex: 1, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  ring: { borderWidth: 2, borderRadius: 26, padding: 2, backgroundColor: c.bg },
  arrow: { minWidth: layout.minTouch, minHeight: layout.minTouch, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10, marginBottom: 22, marginHorizontal: 2 },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: c.inactive },
  hint: { backgroundColor: c.cream, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  dayRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 11 },
  dayCol: { width: 52, paddingTop: 5 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', minWidth: 0 },
  chip: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.accent, borderRadius: 12, paddingLeft: 11, paddingRight: 2, minHeight: 32 },
  chipRemove: { width: 30, height: 32, alignItems: 'center', justifyContent: 'center' },
  add: { backgroundColor: c.cream, borderRadius: 12, height: 32, paddingHorizontal: 12, justifyContent: 'center' },
  stepper: { flex: 1, backgroundColor: c.surfaceInset, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', gap: 4 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  separator: { borderBottomWidth: 1, borderBottomColor: c.surfaceInset },
}))
