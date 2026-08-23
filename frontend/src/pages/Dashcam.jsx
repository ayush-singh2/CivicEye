import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../components/TopBar.jsx'
import { getPosition } from '../lib/geo'
import { fileComplaint } from '../api'

// FLAGSHIP: live rear-camera feed + simulated AI detection. After ~4s (or on
// the manual "Simulate detection" button, our safe take for filming) a bounding
// box + "Pothole 0.92" pops, we grab a frame + GPS, and auto-file with zero taps.
const DAMAGE_TYPES = [
  { category: 'pothole', label: 'Pothole' },
  { category: 'garbage', label: 'Garbage pile' },
  { category: 'streetlight', label: 'Streetlight fault' },
]

export default function Dashcam() {
  const nav = useNavigate()
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [camReady, setCamReady] = useState(false)
  const [camError, setCamError] = useState('')
  const [detection, setDetection] = useState(null) // {label, conf, box}
  const [toast, setToast] = useState('')
  const [count, setCount] = useState(0)
  const firedRef = useRef(false)

  // Start camera on mount.
  useEffect(() => {
    let cancelled = false
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } }, audio: false,
        })
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setCamReady(true)
      } catch (e) {
        setCamError('Camera unavailable — use "Simulate detection" to demo the flow.')
      }
    }
    start()
    return () => {
      cancelled = true
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
    }
  }, [])

  // Capture the current video frame as a JPEG blob.
  const grabFrame = useCallback(() => {
    return new Promise((resolve) => {
      const v = videoRef.current
      if (!v || !v.videoWidth) return resolve(null)
      const canvas = document.createElement('canvas')
      canvas.width = v.videoWidth
      canvas.height = v.videoHeight
      canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height)
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
    })
  }, [])

  // The detection event: overlay box -> capture -> geotag -> auto-file.
  const fireDetection = useCallback(async () => {
    if (firedRef.current) return
    firedRef.current = true

    const dmg = DAMAGE_TYPES[count % DAMAGE_TYPES.length]
    const conf = (0.88 + Math.random() * 0.1).toFixed(2)
    // Random-ish box within the central region of the frame.
    const box = {
      left: 18 + Math.random() * 20, top: 40 + Math.random() * 15,
      width: 40 + Math.random() * 15, height: 22 + Math.random() * 12,
    }
    setDetection({ label: dmg.label, conf, box })

    const [blob, pos] = await Promise.all([grabFrame(), getPosition()])
    const severity = ['low', 'med', 'high'][Math.floor(Math.random() * 3)]
    const res = await fileComplaint({
      category: dmg.category, severity, ...pos, source: 'dashcam', imageBlob: blob,
    })
    setCount((c) => c + 1)
    setToast(
      res.merged
        ? `🤝 Confirmed by ${res.confirm_count} citizens`
        : `✅ Auto-filed ${res.tracking_id} — zero taps`,
    )
    // Clear the overlay and re-arm for the next auto-detection.
    setTimeout(() => {
      setDetection(null)
      setToast('')
      firedRef.current = false
    }, 3200)
  }, [count, grabFrame])

  // Auto-fire once shortly after the camera is live (the "passive" magic).
  useEffect(() => {
    if (!camReady) return
    const t = setTimeout(() => fireDetection(), 4000)
    return () => clearTimeout(t)
  }, [camReady, fireDetection])

  return (
    <div className="app">
      <TopBar title="Passive dashcam mode" />

      <div className="camwrap">
        <video ref={videoRef} playsInline muted />
        <div className="scanline" />
        <div className="hud">
          <span className="rec">● REC · AI ON</span>
          <span>Filed this trip: {count}</span>
        </div>
        {detection && (
          <div
            className="detbox"
            style={{
              left: `${detection.box.left}%`, top: `${detection.box.top}%`,
              width: `${detection.box.width}%`, height: `${detection.box.height}%`,
            }}
          >
            <span className="detlabel">{detection.label} {detection.conf}</span>
          </div>
        )}
        {camError && (
          <div className="hud" style={{ top: 'auto', bottom: 12, justifyContent: 'center' }}>
            <span className="badge warn">{camError}</span>
          </div>
        )}
      </div>

      <p className="hint center" style={{ marginTop: 12 }}>
        Mount your phone and drive. CivicEye watches the road and files civic damage automatically —
        no taps, auto-geotagged &amp; routed.
      </p>

      <button className="btn secondary" onClick={fireDetection}>⚡ Simulate detection now</button>
      <div style={{ height: 10 }} />
      <button className="btn line" onClick={() => nav('/map')}>Open live city map</button>

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
