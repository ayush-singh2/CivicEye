// 3D first-person driving scene for the CivicEye dashcam simulator.
// Dusk city street; drive with WASD/arrows. Buildings, streetlights and road
// decor recycle for an endless drive. Civic hazards (potholes / garbage /
// broken streetlights) sit on the road; when one enters the dashcam's range an
// AI bounding box appears (drei <Html>) and the parent auto-files a complaint.
//
// Performance: the whole drive loop runs in useFrame on refs — NO React state
// in the hot path. React state only flips when a hazard is detected/recycled.
import { useRef, useMemo, useState, useCallback, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

// ---- tuning ---------------------------------------------------------------
const ROAD_W = 9
const LANE_HALF = 3.1 // car x clamp
const EYE_H = 1.55
const ACCEL = 22
const BRAKE = 42
const MAX_SPEED = 34 // units/s (~feels ~90 km/h)
const FRICTION = 10
const STRAFE = 6 // lateral m/s
const AHEAD = 230 // respawn distance (hazards spaced far apart)
const HAZ_SPACING = 46 // metres between hazards
const DETECT_NEAR = 8
const DETECT_FAR = 30
const HAZ_TYPES = ['pothole', 'garbage', 'streetlight']
const HAZ_COLOR = { pothole: '#ef4444', garbage: '#f59e0b', streetlight: '#38bdf8' }
const HAZ_LABEL = { pothole: 'Pothole', garbage: 'Garbage', streetlight: 'Streetlight fault' }

// procedural lit-window texture for buildings (night glow)
function useWindowTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64; c.height = 128
    const x = c.getContext('2d')
    x.fillStyle = '#0b1018'; x.fillRect(0, 0, 64, 128)
    for (let r = 0; r < 16; r++) {
      for (let col = 0; col < 6; col++) {
        const lit = Math.random() > 0.45
        x.fillStyle = lit ? (Math.random() > 0.5 ? '#ffd27f' : '#bcd3ff') : '#141c2b'
        x.globalAlpha = lit ? 0.85 : 1
        x.fillRect(col * 10 + 3, r * 8 + 2, 6, 5)
      }
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    return t
  }, [])
}

// procedural asphalt texture (noise + faint cracks) for a real road surface
function useAsphaltTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const x = c.getContext('2d')
    x.fillStyle = '#23262d'; x.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 2600; i++) {
      const g = 20 + Math.floor(Math.random() * 40)
      x.fillStyle = `rgb(${g},${g},${g + 3})`
      x.fillRect(Math.random() * 128, Math.random() * 128, 1.4, 1.4)
    }
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1
    for (let i = 0; i < 6; i++) {
      x.beginPath(); x.moveTo(Math.random() * 128, 0)
      x.bezierCurveTo(Math.random() * 128, 40, Math.random() * 128, 90, Math.random() * 128, 128)
      x.stroke()
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 260)
    return t
  }, [])
}

