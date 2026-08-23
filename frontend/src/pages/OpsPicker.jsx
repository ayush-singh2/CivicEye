// Role selector for the ops portal — "sign in as" a tier of the hierarchy.
import { useNavigate, Link } from 'react-router-dom'
import { Eye, Hammer, ClipboardList, Building2, ShieldCheck, ArrowRight, ArrowLeft } from 'lucide-react'
import { ROLES } from '../lib/constants'

const TIERS = [
  { role: 'field', to: '/ops/field', icon: Hammer, tier: 'Operational', color: 'var(--brand)' },
  { role: 'ward', to: '/ops/ward', icon: ClipboardList, tier: 'Operational → Tactical', color: 'var(--info)' },
  { role: 'dept', to: '/ops/dept', icon: Building2, tier: 'Tactical', color: 'var(--warn)' },
  { role: 'commissioner', to: '/ops/commissioner', icon: ShieldCheck, tier: 'Strategic', color: 'var(--accent)' },
]

export default function OpsPicker() {
  const nav = useNavigate()
  return (
    <div className="landing">
      <div className="topbar" style={{ maxWidth: 900, margin: '0 auto', width: '100%', padding: '16px 24px', background: 'none' }}>
        <Link to="/" className="back"><ArrowLeft size={15} /> Home</Link>
        <div className="logo" style={{ marginLeft: 12, fontWeight: 800 }}>
          <Eye size={18} style={{ color: 'var(--brand)', verticalAlign: '-3px' }} /> Civic<span style={{ color: 'var(--brand)' }}>Eye</span> Ops
        </div>
      </div>

      <div className="landing-hero" style={{ paddingBottom: 10 }}>
        <h1 style={{ fontSize: 30 }}>Municipal Operations Portal</h1>
        <p>Sign in as a tier of the Urban Local Body hierarchy. Same live data, different altitude —
        from the ground-level engineer to the Commissioner's command center.</p>
      </div>

      <div className="portal-grid" style={{ gridTemplateColumns: 'repeat(2,1fr)', maxWidth: 820 }}>
        {TIERS.map(({ role, to, icon: Icon, tier, color }) => (
          <div key={role} className="portal-card" onClick={() => nav(to)}>
            <div className="row spread">
              <div className="pc-icon" style={{ background: 'var(--surface-3)', color }}><Icon size={24} /></div>
              <span className="badge">{tier}</span>
            </div>
            <h3 style={{ marginTop: 6 }}>{ROLES[role].label}</h3>
            <p>{ROLES[role].desc} · <span className="mono">{ROLES[role].person}</span></p>
            <div className="btn ghost block mt"><span>Sign in</span><ArrowRight size={16} /></div>
          </div>
        ))}
      </div>
      <div style={{ height: 40 }} />
    </div>
  )
}
