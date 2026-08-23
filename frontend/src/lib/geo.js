import { FALLBACK_LATLNG } from './constants'

// Resolve current GPS position, falling back gracefully so the demo never hangs.
// Adds a tiny jitter to the fallback so repeated reports don't all dedup-merge.
export function getPosition() {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      return resolve(jitteredFallback())
    }
    const timer = setTimeout(() => resolve(jitteredFallback()), 4000)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer)
        resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      },
      () => {
        clearTimeout(timer)
        resolve(jitteredFallback())
      },
      { enableHighAccuracy: true, timeout: 4000 },
    )
  })
}

// Reverse-geocode a GPS fix to a human place name via OSM Nominatim (free, no key).
export async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&lat=${lat}&lon=${lng}`,
      { headers: { 'Accept-Language': 'en' } })
    const d = await r.json()
    const a = d.address || {}
    const area = a.suburb || a.neighbourhood || a.city_district || a.county || ''
    const city = a.city || a.town || a.municipality || a.state_district || a.state || ''
    return { area, city, display: [area, city].filter(Boolean).join(', ') || d.display_name || 'your area' }
  } catch {
    return { area: '', city: '', display: 'your area' }
  }
}

function jitteredFallback() {
  return {
    lat: FALLBACK_LATLNG[0] + (Math.random() - 0.5) * 0.02,
    lng: FALLBACK_LATLNG[1] + (Math.random() - 0.5) * 0.02,
  }
}
