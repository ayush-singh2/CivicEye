// Role-SCOPED portal shell. The nav is derived from the authenticated user's
// role — a stakeholder sees ONLY their own console, never another role's.
// This is the RBAC fix: no shared all-roles sidebar.
import { useNavigate, useLocation, Link } from 'react-router-dom'
import {
  Eye, Hammer, ClipboardList, Building2, ShieldCheck, Car, Users,
  LogOut, Home, LayoutDashboard,
} from 'lucide-react'
import { ROLES } from '../lib/constants'
import { useAuth } from '../lib/auth.jsx'

// Each role's OWN nav items (all within its scope). No links to other roles.
const NAV_BY_ROLE = {
  field:        [{ to: '/portal/field', label: 'My Tasks', icon: Hammer }],
  driver:       [{ to: '/portal/driver', label: 'Survey Vehicle', icon: Car }],
  ward:         [{ to: '/portal/ward', label: 'Ward Console', icon: ClipboardList }],
  dept:         [{ to: '/portal/dept', label: 'Department', icon: Building2 }],
  commissioner: [{ to: '/portal/commissioner', label: 'Command Center', icon: ShieldCheck }],
  admin:        [{ to: '/portal/admin', label: 'Users & Roles', icon: Users },
                 { to: '/portal/admin?tab=overview', label: 'Org Overview', icon: LayoutDashboard }],
}

export default function OpsShell({ role, title, subtitle, toolbar, children }) {
  const nav = useNavigate()
  const loc = useLocation()
  const { user, logout } = useAuth()
  const activeRole = user?.role || role
  const person = user?.name || ROLES[activeRole]?.person || 'Officer'
  const initials = person.split(/[\s.,]+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join('')
  const items = NAV_BY_ROLE[activeRole] || []

  return (
    <div className="ops">
      <aside className="sidebar">
        <div className="brand"><Eye size={22} className="eye" style={{ color: 'var(--brand)' }} />Civic<span className="eye" style={{ color: 'var(--brand)' }}>Eye</span></div>
        <div className="side-section">Municipal Corporation</div>
        <div className="role-tag">{ROLES[activeRole]?.label || activeRole}</div>
        {items.map((item) => (
          <div key={item.to} className={`nav-item ${loc.pathname + loc.search === item.to || loc.pathname === item.to ? 'active' : ''}`}
               onClick={() => nav(item.to)}>
            <span className="ni-ic" style={{ display: 'grid' }}><item.icon size={18} /></span>{item.label}
          </div>
        ))}
        <div style={{ flex: 1 }} />
        <div className="user-chip">
          <div className="avatar">{initials}</div>
          <div style={{ lineHeight: 1.2, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{person}</div>
            <div className="muted tiny">{ROLES[activeRole]?.label}</div>
          </div>
          <button title="Sign out" onClick={() => { logout(); nav('/login') }}
                  style={{ marginLeft: 'auto', color: 'var(--muted)', background: 'none', border: 'none', cursor: 'pointer', display: 'grid' }}>
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="pagehead">
          <div>
            <h1>{title}</h1>
            {subtitle && <div className="sub">{subtitle}</div>}
          </div>
          {toolbar && <div className="toolbar">{toolbar}</div>}
        </div>
        {children}
      </main>
    </div>
  )
}
