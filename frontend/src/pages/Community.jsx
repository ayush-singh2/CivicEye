// Citizen "My Municipality" feed. On load, asks for location, reverse-geocodes
// the area, maps it to the resident's municipality, and shows that city's
// complaints as cards so they can see what's reported nearby and its progress.
import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Camera, Search, LocateFixed, Loader2 } from 'lucide-react'
import TopBar from '../components/TopBar.jsx'
import ComplaintCard from '../components/ComplaintCard.jsx'
import ComplaintDetail from '../components/ComplaintDetail.jsx'
import { CATEGORIES } from '../lib/constants'
import { reverseGeocode } from '../lib/geo'
import { listComplaints, locate, upvoteComplaint, subscribe } from '../api'

const CITIES = ['Bengaluru', 'Delhi', 'Mumbai', 'Pune', 'Hyderabad']

export default function Community() {
  const [place, setPlace] = useState(null)      // {display, city, ward}
  const [city, setCity] = useState(null)
  const [rows, setRows] = useState([])
  const [cat, setCat] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(null)
  const [voted, setVoted] = useState({})
  const [locating, setLocating] = useState(true)

  // Resolve the resident's municipality from GPS (with graceful fallback).
  useEffect(() => {
    let done = false
    function fallback() { if (!done) { setCity('Bengaluru'); setPlace({ display: 'Bengaluru (default)', city: 'Bengaluru' }); setLocating(false) } }
    const t = setTimeout(fallback, 6000)
    if (!('geolocation' in navigator)) return fallback()
    navigator.geolocation.getCurrentPosition(async (pos) => {
      done = true; clearTimeout(t)
      const { latitude: lat, longitude: lng } = pos.coords
      const [geo, mapped] = await Promise.all([reverseGeocode(lat, lng), locate(lat, lng).catch(() => null)])
      const resolvedCity = mapped?.city || 'Bengaluru'
      setCity(resolvedCity)
      setPlace({ display: geo.display, city: resolvedCity, ward: mapped?.ward })
      setLocating(false)
    }, () => { clearTimeout(t); fallback() }, { enableHighAccuracy: true, timeout: 6000 })
    return () => clearTimeout(t)
  }, [])

  const load = useCallback(() => {
    if (!city) return
    listComplaints({ city, category: cat, status }).then((r) =>
      setRows(r.sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at) - new Date(a.created_at))))
  }, [city, cat, status])

  useEffect(() => { load() }, [load])
  useEffect(() => subscribe(() => load()), [load])

  async function upvote(c) {
    if (voted[c.id]) return
    setVoted((v) => ({ ...v, [c.id]: true }))
    try {
      const u = await upvoteComplaint(c.id)
      setRows((rs) => rs.map((x) => (x.id === c.id ? { ...x, upvotes: u.upvotes } : x)))
    } catch {
      setVoted((v) => ({ ...v, [c.id]: false }))  // needs sign-in; leave count unchanged
    }
  }

  const openCount = rows.filter((r) => !['Resolved', 'Closed'].includes(r.status)).length
  const resolvedCount = rows.length - openCount

  return (
    <div className="app" style={{ maxWidth: 1080 }}>
      <TopBar title="Your municipality" />

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row spread wrap" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 10 }}>
            <div className="icon-chip" style={{ width: 40, height: 40 }}>
              {locating ? <Loader2 size={18} className="spin" /> : <LocateFixed size={18} />}
            </div>
            <div>
              <div style={{ fontWeight: 700 }}>{city || 'Locating…'}</div>
              <div className="muted small">{locating ? 'Detecting your area…' : `Detected: ${place?.display || '—'}`}</div>
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <select className="input" style={{ width: 'auto' }} value={city || ''} onChange={(e) => { setCity(e.target.value); setPlace({ display: e.target.value, city: e.target.value }) }}>
              {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <Link to="/report" className="btn sm"><Camera size={15} /> Report</Link>
          </div>
        </div>
      </div>

      <div className="row wrap" style={{ gap: 10, marginBottom: 14 }}>
        <span className="badge">{rows.length} in {city}</span>
        <span className="badge amber">{openCount} open</span>
        <span className="badge green">{resolvedCount} resolved</span>
        <div className="row" style={{ gap: 8, marginLeft: 'auto' }}>
          <select className="input" style={{ width: 'auto' }} value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All types</option>
            {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <select className="input" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All status</option>
            <option>Registered</option><option>Assigned</option><option>In-Progress</option><option>Resolved</option>
          </select>
          <Link to="/track" className="btn ghost sm"><Search size={14} /> Track ID</Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty"><MapPin size={26} style={{ opacity: .5 }} /><p>No complaints match here yet. Be the first to report one.</p>
          <Link to="/report" className="btn sm">Report an issue</Link></div>
      ) : (
        <div className="cgrid">
          {rows.map((c) => (
            <ComplaintCard key={c.id} c={c} voted={voted[c.id]} onOpen={(x) => setOpen(x.tracking_id)} onUpvote={upvote} />
          ))}
        </div>
      )}

      {open && <ComplaintDetail trackingId={open} onClose={() => setOpen(null)} onChanged={() => load()} />}
    </div>
  )
}
