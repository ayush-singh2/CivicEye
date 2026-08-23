// MUNICIPALITY SURVEY DRIVER dashboard. The operator's camera-fitted vehicle
// drives the 3D city (first-person). As the dashcam AI auto-captures civic
// damage on the route, each capture files a real complaint and streams in as a
// ComplaintCard on the right — a live fleet/operator console.
import { useState, useRef, useCallback, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Car, Gauge, Camera, Zap, MapPin, Play } from 'lucide-react'
import OpsShell from '../../components/OpsShell.jsx'
import DrivingScene from '../../three/DrivingScene.jsx'
import ComplaintCard from '../../components/ComplaintCard.jsx'
import ComplaintDetail from '../../components/ComplaintDetail.jsx'
import { fileComplaint, listComplaints, upvoteComplaint } from '../../api'
import { DEMO_CAPTURE, catMeta } from '../../lib/constants'

const SEVS = ['low', 'med', 'high']

export default function DriverDashboard() {
  const [started, setStarted] = useState(false)
  const [speed, setSpeed] = useState(0)
  const [captured, setCaptured] = useState([]) // this session (prepended)
  const [routeTotal, setRouteTotal] = useState(0) // all dashcam complaints
  const [voted, setVoted] = useState({})
  const [open, setOpen] = useState(null)
  const [toasts, setToasts] = useState([])
  const sessionRef = useRef(0)
  const tid = useRef(0)

  // Seed with existing dashcam captures on the route (most recent first).
  useEffect(() => {
    let alive = true
    listComplaints({}).then((rows) => {
      if (!alive) return
      const dash = rows.filter((c) => c.source === 'dashcam')
      setRouteTotal(dash.length)
      setCaptured(dash.slice(0, 12))
    }).catch(() => {})
    return () => { alive = false }
  }, [])

  const onFrame = useCallback(({ speed }) => setSpeed(Math.max(0, speed * 3.2)), [])

  const onDetect = useCallback(async (type) => {
    const meta = catMeta(type)
    try {
      const res = await fileComplaint({
        category: type,
        severity: SEVS[Math.floor(Math.random() * 3)],
        lat: DEMO_CAPTURE.lat + (Math.random() - 0.5) * 0.008,
        lng: DEMO_CAPTURE.lng + (Math.random() - 0.5) * 0.008,
        source: 'dashcam',
      })
      setCaptured((f) => [res, ...f].slice(0, 40))
      setRouteTotal((n) => n + (res.merged ? 0 : 1))
      sessionRef.current += 1
      const id = ++tid.current
      const short = (res.tracking_id || 'CE-XXXX').replace('CE-', 'CE-')
      setToasts((t) => [...t, { id, cat: type, msg: `Captured ${meta.label} · ${short} on route` }])
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
    } catch {
      const id = ++tid.current
      setToasts((t) => [...t, { id, cat: type, msg: `Capture failed (offline?)` }])
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
    }
  }, [])

  const upvote = useCallback(async (c) => {
    if (voted[c.id]) return
    setVoted((v) => ({ ...v, [c.id]: true }))
    setCaptured((f) => f.map((x) => x.id === c.id ? { ...x, upvotes: (x.upvotes || 0) + 1 } : x))
    try { await upvoteComplaint(c.id) } catch { /* optimistic */ }
  }, [voted])

  const sessionCount = captured.filter((c) => true).length // shown grid size
  const toolbar = (
    <div className="row" style={{ gap: 8 }}>
      <span className="badge"><Car size={13} /> Survey vehicle · KA-01-CE-4207</span>
      <span className={`badge ${started ? 'accent-green' : ''}`}>{started ? 'On route' : 'Parked'}</span>
    </div>
  )

  return (
    <OpsShell
      role="driver"
      title="Survey Driver Console"
      subtitle="Camera-fitted vehicle · auto-captures civic damage along its route"
      toolbar={toolbar}
    >
      <div className="grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>

        {/* LEFT — live 3D vehicle view */}
        <div className="card" style={{ position: 'relative', height: '60vh', minHeight: 420, borderRadius: 14, overflow: 'hidden', padding: 0 }}>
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

          {/* speedometer bottom-left */}
          <div className="hud" style={{ position: 'absolute', left: 14, bottom: 14 }}>
            <div className="panel">
              <div className="speedo">
                <Gauge size={18} style={{ color: 'var(--muted)', alignSelf: 'center' }} />
                <span className="v">{Math.round(speed)}</span><span className="u">km/h</span>
              </div>
              <div className="row" style={{ gap: 6, marginTop: 10 }}>
                <span className="sim-key">W</span><span className="sim-key">A</span>
                <span className="sim-key">S</span><span className="sim-key">D</span>
                <span className="muted tiny">/ arrows</span>
              </div>
            </div>
          </div>

          {/* captured-this-trip top-right */}
          <div className="hud" style={{ position: 'absolute', right: 14, top: 14 }}>
            <div className="panel center">
              <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
                <Camera size={14} style={{ color: 'var(--brand)' }} />
                <span className="muted tiny">Captured this trip</span>
              </div>
              <div className="mono" style={{ fontSize: 26, fontWeight: 700, color: 'var(--brand)', marginTop: 4 }}>{sessionRef.current}</div>
            </div>
          </div>

          {/* start overlay */}
          {!started && (
            <div className="panel" style={{
              position: 'absolute', inset: 0, margin: 'auto', width: 'max-content', height: 'max-content',
              maxWidth: 340, textAlign: 'center', padding: 22,
            }}>
              <div className="icon-chip" style={{ margin: '0 auto 12px', width: 50, height: 50, background: 'rgba(34,197,94,.15)' }}>
                <Car size={24} />
              </div>
              <h2 style={{ fontSize: 18, margin: 0 }}>Start survey drive</h2>
              <p className="muted small" style={{ margin: '8px 0 14px' }}>
                Drive the survey vehicle through the city. The roof camera auto-captures potholes,
                garbage and streetlight faults on your route.
              </p>
              <button className="btn lg block" onClick={() => setStarted(true)}>
                <Play size={16} /> Start driving
              </button>
            </div>
          )}
        </div>

        {/* RIGHT — captured on this route */}
        <div className="col" style={{ display: 'grid', gap: 14 }}>
          <div className="grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
            <div className="kpi card accent-green">
              <div className="k-label"><Camera size={14} /> Captured (session)</div>
              <div className="k-value">{sessionRef.current}</div>
              <div className="k-sub">this drive</div>
              <Zap className="k-icon" size={34} />
            </div>
            <div className="kpi card accent-blue">
              <div className="k-label"><MapPin size={14} /> Route captures</div>
              <div className="k-value">{routeTotal}</div>
              <div className="k-sub">total dashcam</div>
              <Car className="k-icon" size={34} />
            </div>
            <div className="kpi card accent-amber">
              <div className="k-label"><Gauge size={14} /> Speed</div>
              <div className="k-value">{Math.round(speed)}</div>
              <div className="k-sub">km/h</div>
              <Gauge className="k-icon" size={34} />
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div className="row spread" style={{ marginBottom: 10 }}>
              <div className="row" style={{ gap: 7, fontWeight: 700 }}>
                <Zap size={15} style={{ color: 'var(--brand)' }} /> Captured on this route
              </div>
              <span className="muted small">{sessionCount} shown</span>
            </div>
            {captured.length === 0 ? (
              <div className="muted small" style={{ padding: '24px 4px', textAlign: 'center' }}>
                No captures yet — start driving and the camera will stream in civic damage.
              </div>
            ) : (
              <div className="cgrid" style={{ maxHeight: '52vh', overflow: 'auto', gridTemplateColumns: '1fr' }}>
                {captured.map((c) => (
                  <ComplaintCard
                    key={c.tracking_id || c.id}
                    c={c}
                    voted={voted[c.id]}
                    onOpen={(x) => setOpen(x.tracking_id)}
                    onUpvote={upvote}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {open && <ComplaintDetail trackingId={open} onClose={() => setOpen(null)} onChanged={() => { }} />}

      {/* toasts */}
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <Camera size={16} style={{ color: catMeta(t.cat).color }} />{t.msg}
          </div>
        ))}
      </div>
    </OpsShell>
  )
}
