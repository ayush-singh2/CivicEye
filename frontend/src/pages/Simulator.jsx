// Full-screen 3D DASHCAM DRIVING SIMULATOR (first-person driver view).
// Drive through a 3D dusk city with WASD/arrows; the dashcam AI boxes civic
// hazards on the road ahead and auto-files real complaints.
import { useState, useRef, useCallback } from 'react'
import { Canvas } from '@react-three/fiber'
import { Link } from 'react-router-dom'
import * as THREE from 'three'
import { Gauge, Camera, TriangleAlert, Trash2, Lightbulb, ArrowLeft, Zap, Info } from 'lucide-react'
import DrivingScene from '../three/DrivingScene.jsx'
import { fileComplaint } from '../api'
import { DEMO_CAPTURE, catMeta } from '../lib/constants'

const HAZ_ICON = { pothole: TriangleAlert, garbage: Trash2, streetlight: Lightbulb }

export default function Simulator() {
  const [speed, setSpeed] = useState(0)
  const [filed, setFiled] = useState([])
  const [toasts, setToasts] = useState([])
  const [flash, setFlash] = useState(0)
  const [started, setStarted] = useState(false)
  const tid = useRef(0)

  const onFrame = useCallback(({ speed }) => setSpeed(speed * 3.2), [])

  // Each detected hazard files a real complaint INTO the demo Ward Officer's
  // jurisdiction, so it flows live: ward queue → assign → field → resolved.
  const onDetect = useCallback(async (type) => {
    setFlash((f) => f + 1)
    const meta = catMeta(type)
    const conf = (0.88 + Math.random() * 0.1).toFixed(2)
    const id = ++tid.current
    setToasts((t) => [...t, { id, msg: `AI detected ${meta.label} · ${conf} — auto-filing…`, cat: type }])
    try {
      const res = await fileComplaint({
        category: type,
        severity: ['low', 'med', 'high'][Math.floor(Math.random() * 3)],
        lat: DEMO_CAPTURE.lat + (Math.random() - 0.5) * 0.008,
        lng: DEMO_CAPTURE.lng + (Math.random() - 0.5) * 0.008,
        source: 'dashcam',
      })
      setFiled((f) => [{ ...res, cat: type }, ...f].slice(0, 40))
      setToasts((t) => t.map((x) => x.id === id
        ? { ...x, msg: res.merged ? `Confirmed by ${res.confirm_count} citizens` : `Auto-filed ${res.tracking_id} — zero taps` } : x))
    } catch {
      setToasts((t) => t.map((x) => x.id === id ? { ...x, msg: 'File failed (offline?)' } : x))
    }
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
  }, [])

  return (
    <div className="sim-root">
      <Canvas
        shadows
        camera={{ fov: 72, near: 0.1, far: 300, position: [0, 1.55, 0] }}
        onCreated={({ scene, gl }) => {
          scene.background = new THREE.Color('#0a0f1a')
          scene.fog = new THREE.Fog('#0a0f1a', 30, 130)
          gl.setClearColor('#0a0f1a')
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <DrivingScene onDetect={onDetect} onFrame={onFrame} paused={!started} />
      </Canvas>

      {/* cockpit / windshield frame */}
      <div className="cockpit" />
      <div key={flash} className="detect-flash" />

      {/* top-left title + back */}
      <div className="hud tl">
        <div className="panel" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Link to="/" className="btn ghost sm"><ArrowLeft size={15} /></Link>
          <div>
            <div className="row" style={{ gap: 7, fontWeight: 700 }}><Camera size={16} style={{ color: 'var(--brand)' }} /> Dashcam AI · LIVE</div>
            <div className="muted tiny">First-person passive civic detection</div>
          </div>
        </div>
      </div>

      {/* top-right filed counter */}
      <div className="hud tr">
        <div className="panel center">
          <div className="muted tiny">Auto-filed</div>
          <div className="mono" style={{ fontSize: 30, fontWeight: 700, color: 'var(--brand)' }}>{filed.length}</div>
          <div className="muted tiny">this trip</div>
        </div>
      </div>

      {/* bottom-left speedometer + keys */}
      <div className="hud bl">
        <div className="panel">
          <div className="speedo"><Gauge size={18} style={{ color: 'var(--muted)', alignSelf: 'center' }} />
            <span className="v">{Math.round(Math.max(0, speed))}</span><span className="u">km/h</span></div>
          <div className="row" style={{ gap: 6, marginTop: 10 }}>
            <span className="sim-key">W</span><span className="sim-key">A</span>
            <span className="sim-key">S</span><span className="sim-key">D</span>
            <span className="muted tiny">/ arrows to drive</span>
          </div>
        </div>
      </div>

      {/* live feed bottom-right */}
      {filed.length > 0 && (
        <div className="hud" style={{ bottom: 20, right: 16, maxWidth: 250 }}>
          <div className="panel" style={{ maxHeight: 210, overflow: 'auto' }}>
            <div className="card-title" style={{ marginBottom: 8 }}><Zap size={14} /> Live auto-file feed</div>
            {filed.slice(0, 6).map((c, i) => {
              const M = HAZ_ICON[c.cat] || TriangleAlert
              return (
                <div key={i} className="row" style={{ gap: 8, padding: '4px 0', fontSize: 12.5 }}>
                  <M size={14} style={{ color: catMeta(c.cat).color }} />
                  <span className="mono">{c.tracking_id || 'merged'}</span>
                  <span className="muted" style={{ marginLeft: 'auto' }}>{c.merged ? `×${c.confirm_count}` : 'new'}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* start overlay */}
      {!started && (
        <div className="sim-start">
          <div className="panel center" style={{ maxWidth: 380 }}>
            <div className="icon-chip" style={{ margin: '0 auto 14px', width: 54, height: 54, background: 'rgba(34,197,94,.15)' }}><Camera size={26} /></div>
            <h2 style={{ fontSize: 20 }}>Dashcam Simulator</h2>
            <p className="muted small" style={{ margin: '8px 0 16px' }}>
              Drive through the city in first-person. When the dashcam AI spots a pothole, garbage pile
              or broken streetlight, it auto-files a complaint — zero taps.
            </p>
            <div className="row" style={{ justifyContent: 'center', gap: 6, marginBottom: 16 }}>
              <span className="sim-key">W</span><span className="sim-key">A</span><span className="sim-key">S</span><span className="sim-key">D</span>
              <span className="muted tiny">or arrow keys</span>
            </div>
            <button className="btn lg block" onClick={() => setStarted(true)}>Start driving</button>
            <div className="row muted tiny" style={{ justifyContent: 'center', gap: 5, marginTop: 10 }}><Info size={12} /> AI detection runs in demo mode</div>
          </div>
        </div>
      )}

      {/* toasts */}
      <div className="toast-wrap">
        {toasts.map((t) => {
          const M = HAZ_ICON[t.cat] || Camera
          return <div key={t.id} className="toast"><M size={16} style={{ color: catMeta(t.cat).color }} />{t.msg}</div>
        })}
      </div>
    </div>
  )
}
