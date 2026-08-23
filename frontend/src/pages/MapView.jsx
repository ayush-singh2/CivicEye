import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import { Link } from 'react-router-dom'
import { ArrowLeft, Eye } from 'lucide-react'
import { catMeta, CATEGORIES, FALLBACK_LATLNG } from '../lib/constants'
import { listComplaints, subscribe, API } from '../api'

// Public city-wide live map. Pins colored by category, size by confirmations,
// faded when resolved. New/updated complaints stream in over WebSocket.
export default function MapView() {
  const [complaints, setComplaints] = useState([])
  const [flash, setFlash] = useState(null)

  useEffect(() => {
    listComplaints().then(setComplaints)
    return subscribe((msg) => {
      const c = msg.complaint
      if (!c) return
      setComplaints((prev) => [c, ...prev.filter((x) => x.id !== c.id)])
      setFlash(c.id); setTimeout(() => setFlash(null), 2500)
    })
  }, [])

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 16px 30px' }}>
      <div className="topbar">
        <Link to="/" className="back"><ArrowLeft size={15} /> Home</Link>
        <div style={{ marginLeft: 8 }}>
          <div className="logo" style={{ fontWeight: 800 }}><Eye size={17} style={{ color: 'var(--brand)', verticalAlign: '-2px' }} /> Civic<span style={{ color: 'var(--brand)' }}>Eye</span></div>
          <div className="tagline">City live map</div>
        </div>
        <span className="badge green dot" style={{ marginLeft: 'auto' }}>{complaints.length} live pins</span>
      </div>

      <div className="card pad-sm" style={{ marginBottom: 12 }}>
        <div className="legend">
          {CATEGORIES.map((c) => (
            <span key={c.key} className="small"><span className="dot" style={{ background: c.color }} />{c.label}</span>
          ))}
          <span className="muted small" style={{ marginLeft: 'auto' }}>Bigger = more confirmations · faded = resolved</span>
        </div>
      </div>

      <div className="map-fill">
        <MapContainer center={FALLBACK_LATLNG} zoom={12} scrollWheelZoom style={{ height: '100%' }}>
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {complaints.map((c) => {
            const cat = catMeta(c.category)
            const active = flash === c.id
            const done = c.status === 'Resolved' || c.status === 'Closed'
            return (
              <CircleMarker key={c.id} center={[c.lat, c.lng]}
                radius={7 + (c.confirm_count - 1) * 2 + (active ? 6 : 0)}
                pathOptions={{ color: active ? '#22c55e' : cat.color, fillColor: cat.color,
                  fillOpacity: done ? 0.25 : 0.8, weight: active ? 4 : 1.5 }}>
                <Popup>
                  <b style={{ color: cat.color }}>{cat.label}</b> · {c.severity}<br />
                  Status: {c.status}<br />Ward: {c.ward} ({c.zone})<br />
                  Confirmed by {c.confirm_count}<br />ID: {c.tracking_id}
                  {c.image_path && <><br /><img src={`${API}${c.image_path}`} alt="" style={{ width: 150, marginTop: 6, borderRadius: 6 }} /></>}
                </Popup>
              </CircleMarker>
            )
          })}
        </MapContainer>
      </div>
    </div>
  )
}
