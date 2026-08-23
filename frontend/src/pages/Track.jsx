import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { Search, Users } from 'lucide-react'
import TopBar from '../components/TopBar.jsx'
import StatusTimeline from '../components/StatusTimeline.jsx'
import { catMeta } from '../lib/constants'
import { SLABadge, StatusBadge, Badge } from '../components/ui.jsx'
import { getComplaint, subscribe, sendFeedback, API } from '../api'

// Public tracker with live updates + feedback-gated closure.
export default function Track() {
  const { trackingId } = useParams()
  const [query, setQuery] = useState(trackingId || '')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async (id) => {
    if (!id) return
    try { setError(''); setData(await getComplaint(id.trim().toUpperCase())) }
    catch { setError('No complaint found for that ID.'); setData(null) }
  }, [])

  useEffect(() => { if (trackingId) load(trackingId) }, [trackingId, load])
  useEffect(() => {
    if (!data) return
    return subscribe((msg) => { if (msg.complaint?.tracking_id === data.tracking_id) load(data.tracking_id) })
  }, [data, load])

  async function rate(stars, reopen = 0) {
    await sendFeedback(data.id, stars, reopen)
    load(data.tracking_id)
  }

  const cat = data ? catMeta(data.category) : null
  return (
    <div className="app">
      <TopBar title="Track a complaint" />
      <div className="card">
        <div className="row">
          <input className="input" placeholder="Enter tracking ID e.g. CE-1A2B3C" value={query}
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load(query)} />
          <button className="btn sm" onClick={() => load(query)}><Search size={15} /></button>
        </div>
        {error && <p className="small mt" style={{ color: 'var(--danger-2)' }}>{error}</p>}
      </div>

      {data && (
        <>
          <div className="card mt">
            <div className="row spread">
              <h2 style={{ fontSize: 17 }}><span style={{ color: cat.color }}>{cat.label}</span></h2>
              <span className="badge">{data.tracking_id}</span>
            </div>
            <div className="row wrap mt" style={{ gap: 8 }}>
              <StatusBadge status={data.status} />
              <SLABadge due={data.sla_due} status={data.status} />
              <Badge><Users size={12} /> {data.confirm_count} confirmed</Badge>
              {data.escalation_level > 0 && <Badge tone="red">Escalated L{data.escalation_level}</Badge>}
            </div>
            <div className="muted small mt">Dept: <b>{data.department}</b> · Ward: <b>{data.ward}</b> · Severity: {data.severity}</div>
            {data.image_path && <img src={`${API}${data.image_path}`} alt="" style={{ width: '100%', borderRadius: 12, marginTop: 10 }} />}
          </div>

          <div className="card mt">
            <div className="row spread" style={{ marginBottom: 8 }}>
              <h2 style={{ fontSize: 16 }}>Live status</h2>
              <span className="badge green"><span className="live-dot" /> live</span>
            </div>
            <StatusTimeline current={data.status} events={data.events} />
          </div>

          {data.status === 'Resolved' && (
            <div className="card mt center">
              <p className="small">Fixed? Confirm the resolution.</p>
              <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
                <button className="btn sm" onClick={() => rate(5)}>👍 Confirm fixed</button>
                <button className="btn ghost sm" onClick={() => rate(2, 1)}>Reopen — still broken</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
