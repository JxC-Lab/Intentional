import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

/**
 * A contact not on the app yet. Only the display name and the on-device hash are kept; the invitation
 * goes out through the native share sheet (§9), so the number is never needed after matching.
 */
export interface ExternalInvitee {
  name: string
  phoneHash: string
}

/** Invitations still to send after the hangout was created. */
export interface Outbox {
  hangoutId: string
  names: string[]
}

export interface HangoutDraft {
  category: string | null
  inviteeIds: string[]
  externals: ExternalInvitee[]
  startDay: Date
  endDay: Date
  startTime: string
  endTime: string
  place: string | null
  description: string
}

const tomorrow = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(0, 0, 0, 0)
  return d
}

export const emptyDraft = (): HangoutDraft => {
  const start = tomorrow()
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  return { category: null, inviteeIds: [], externals: [], startDay: start, endDay: end, startTime: '18:00', endTime: '20:00', place: null, description: '' }
}

interface Ctx {
  draft: HangoutDraft
  update: (patch: Partial<HangoutDraft>) => void
  reset: () => void
  outbox: Outbox | null
  setOutbox: (o: Outbox | null) => void
}
const DraftCtx = createContext<Ctx | null>(null)

/** Shares the "Nouveau hangout" form between the form and the invitee picker. */
export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState(emptyDraft)
  const [outbox, setOutbox] = useState<Outbox | null>(null)
  const value = useMemo<Ctx>(
    () => ({ draft, update: patch => setDraft(d => ({ ...d, ...patch })), reset: () => setDraft(emptyDraft()), outbox, setOutbox }),
    [draft, outbox],
  )
  return <DraftCtx.Provider value={value}>{children}</DraftCtx.Provider>
}

export function useDraft() {
  const ctx = useContext(DraftCtx)
  if (!ctx) throw new Error('useDraft must be used inside <DraftProvider>')
  return ctx
}
