// Imperative driving engine for the CivicEye dashcam simulator.
// Rendered as a child of <MapContainer>; returns null. Runs a requestAnimationFrame
// game loop that moves a car marker over the real map via keyboard, follows it
// with the camera, and fires proximity detection on hazards — all WITHOUT React
// re-renders in the hot path (refs + imperative Leaflet API). See PRD research.
import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'

const M_PER_DEG_LAT = 111_320
const mPerDegLng = (lat) => 111_320 * Math.cos((lat * Math.PI) / 180)

// physics (metric, real-world-ish)
const ACCEL = 34
const BRAKE = 70
const MAX_SPEED = 22 // m/s (~80 km/h)
const REVERSE_MAX = 7
const FRICTION = 7
const TURN_RATE = 2.7 // rad/s

const DETECT_RADIUS = 45 // m
const REARM_RADIUS = 90

const CAR_SVG = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`

const HAZARD_META = {
  pothole: { color: '#ef4444', emoji: '' },
  garbage: { color: '#f59e0b', emoji: '' },
  streetlight: { color: '#38bdf8', emoji: '' },
}

export default function DriveController({ start, hazards, onDetect, onFrame }) {
  const map = useMap()
  const keys = useRef({})
  const state = useRef({ lat: start[0], lng: start[1], heading: 0, speed: 0 })
  const carRef = useRef(null)
  const radiusRef = useRef(null)
  const trailRef = useRef(null)
  const trailPts = useRef([])
  const hazardMarkers = useRef([])
  const raf = useRef(null)
  const last = useRef(performance.now())
  const hudT = useRef(0)

  useEffect(() => {
    // game-feel: disable Leaflet's own interactions
    map.dragging.disable()
    map.scrollWheelZoom.disable()
    map.doubleClickZoom.disable()
    map.boxZoom.disable()
    map.keyboard.disable()
    if (map.tap) map.tap.disable()

    // car marker (inner element gets the rotation; outer is owned by Leaflet)
    const carIcon = L.divIcon({
      className: 'car-marker',
      html: `<div class="car-inner">${CAR_SVG}</div>`,
      iconSize: [42, 42],
      iconAnchor: [21, 21],
    })
    const car = L.marker(start, { icon: carIcon, interactive: false, zIndexOffset: 1000 }).addTo(map)
    carRef.current = car

    const radius = L.circle(start, {
      radius: DETECT_RADIUS, color: '#22c55e', weight: 1,
      fillColor: '#22c55e', fillOpacity: 0.08, interactive: false,
    }).addTo(map)
    radiusRef.current = radius

    const trail = L.polyline([], { color: '#22c55e', weight: 3, opacity: 0.5 }).addTo(map)
    trailRef.current = trail

    // hazard markers (created once, mutated)
    hazardMarkers.current = hazards.map((h) => {
      const meta = HAZARD_META[h.category]
      const icon = L.divIcon({
        className: 'car-marker',
        html: `<div class="hazard-inner" style="background:${meta.color}22;border:2px solid ${meta.color}">
          <span style="width:9px;height:9px;border-radius:50%;background:${meta.color};display:block"></span></div>`,
        iconSize: [30, 30], iconAnchor: [15, 15],
      })
      const m = L.marker([h.lat, h.lng], { icon, interactive: false }).addTo(map)
      return { ...h, marker: m, latlng: L.latLng(h.lat, h.lng), detected: false }
    })

    const down = (e) => {
      const k = e.key.toLowerCase()
      keys.current[k] = true
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault()
    }
    const up = (e) => { keys.current[e.key.toLowerCase()] = false }
    const refocus = () => { last.current = performance.now() }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('focus', refocus)

    const loop = (now) => {
      const dt = Math.min((now - last.current) / 1000, 0.05)
      last.current = now
      const s = state.current
      const k = keys.current

      const gas = k['arrowup'] || k['w']
      const rev = k['arrowdown'] || k['s']
      const left = k['arrowleft'] || k['a']
      const right = k['arrowright'] || k['d']

      if (gas) s.speed += ACCEL * dt
      else if (rev) s.speed -= BRAKE * dt
      else {
        const f = FRICTION * dt
        s.speed = s.speed > 0 ? Math.max(0, s.speed - f) : Math.min(0, s.speed + f)
      }
      s.speed = Math.max(-REVERSE_MAX, Math.min(MAX_SPEED, s.speed))

      if ((left || right) && Math.abs(s.speed) > 0.2) {
        const steer = right ? 1 : -1
        s.heading += steer * TURN_RATE * dt * Math.min(1, Math.abs(s.speed) / 4) * Math.sign(s.speed)
      }

      const dist = s.speed * dt
      s.lat += (Math.cos(s.heading) * dist) / M_PER_DEG_LAT
      s.lng += (Math.sin(s.heading) * dist) / mPerDegLng(s.lat)

      const ll = [s.lat, s.lng]
      car.setLatLng(ll)
      const inner = car.getElement()?.firstElementChild
      if (inner) inner.style.transform = `rotate(${(s.heading * 180) / Math.PI}deg)`
      radius.setLatLng(ll)

      // trail (capped)
      trailPts.current.push(ll)
      if (trailPts.current.length > 220) trailPts.current.shift()
      trail.setLatLngs(trailPts.current)

      map.setView(ll, map.getZoom(), { animate: false })

      // proximity detection
      const carLL = L.latLng(s.lat, s.lng)
      for (const h of hazardMarkers.current) {
        const d = carLL.distanceTo(h.latlng)
        if (!h.detected && d <= DETECT_RADIUS) {
          h.detected = true
          // dim the hazard
          const el = h.marker.getElement()?.firstElementChild
          if (el) el.style.opacity = '0.35'
          onDetect?.(h)
        } else if (h.detected && d > REARM_RADIUS) {
          h.detected = false
        }
      }

      // throttle HUD to ~12fps
      if (now - hudT.current > 80) {
        hudT.current = now
        onFrame?.({ speed: s.speed, heading: s.heading })
      }
      raf.current = requestAnimationFrame(loop)
    }
    raf.current = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf.current)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('focus', refocus)
      car.remove(); radius.remove(); trail.remove()
      hazardMarkers.current.forEach((h) => h.marker.remove())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map])

  return null
}
