import { useLocation, Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Handshake, Award, MapPin, Activity } from 'lucide-react'
import TopBar from '../components/TopBar.jsx'
import { catMeta } from '../lib/constants'

// Post-filing confirmation: tracking ID, civic score, badge, next steps.
export default function Success() {
  const { state } = useLocation()
  const nav = useNavigate()
  const c = state?.complaint
  if (!c) {
    return (
      <div className="app"><TopBar />
        <div className="card center"><p>No complaint to show.</p><Link className="btn" to="/report">Report one</Link></div>
      </div>
    )
  }
  const cat = catMeta(c.category)
  const merged = c.merged
  return (
    <div className="app">
      <TopBar title="Complaint filed" />
      <div className="card center">
        <div className="icon-chip" style={{ margin: '4px auto 12px', width: 56, height: 56, background: 'rgba(34,197,94,.15)' }}>
          {merged ? <Handshake size={28} /> : <CheckCircle2 size={28} />}
        </div>
        {merged ? (
          <>
            <h1 style={{ fontSize: 20 }}>Already reported — you confirmed it!</h1>
            <p className="muted small">Now <b>confirmed by {c.confirm_count} citizens</b> — raising its repair priority.</p>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 20 }}><span style={{ color: cat.color }}>{cat.label}</span> reported</h1>
            <p className="muted small">Routed to <b>{c.department}</b> · <b>{c.ward}</b> ward · Status <b>{c.status}</b></p>
          </>
        )}
        <div className="card mt" style={{ background: 'var(--bg-1)' }}>
          <div className="muted tiny">Public tracking ID</div>
          <div className="mono" style={{ fontSize: 26, fontWeight: 700, letterSpacing: 1 }}>{c.tracking_id}</div>
        </div>
        {!merged && (
          <div className="mt">
            <div className="mono" style={{ fontSize: 44, fontWeight: 800, color: 'var(--brand)' }}>+{c.reporter_score}</div>
            <span className="badge green"><Award size={13} /> Civic Score · "Street Guardian" badge</span>
          </div>
        )}
      </div>
      <button className="btn block lg mt" onClick={() => nav(`/track/${c.tracking_id}`)}><Activity size={17} /> Track this complaint live</button>
      <Link className="btn ghost block mt" to="/map"><MapPin size={16} /> See it on the city map</Link>
    </div>
  )
}
