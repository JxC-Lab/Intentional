import MapView, { Marker } from 'react-native-maps'
import { useTheme } from '@/design-system'
import type { LatLng } from '@/lib/geo'

/** Map of my shared position (Apple Maps on iOS, Google Maps on Android — §4). */
export function MiniMap({ position, label }: { position: LatLng; label: string }) {
  const { colors, dark } = useTheme()
  return (
    <MapView
      style={{ height: 150, borderRadius: 22 }}
      region={{ latitude: position.lat, longitude: position.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
      userInterfaceStyle={dark ? 'dark' : 'light'}
      scrollEnabled={false}
      zoomEnabled={false}
      accessibilityLabel={label}
    >
      <Marker coordinate={{ latitude: position.lat, longitude: position.lng }} pinColor={colors.accent} title={label} />
    </MapView>
  )
}
