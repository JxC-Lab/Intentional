import * as Location from 'expo-location'
import { useEffect, useState } from 'react'
import { LILLE_GRAND_PLACE, type LatLng } from '@/lib/geo'

/** Last known position if location was already granted; never prompts. Defaults to Lille. */
export function useNearby(): LatLng {
  const [pos, setPos] = useState(LILLE_GRAND_PLACE)
  useEffect(() => {
    void Location.getForegroundPermissionsAsync().then(async p => {
      if (!p.granted) return
      const last = await Location.getLastKnownPositionAsync()
      if (last) setPos({ lat: last.coords.latitude, lng: last.coords.longitude })
    }).catch(() => {})
  }, [])
  return pos
}
