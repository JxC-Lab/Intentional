import * as Location from 'expo-location'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, isMockApi } from '@/api'
import type { LocationShare, LocationUpdate } from '@/api/types'
import { LILLE_GRAND_PLACE, type LatLng } from '@/lib/geo'

/** §8.2: send the position every 10–30 s, or on moves of more than 50 m. */
const SEND_EVERY_MS = 15_000
const SEND_EVERY_M = 50

export type Place = { position: LatLng; name: string | null; area: string | null }

/** Demo mode only: where to stand when the device refuses location (the mockup's Brasserie du Nord). */
const DEMO_PLACE: Place = { position: LILLE_GRAND_PLACE, name: 'Brasserie du Nord', area: 'Lille, Grand-Place' }

/** Foreground location only ("pendant l'utilisation", §8.6). */
export function useCurrentPlace() {
  const [state, setState] = useState<{ status: 'loading' | 'denied' | 'ready'; place?: Place }>({ status: 'loading' })
  useEffect(() => {
    let cancelled = false
    void (async () => {
      const perm = await Location.requestForegroundPermissionsAsync()
      if (!perm.granted) return !cancelled && setState(isMockApi ? { status: 'ready', place: DEMO_PLACE } : { status: 'denied' })
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      const position = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      const [addr] = await Location.reverseGeocodeAsync({ latitude: position.lat, longitude: position.lng }).catch(() => [])
      if (cancelled) return
      setState({
        status: 'ready',
        place: { position, name: addr?.name ?? addr?.street ?? null, area: [addr?.city, addr?.district].filter(Boolean).join(', ') || null },
      })
    })().catch(() => !cancelled && setState(isMockApi ? { status: 'ready', place: DEMO_PLACE } : { status: 'denied' }))
    return () => {
      cancelled = true
    }
  }, [])
  return state
}

/**
 * L4 share lifecycle: `POST /location/shares` → WebSocket stream → `DELETE /location/shares/{id}`.
 * Nothing is kept locally once the share stops.
 */
export function useLocationShare() {
  const [share, setShare] = useState<LocationShare | null>(null)
  const [update, setUpdate] = useState<LocationUpdate | null>(null)
  const [busy, setBusy] = useState(false)
  const socket = useRef<ReturnType<typeof api.connectLocation> | null>(null)
  const watcher = useRef<Location.LocationSubscription | null>(null)

  const teardown = useCallback(() => {
    watcher.current?.remove()
    watcher.current = null
    socket.current?.close()
    socket.current = null
  }, [])

  const start = useCallback(async (recipientIds: string[], durationMin: number, initial: LatLng) => {
    setBusy(true)
    try {
      const created = await api.startLocationShare({ recipient_ids: recipientIds, duration_min: durationMin })
      setShare(created)
      socket.current = api.connectLocation({ onUpdate: setUpdate })
      socket.current.send(initial)
      watcher.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: SEND_EVERY_MS, distanceInterval: SEND_EVERY_M },
        pos => socket.current?.send({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? undefined }),
      ).catch(() => null)
    } finally {
      setBusy(false)
    }
  }, [])

  const stop = useCallback(async () => {
    if (!share) return
    teardown()
    setShare(null)
    setUpdate(null)
    await api.stopLocationShare(share.id).catch(() => {})
  }, [share, teardown])

  // Stop streaming when the share expires or the screen goes away.
  useEffect(() => {
    if (!share) return
    const ms = new Date(share.expires_at).getTime() - Date.now()
    const timer = setTimeout(() => void stop(), Math.max(0, ms))
    return () => clearTimeout(timer)
  }, [share, stop])
  useEffect(() => teardown, [teardown])

  return { share, update, busy, start, stop }
}
