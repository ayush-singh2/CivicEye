// Deep-detail modal for a complaint: image, locality, live status timeline,
// registered date, upvotes (with upvote action), and progress level.
import { useState, useEffect } from 'react'
import { X, ThumbsUp, MapPin, Building2, Calendar, Users } from 'lucide-react'
import { catMeta } from '../lib/constants'
import { StatusBadge, SeverityBadge, SLABadge } from './ui.jsx'
import StatusTimeline from './StatusTimeline.jsx'
import { CategoryThumb, progressPct } from './ComplaintCard.jsx'
import { getComplaint, upvoteComplaint, subscribe, API } from '../api'

export default function ComplaintDetail({ trackingId, onClose, onChanged }) {
  const [c, setC] = useState(null)
  const [voted, setVoted] = useState(false)

  const load = () => getComplaint(trackingId).then(setC).catch(() => {})
  useEffect(() => { load() }, [trackingId])
  useEffect(() => subscribe((m) => { if (m.complaint?.tracking_id === trackingId) load() }), [trackingId])

  if (!c) return null
  const cat = catMeta(c.category)
  const registered = c.events?.find((e) => e.status === 'Registered')?.at || c.created_at

  async function vote() {
    if (voted) return
    setVoted(true)
    try {
      const updated = await upvoteComplaint(c.id)
      setC((p) => ({ ...p, upvotes: updated.upvotes }))
      onChanged?.(updated)
    } catch { setVoted(false) }  // requires sign-in
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-media" style={{ background: `radial-gradient(120% 100% at 50% 0%, ${cat.color}22, var(--surface-2))` }}>
          {c.image_path ? <img src={`${API}${c.image_path}`} alt={c.category} /> : <CategoryThumb category={c.category} size={64} />}
          <button className="modal-close" onClick={onClose}><X size={17} /></button>
        </div>
        <div className="modal-body">
          <div className="row spread">
            <h2 style={{ fontSize: 19, display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ color: cat.color }}><cat.Icon size={20} /></span> {cat.label}
            </h2>
            <span className="badge mono">{c.tracking_id}</span>
          </div>

          <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
            <StatusBadge status={c.status} />
            <SeverityBadge severity={c.severity} />
            <SLABadge due={c.sla_due} status={c.status} />
            {c.escalation_level > 0 && <span className="badge red">Escalated L{c.escalation_level}</span>}
          </div>

          <div className="row" style={{ gap: 14, marginTop: 12, color: 'var(--muted)', fontSize: 13.5, flexWrap: 'wrap' }}>
            <span className="row" style={{ gap: 5 }}><MapPin size={14} style={{ color: 'var(--brand)' }} /> {c.locality || c.ward}, {c.city}</span>
            <span className="row" style={{ gap: 5 }}><Building2 size={14} /> {c.department}</span>
            <span className="row" style={{ gap: 5 }}><Calendar size={14} /> {new Date(registered).toLocaleDateString()}</span>
          </div>

          <div className="modal-stat">
            <div className="s"><div className="v" style={{ color: 'var(--brand)' }}>{progressPct(c.status)}%</div><div className="l">Progress</div></div>
            <div className="s"><div className="v">{c.upvotes}</div><div className="l">Upvotes</div></div>
            <div className="s"><div className="v">{c.confirm_count}</div><div className="l">Confirmed by</div></div>
          </div>

          <button className={`up-btn ${voted ? 'voted' : ''}`} onClick={vote} style={{ width: '100%', justifyContent: 'center', padding: '10px' }}>
            <ThumbsUp size={15} /> {voted ? 'Upvoted' : 'Upvote this issue'} · {c.upvotes}
          </button>

          <div className="card-title" style={{ margin: '18px 0 8px' }}><Users size={14} /> Progress timeline</div>
          <StatusTimeline current={c.status} events={c.events || []} />
        </div>
      </div>
    </div>
  )
}
