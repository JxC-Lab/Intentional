export interface LatLng {
  lat: number
  lng: number
}

const EARTH_RADIUS_M = 6_371_000
const rad = (deg: number) => (deg * Math.PI) / 180

/** Great-circle distance in metres. */
export function haversine(a: LatLng, b: LatLng) {
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

/** §8.4: displayed distances are rounded to 100 m (computed server-side; the mock mirrors it). */
export const roundTo100 = (m: number) => Math.max(100, Math.round(m / 100) * 100)

export const LILLE_GRAND_PLACE: LatLng = { lat: 50.6366, lng: 3.0635 }
