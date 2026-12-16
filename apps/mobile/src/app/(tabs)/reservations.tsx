import { EmptyState, Screen } from '@/components/ui'
import { HomeHeader } from '@/features/nav/HomeHeader'
import { strings } from '@/i18n'

/** Partner restaurant bookings — not in API v1 yet; empty state from the mockups. */
export default function Reservations() {
  return (
    <Screen>
      <HomeHeader />
      <EmptyState>{strings.reservations.empty}</EmptyState>
    </Screen>
  )
}
