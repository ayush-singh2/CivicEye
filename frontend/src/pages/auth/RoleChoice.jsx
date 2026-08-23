// /login — Municipal Corporation access portal. One card per stakeholder
// authority (RBAC), plus a resident entry. Each card routes to a focused sign-in.
import { useNavigate, Link } from 'react-router-dom'
import {
  Eye, Users, Hammer, Car, ClipboardList, Building2, ShieldCheck, Shield, ArrowRight, ArrowLeft,
} from 'lucide-react'

const STAKEHOLDERS = [
  { role: 'commissioner', label: 'Municipal Commissioner', desc: 'City-wide command center', icon: ShieldCheck, tier: 'Strategic' },
  { role: 'dept', label: 'Department Head', desc: 'Department analytics & backlog', icon: Building2, tier: 'Tactical' },
  { role: 'ward', label: 'Ward Officer', desc: 'Ward dispatch & SLA', icon: ClipboardList, tier: 'Operational' },
  { role: 'field', label: 'Field Officer', desc: 'Assigned tasks & resolution', icon: Hammer, tier: 'Operational' },
  { role: 'driver', label: 'Survey Driver', desc: 'Camera vehicle & route captures', icon: Car, tier: 'Field' },
  { role: 'admin', label: 'Corporation Admin', desc: 'Users, roles & oversight', icon: Shield, tier: 'Governance' },
]

export default function RoleChoice() {
  const nav = useNavigate()
  return (
    <div className="site" style={{ minHeight: '100vh' }}>
      <div className="site-glow" />
      <div className="container" style={{ paddingTop: 20 }}>
        <div className="row spread" style={{ padding: '6px 0 8px' }}>
          <Link to="/" className="back"><ArrowLeft size={15} /> Home</Link>
          <div className="nav-logo" style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 19 }}>
            <Eye size={19} style={{ color: 'var(--brand)' }} /> Civic<span style={{ color: 'var(--brand)' }}>Eye</span>
          </div>
        </div>

        <div className="center" style={{ maxWidth: 640, margin: '26px auto 30px' }}>
          <span className="eyebrow"><Building2 size={13} /> Municipal Corporation</span>
          <h1 style={{ fontFamily: 'var(--display)', fontSize: 'clamp(1.8rem,3vw+1rem,2.6rem)', letterSpacing: '-.02em', marginTop: 14 }}>
            Access portal
          </h1>
          <p className="muted" style={{ marginTop: 10 }}>Sign in to your authority. Every role is access-controlled — you reach only your own console.</p>
        </div>

        <div className="grid grid-3" style={{ maxWidth: 940, margin: '0 auto' }}>
          {STAKEHOLDERS.map((s) => (
            <button key={s.role} className="card stk-card" onClick={() => nav(`/login/staff?role=${s.role}`)}>
              <div className="row spread">
                <div className="stk-ic"><s.icon size={22} /></div>
                <span className="badge">{s.tier}</span>
              </div>
              <h3 style={{ fontSize: 16, marginTop: 12 }}>{s.label}</h3>
              <p className="muted small" style={{ marginTop: 5 }}>{s.desc}</p>
              <div className="row" style={{ color: 'var(--brand)', marginTop: 12, fontSize: 13, fontWeight: 600 }}>
                Sign in <ArrowRight size={14} />
              </div>
            </button>
          ))}
        </div>

        <div className="center" style={{ margin: '30px auto', maxWidth: 520 }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left' }}>
            <div className="stk-ic" style={{ background: 'rgba(52,211,153,.14)', color: 'var(--ok)' }}><Users size={22} /></div>
            <div>
              <h3 style={{ fontSize: 16 }}>Resident</h3>
              <p className="muted small">Report issues & track your municipality's complaints.</p>
            </div>
            <div className="row" style={{ marginLeft: 'auto', gap: 8 }}>
              <Link to="/login/citizen" className="btn ghost sm">Sign in</Link>
              <Link to="/signup" className="btn sm">Sign up</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