// ---- hazard 3D meshes -----------------------------------------------------
function HazardMesh({ type }) {
  if (type === 'pothole') {
    // Cracks radiating out so the damage reads clearly from a distance.
    const cracks = [0.5, 1.7, 2.6, 4.0, 5.3]
    return (
      <group>
        {/* broken lighter rim (raised, catches light) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <ringGeometry args={[1.35, 1.75, 28]} />
          <meshStandardMaterial color="#4a4d52" roughness={1} />
        </mesh>
        {/* main dark cavity */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <circleGeometry args={[1.4, 28]} />
          <meshStandardMaterial color="#0b0b0d" roughness={1} />
        </mesh>
        {/* deep centre */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <circleGeometry args={[0.85, 24]} />
          <meshStandardMaterial color="#000000" roughness={1} />
        </mesh>
        {/* irregular broken chunks on the rim */}
        {[0, 1.2, 2.5, 3.6, 4.8].map((a, i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}
            position={[Math.cos(a) * 1.45, 0.045, Math.sin(a) * 1.45]}>
            <circleGeometry args={[0.3 + (i % 3) * 0.08, 8]} />
            <meshStandardMaterial color="#17181b" roughness={1} />
          </mesh>
        ))}
        {/* crack lines */}
        {cracks.map((a, i) => (
          <mesh key={`c${i}`} rotation={[-Math.PI / 2, 0, a]}
            position={[Math.cos(a) * 2.1, 0.041, Math.sin(a) * 2.1]}>
            <planeGeometry args={[1.6, 0.09]} />
            <meshStandardMaterial color="#0e0e10" roughness={1} />
          </mesh>
        ))}
      </group>
    )
  }
  if (type === 'garbage') {
    const bags = [
      [0, 0.4, 0, 0.5, '#3f6b3a'], [0.6, 0.34, 0.35, 0.42, '#2f2f2f'],
      [-0.5, 0.36, 0.25, 0.45, '#5a5a2a'], [0.25, 0.3, -0.5, 0.38, '#6a3a2a'],
      [-0.3, 0.28, -0.3, 0.34, '#444'], [0.15, 0.62, 0.05, 0.36, '#4a7b45'],
    ]
    return (
      <group>
        {bags.map(([x, y, z, r, col], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <sphereGeometry args={[r, 8, 6]} />
            <meshStandardMaterial color={col} roughness={0.95} />
          </mesh>
        ))}
        {/* scattered litter */}
        {[[1.1, 0.5], [-1.0, -0.6], [0.8, -1.0]].map(([x, z], i) => (
          <mesh key={`l${i}`} rotation={[-Math.PI / 2, 0, i]} position={[x, 0.03, z]}>
            <planeGeometry args={[0.4, 0.3]} />
            <meshStandardMaterial color={['#8a8a6a', '#7a5a4a', '#6a6a6a'][i]} roughness={1} />
          </mesh>
        ))}
      </group>
    )
  }
  // streetlight fault: a pole with a dark/flickering lamp
  return (
    <group>
      <mesh position={[0, 3, 0]}><cylinderGeometry args={[0.08, 0.1, 6, 8]} /><meshStandardMaterial color="#2a3242" /></mesh>
      <mesh position={[0.7, 5.9, 0]}><boxGeometry args={[1.6, 0.15, 0.4]} /><meshStandardMaterial color="#2a3242" /></mesh>
      <mesh position={[1.4, 5.8, 0]}><boxGeometry args={[0.5, 0.25, 0.4]} /><meshStandardMaterial color="#3a2a1a" emissive="#3a1a00" emissiveIntensity={0.4} /></mesh>
    </group>
  )
}

export default function DrivingScene({ onDetect, onFrame, paused }) {
  const { camera } = useThree()
  const windows = useWindowTexture()
  const asphalt = useAsphaltTexture()

  const keys = useRef({})
  const car = useRef({ z: 0, x: 0, speed: 0 })

  // pools (positions live in refs; recycled each frame)
  const dashRefs = useRef([])
  const buildingRefs = useRef([])
  const lampRefs = useRef([])
  const hazardGroupRefs = useRef([])

  // building metadata (static per slot)
  const buildings = useMemo(() => {
    const arr = []
    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const h = 8 + Math.random() * 26
      const w = 5 + Math.random() * 4
      arr.push({
        side, h, w, d: 5 + Math.random() * 4,
        x: side * (ROAD_W / 2 + 4 + Math.random() * 3),
        z0: (i >> 1) * 14 + (side > 0 ? 7 : 0),
        tint: new THREE.Color().setHSL(0.6, 0.15, 0.14 + Math.random() * 0.06),
      })
    }
    return arr
  }, [])
  const dashes = useMemo(() => Array.from({ length: 30 }, (_, i) => ({ z0: i * 8 })), [])
  const lamps = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ side: i % 2 === 0 ? -1 : 1, z0: (i >> 1) * 26 })), [])

  // hazards: fixed type per slot, recycled position; detection state in React
  const hazardSlots = useMemo(
    () => Array.from({ length: 7 }, (_, i) => ({
      id: i, type: HAZ_TYPES[i % 3],
      z: 55 + i * HAZ_SPACING + Math.random() * 12,
      x: (Math.random() - 0.5) * (ROAD_W - 3.5),
    })),
    []
  )
  const hazardState = useRef(hazardSlots.map((h) => ({ ...h, detected: false, filed: false })))
  const [detections, setDetections] = useState({}) // id -> {conf}

  // keyboard
  useEffect(() => {
    const dn = (e) => { const k = e.key.toLowerCase(); keys.current[k] = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault() }
    const up = (e) => { keys.current[e.key.toLowerCase()] = false }
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up) }
  }, [])

  const fire = useCallback((slot) => {
    const conf = (0.88 + Math.random() * 0.11).toFixed(2)
    setDetections((d) => ({ ...d, [slot.id]: { conf } }))
    onDetect?.(slot.type)
  }, [onDetect])

  const clear = useCallback((id) => {
    setDetections((d) => { if (!(id in d)) return d; const n = { ...d }; delete n[id]; return n })
  }, [])

  let hudT = 0
  useFrame((state, dtRaw) => {
    if (paused) return
    const dt = Math.min(dtRaw, 0.05)
    const c = car.current
    const k = keys.current
    const gas = k['arrowup'] || k['w']
    const rev = k['arrowdown'] || k['s']
    const left = k['arrowleft'] || k['a']
    const right = k['arrowright'] || k['d']

    if (gas) c.speed += ACCEL * dt
    else if (rev) c.speed -= BRAKE * dt
    else { const f = FRICTION * dt; c.speed = c.speed > 0 ? Math.max(0, c.speed - f) : Math.min(0, c.speed + f) }
    c.speed = Math.max(-8, Math.min(MAX_SPEED, c.speed))
    c.z += c.speed * dt

    if (left) c.x -= STRAFE * dt * (0.4 + Math.min(1, Math.abs(c.speed) / 10))
    if (right) c.x += STRAFE * dt * (0.4 + Math.min(1, Math.abs(c.speed) / 10))
    c.x = Math.max(-LANE_HALF, Math.min(LANE_HALF, c.x))

    // camera: eye behind the windshield, looking forward (+Z)
    camera.position.set(c.x, EYE_H, c.z)
    camera.lookAt(c.x * 0.4, EYE_H - 0.25, c.z + 20)

    // recycle road dashes
    const dashSpan = dashes.length * 8
    dashes.forEach((d, i) => {
      const m = dashRefs.current[i]; if (!m) return
      let z = d.z0
      while (z < c.z - 8) z += dashSpan
      m.position.set(0, 0.03, z); d.z0 = z
    })
    // recycle buildings
    const bSpan = 20 * 14
    buildings.forEach((b, i) => {
      const m = buildingRefs.current[i]; if (!m) return
      let z = b.z0
      while (z < c.z - 20) z += bSpan
      m.position.set(b.x, b.h / 2, z); b.z0 = z
    })
    // recycle lamps
    const lSpan = 8 * 26
    lamps.forEach((l, i) => {
      const m = lampRefs.current[i]; if (!m) return
      let z = l.z0
      while (z < c.z - 20) z += lSpan
      m.position.set(l.side * (ROAD_W / 2 + 0.6), 0, z); l.z0 = z
    })

    // hazards: detect + recycle
    hazardState.current.forEach((h) => {
      const g = hazardGroupRefs.current[h.id]; if (!g) return
      const rel = h.z - c.z
      g.position.set(h.x, 0, h.z)
      if (!h.detected && rel > DETECT_NEAR && rel < DETECT_FAR && Math.abs(h.x - c.x) < ROAD_W) {
        h.detected = true; h.filed = true; fire(h)
      }
      if (rel < -8) {
        // recycle ahead
        h.z = c.z + AHEAD + Math.random() * 30
        h.x = (Math.random() - 0.5) * (ROAD_W - 3)
        if (h.detected) { h.detected = false; clear(h.id) }
      }
    })

    if (state.clock.elapsedTime - hudT > 0.08) {
      hudT = state.clock.elapsedTime
      onFrame?.({ speed: Math.max(0, c.speed) })
    }
  })

  return (
    <>
      {/* dusk sky + fog set on the page's Canvas; here: lights */}
      <hemisphereLight args={['#33507a', '#0a0f18', 0.7]} />
      <directionalLight position={[20, 40, -10]} intensity={0.5} color="#ffd9a8" />
      <ambientLight intensity={0.25} />

      {/* ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[600, 4000]} />
        <meshStandardMaterial color="#10151f" roughness={1} />
      </mesh>
      {/* road (textured asphalt) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[ROAD_W, 4000]} />
        <meshStandardMaterial map={asphalt} color="#40454d" roughness={0.95} />
      </mesh>
      {/* edge lane lines */}
      {[-1, 1].map((s) => (
        <mesh key={`e${s}`} rotation={[-Math.PI / 2, 0, 0]} position={[s * (ROAD_W / 2 - 0.5), 0.02, 0]}>
          <planeGeometry args={[0.16, 4000]} />
          <meshStandardMaterial color="#c8ccd0" emissive="#2a2c30" emissiveIntensity={0.3} />
        </mesh>
      ))}
      {/* curbs */}
      {[-1, 1].map((s) => (
        <mesh key={`cu${s}`} position={[s * (ROAD_W / 2 + 0.15), 0.12, 0]}>
          <boxGeometry args={[0.3, 0.24, 4000]} />
          <meshStandardMaterial color="#3a4150" roughness={1} />
        </mesh>
      ))}
      {/* sidewalks */}
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[s * (ROAD_W / 2 + 1.8), 0.06, 0]}>
          <planeGeometry args={[3, 4000]} />
          <meshStandardMaterial color="#2b3140" roughness={1} />
        </mesh>
      ))}

      {/* center lane dashes */}
      {dashes.map((d, i) => (
        <mesh key={i} ref={(el) => (dashRefs.current[i] = el)} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.25, 3]} />
          <meshStandardMaterial color="#e8c14a" emissive="#5a4a10" emissiveIntensity={0.4} />
        </mesh>
      ))}

      {/* buildings */}
      {buildings.map((b, i) => (
        <mesh key={i} ref={(el) => (buildingRefs.current[i] = el)} castShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={b.tint} emissive="#ffffff" emissiveMap={windows} emissiveIntensity={0.9} roughness={0.85} />
        </mesh>
      ))}

      {/* street lamps (working — warm pools of light) */}
      {lamps.map((l, i) => (
        <group key={i} ref={(el) => (lampRefs.current[i] = el)}>
          <mesh position={[0, 3, 0]}><cylinderGeometry args={[0.07, 0.09, 6, 6]} /><meshStandardMaterial color="#2a3242" /></mesh>
          <mesh position={[l.side * -0.7, 5.9, 0]}><boxGeometry args={[1.5, 0.12, 0.35]} /><meshStandardMaterial color="#2a3242" /></mesh>
          <mesh position={[l.side * -1.3, 5.8, 0]}>
            <boxGeometry args={[0.5, 0.2, 0.35]} />
            <meshStandardMaterial color="#fff2c2" emissive="#ffcf6b" emissiveIntensity={2.2} />
          </mesh>
          <pointLight position={[l.side * -1.3, 5.6, 0]} distance={16} intensity={7} color="#ffd98a" />
        </group>
      ))}

      {/* hazards */}
      {hazardState.current.map((h) => (
        <group key={h.id} ref={(el) => (hazardGroupRefs.current[h.id] = el)}>
          <HazardMesh type={h.type} />
          {detections[h.id] && (
            <Html position={[0, h.type === 'streetlight' ? 5.8 : 0.6, 0]} center distanceFactor={18} zIndexRange={[100, 0]}>
              <div className="det3d" style={{ '--c': HAZ_COLOR[h.type] }}>
                <span className="det3d-b tl" /><span className="det3d-b tr" />
                <span className="det3d-b bl" /><span className="det3d-b br" />
                <span className="det3d-label">{HAZ_LABEL[h.type]} {detections[h.id].conf}</span>
              </div>
            </Html>
          )}
        </group>
      ))}
    </>
  )
}
