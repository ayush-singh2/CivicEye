// Reusable complaint card: problem image (or category illustration), locality
// so residents recognise the area, status, SLA, upvotes, and a progress bar.
import { catMeta, STATUS_FLOW } from '../lib/constants'
import { CategoryTag, StatusBadge, SeverityBadge, SLABadge } from './ui.jsx'
import { ThumbsUp, MapPin } from 'lucide-react'
import { API } from '../api'

export function progressPct(status) {
  const i = STATUS_FLOW.indexOf(status)
  return Math.round((Math.max(0, i) / (STATUS_FLOW.length - 1)) * 100)
}

// Category illustration used when there's no real uploaded photo.
export function CategoryThumb({ category, size = 46 }) {
  const { color, Icon } = catMeta(category)
  return (
    <div className="ccard-thumb" style={{ background: `radial-gradient(120% 100% at 50% 0%, ${color}22, var(--surface-2))` }}>
      <Icon size={size} style={{ color, opacity: 0.9, position: 'relative', zIndex: 1 }} />
    </div>
  )
}

export default function ComplaintCard({ c, onOpen, onUpvote, voted }) {
  const pct = progressPct(c.status)
  return (
    <div className="ccard" onClick={() => onOpen?.(c)}>
      <div className="ccard-media">
        <span className="cat-chip"><CategoryTag category={c.category} /></span>
        <span className="sev-chip"><SeverityBadge severity={c.severity} /></span>
        {c.image_path ? <img src={`${API}${c.image_path}`} alt={c.category} /> : <CategoryThumb category={c.category} />}
      </div>
      <div className="ccard-body">
        <div className="ccard-loc">
          <MapPin size={15} style={{ color: 'var(--brand)' }} /> {c.locality || c.ward}
          <span className="city">· {c.city}</span>
        </div>
        <div className="ccard-meta">
          <StatusBadge status={c.status} />
          <SLABadge due={c.sla_due} status={c.status} />
          <span className="mono">{c.tracking_id}</span>
        </div>
        <div>
          <div className="prog"><i style={{ width: `${pct}%` }} /></div>
          <div className="prog-steps"><span>Registered</span><span>{c.status}</span><span>Resolved</span></div>
        </div>
        <div className="ccard-foot">
          <button className={`up-btn ${voted ? 'voted' : ''}`} onClick={(e) => { e.stopPropagation(); onUpvote?.(c) }}>
            <ThumbsUp size={13} /> {c.upvotes}
          </button>
          <span className="muted small" style={{ marginLeft: 'auto' }}>{c.confirm_count} confirmed</span>
        </div>
      </div>
    </div>
  )
}
