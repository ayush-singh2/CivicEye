import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, MapPin, Loader2, CheckCircle2, Settings, AlertTriangle } from 'lucide-react'
import TopBar from '../components/TopBar.jsx'
import DetectorSettings from '../components/site/DetectorSettings.jsx'
import { CATEGORIES, catMeta } from '../lib/constants'
import { getPosition } from '../lib/geo'
import { hasDetector, detectImage } from '../lib/detect'
import { fileComplaint } from '../api'

// One-tap public upload → REAL Roboflow AI classify → file.
// If no Roboflow key is configured we fall back to honest manual selection
// (no fake percentage, no invented detection).
export default function Report() {
  const nav = useNavigate()
  const fileRef = useRef(null)
  const imgRef = useRef(null)
  const [preview, setPreview] = useState(null)
  const [blob, setBlob] = useState(null)
  const [category, setCategory] = useState('pothole')
  const [severity, setSeverity] = useState('high')
  const [phase, setPhase] = useState('idle')
  // detection result: { predictions, imageW, imageH, error, empty }
  const [detection, setDetection] = useState(null)
  const [showSettings, setShowSettings] = useState(false)

  async function onPick(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setBlob(f)
    setPreview(URL.createObjectURL(f))
    setDetection(null)

    // No key → skip inference entirely, let the user pick a category manually.
    if (!hasDetector()) {
      setPhase('idle')
      return
    }

    // Real inference against the hosted Roboflow model.
    setPhase('analyzing')
    const res = await detectImage(f)
    if (res.error) {
      setDetection({ error: res.error, predictions: [] })
    } else if (!res.predictions.length) {
      setDetection({ empty: true, predictions: [] })
    } else {
      setDetection(res)
      // Auto-select the category from the top-confidence prediction.
      setCategory(res.predictions[0].category)
    }
    setPhase('idle')
  }

  async function submit() {
    setPhase('submitting')
    const pos = await getPosition()
    const res = await fileComplaint({ category, severity, ...pos, source: 'upload', imageBlob: blob })
    nav('/success', { state: { complaint: res } })
  }

  const cat = catMeta(category)
  const top = detection?.predictions?.[0]

  // --- Bounding-box overlay scaling -----------------------------------------
  // Roboflow returns boxes in the ORIGINAL image's pixel space (imageW×imageH),
  // with x,y being the box CENTER. The <img> is rendered at whatever width the
  // layout gives it, so we scale by (rendered size / natural size). Using the
  // live img element's client vs natural dimensions keeps boxes aligned even as
  // the card resizes responsively.
  function boxStyle(p) {
    const el = imgRef.current
    if (!el) return { display: 'none' }
    const natW = detection?.imageW || el.naturalWidth || 1
    const natH = detection?.imageH || el.naturalHeight || 1
    const sx = el.clientWidth / natW
    const sy = el.clientHeight / natH
    return {
      position: 'absolute',
      left: (p.x - p.width / 2) * sx,
      top: (p.y - p.height / 2) * sy,
      width: p.width * sx,
      height: p.height * sy,
      border: '2px solid #22c55e',
      borderRadius: 6,
      boxShadow: '0 0 0 1px rgba(0,0,0,.35)',
      pointerEvents: 'none',
    }
  }

  return (
    <div className="app">
      <TopBar title="Report a civic problem" />

      {/* Detector settings entry point */}
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 8 }}>
        <button className="btn ghost sm" onClick={() => setShowSettings(true)}>
          <Settings size={14} /> Detector settings
        </button>
      </div>

      <div className="card">
        {!preview ? (
          <div className="center" style={{ padding: '18px 0' }}>
            <div className="icon-chip" style={{ margin: '0 auto 12px', width: 52, height: 52 }}><Camera size={26} /></div>
            <p className="muted small">Take or upload one photo. CivicEye classifies, geotags &amp; routes it automatically.</p>
            <button className="btn block lg" onClick={() => fileRef.current.click()}><Camera size={18} /> Snap / Upload Photo</button>
          </div>
        ) : (
          <>
            <div style={{ position: 'relative', display: 'block' }}>
              <img
                ref={imgRef}
                src={preview}
                alt="report"
                style={{ width: '100%', borderRadius: 12, display: 'block' }}
                onLoad={() => setDetection((d) => (d ? { ...d } : d))}
              />
              {/* Real bounding boxes drawn over the preview */}
              {top && detection.predictions.map((p, i) => (
                <div key={i} style={boxStyle(p)}>
                  <span
                    style={{
                      position: 'absolute', top: -20, left: -2,
                      background: '#22c55e', color: '#06210f', fontSize: 11,
                      fontWeight: 700, padding: '1px 6px', borderRadius: 4,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p.label} {Math.round(p.confidence * 100)}%
                  </span>
                </div>
              ))}
            </div>

            {phase === 'analyzing' && (
              <div className="row center mt" style={{ justifyContent: 'center' }}>
                <span className="badge blue"><Loader2 size={13} className="spin" /> Analyzing image…</span>
              </div>
            )}

            {/* Real detection → green badge */}
            {top && (
              <div className="row mt" style={{ justifyContent: 'center' }}>
                <span className="badge green">
                  <CheckCircle2 size={13} /> Detected: {cat.label} {Math.round(top.confidence * 100)}% (real model)
                </span>
              </div>
            )}

            {/* Model ran but found nothing → honest message, no fake detection */}
            {detection?.empty && (
              <div className="row mt" style={{ justifyContent: 'center' }}>
                <span className="badge"><AlertTriangle size={13} /> No road damage detected — pick a category manually</span>
              </div>
            )}

            {/* Inference error */}
            {detection?.error && (
              <div className="row mt" style={{ justifyContent: 'center' }}>
                <span className="badge red"><AlertTriangle size={13} /> {detection.error}</span>
              </div>
            )}

            {/* No key configured → subtle inline notice */}
            {!hasDetector() && (
              <div className="row mt muted small" style={{ justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>Real AI detection off — add your Roboflow key</span>
                <button className="btn ghost sm" onClick={() => setShowSettings(true)}>
                  <Settings size={13} /> Configure
                </button>
              </div>
            )}

            <button className="btn ghost sm mt" onClick={() => fileRef.current.click()}>Retake</button>
          </>
        )}
        <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={onPick} />
      </div>

      {preview && (
        <div className="card mt">
          <label className="field">
            <span className="lbl">Category (AI-classified — override if needed)</span>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label} → {c.dept}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="lbl">Severity</span>
            <select className="input" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="low">Low</option><option value="med">Medium</option><option value="high">High</option>
            </select>
          </label>
          <div className="row muted small" style={{ gap: 6, marginBottom: 12 }}><MapPin size={14} /> Location auto-tagged from GPS on submit</div>
          <button className="btn block lg" onClick={submit} disabled={phase !== 'idle'}>
            {phase === 'submitting' ? 'Filing…' : 'File Complaint'}
          </button>
        </div>
      )}

      {showSettings && (
        <DetectorSettings
          onClose={() => setShowSettings(false)}
          onSaved={() => { /* status re-reads from localStorage on next render */ }}
        />
      )}
    </div>
  )
}
