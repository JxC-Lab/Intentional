import { EmptyState, Screen, Title, TopBar } from '@/components/ui'
import { strings } from '@/i18n'

/** Partner restaurant bookings — not in API v1 yet; empty state from the mockups. */
export default function Reservations() {
  return (
    <Screen>
      <TopBar><Title>{strings.reservations.title}</Title></TopBar>
      <EmptyState>{strings.reservations.empty}</EmptyState>
    </Screen>
  )
}
