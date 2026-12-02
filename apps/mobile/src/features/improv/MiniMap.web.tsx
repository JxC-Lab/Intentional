import type { LatLng } from '@/lib/geo'

/** react-native-maps has no web implementation; the web preview simply omits the map. */
export function MiniMap(_: { position: LatLng; label: string }) {
  return null
}
