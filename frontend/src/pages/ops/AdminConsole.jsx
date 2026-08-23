// Corporation Admin console — manage users & roles, view the RBAC matrix and
// an org-wide snapshot. Backed by permission-guarded /api/admin endpoints.
import { useState, useEffect } from 'react'
import { Users, Shield, KeyRound, Building2, TriangleAlert, CheckCircle2, RefreshCw } from 'lucide-react'
import OpsShell from '../../components/OpsShell.jsx'
import { KPI, Card, DataTable, Badge } from '../../components/ui.jsx'
import { getAdminUsers, getAdminRoles, setUserRole, getOverview } from '../../api'

const ROLE_ORDER = ['admin', 'commissioner', 'dept', 'ward', 'field', 'driver', 'citizen']

export default function AdminConsole() {
  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [overview, setOverview] = useState(null)
  const [busy, setBusy] = useState(null)
  const [toast, setToast] = useState('')

  const load = () => {
    getAdminUsers().then(setUsers).catch(() => {})
    getAdminRoles().then(setRoles).catch(() => {})
    getOverview().then(setOverview).catch(() => {})
  }
  useEffect(() => { load() }, [])

  async function changeRole(u, role) {
    setBusy(u.id)
    try {
      await setUserRole(u.id, role)
      setToast(`${u.name} → ${role}`); setTimeout(() => setToast(''), 2600)
      load()
    } catch { setToast('Not permitted'); setTimeout(() => setToast(''), 2600) }
    finally { setBusy(null) }
  }

  const staff = users.filter((u) => u.role !== 'citizen')
  const byRole = (r) => users.filter((u) => u.role === r).length

  const userCols = [
    { key: 'name', label: 'User', render: (u) => <div><div style={{ fontWeight: 600 }}>{u.name}</div><div className="muted small mono">{u.email}</div></div> },
    { key: 'role', label: 'Role', render: (u) => <Badge tone="violet">{u.role_label}</Badge> },
    { key: 'scope', label: 'Scope', sortable: false, render: (u) => <span className="muted small">{[u.ward, u.department, u.city].filter(Boolean)[0] || '—'}</span> },
    { key: 'change', label: 'Assign role', sortable: false, render: (u) => (
      <select className="input" style={{ width: 'auto', padding: '6px 9px', fontSize: 12.5 }} value={u.role}
              disabled={busy === u.id} onChange={(e) => changeRole(u, e.target.value)}>
        {ROLE_ORDER.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
    ) },
  ]

  return (
    <OpsShell role="admin" title="Corporation Admin" subtitle="Users, roles & organization oversight">
      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <KPI label="Total users" value={users.length} icon={Users} accent="accent-blue" />
        <KPI label="Staff accounts" value={staff.length} icon={Shield} />
        <KPI label="Roles defined" value={roles.length} icon={KeyRound} accent="accent-green" />
        <KPI label="City complaints" value={overview?.total ?? '—'} sub={overview ? `${overview.sla_compliance}% SLA` : ''} icon={Building2} accent={overview && overview.sla_compliance < 70 ? 'accent-red' : ''} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.6fr 1fr', gap: 16, alignItems: 'start' }}>
        <Card title="Users & role assignment" icon={Users}
              right={<button className="btn ghost sm" onClick={load}><RefreshCw size={13} /> Refresh</button>}>
          <DataTable columns={userCols} rows={users} empty="No users" />
        </Card>

        <Card title="RBAC matrix" icon={Shield}>
          <div className="col" style={{ gap: 12 }}>
            {roles.sort((a, b) => b.rank - a.rank).map((r) => (
              <div key={r.key} style={{ borderBottom: '1px solid var(--line)', paddingBottom: 10 }}>
                <div className="row spread">
                  <b>{r.label}</b>
                  <Badge>{byRole(r.key)} user{byRole(r.key) === 1 ? '' : 's'}</Badge>
                </div>
                <div className="row wrap" style={{ gap: 5, marginTop: 7 }}>
                  {r.permissions.length === 0 && <span className="muted small">no permissions</span>}
                  {r.permissions.map((p) => <span key={p} className="badge" style={{ fontSize: 10.5 }}>{p}</span>)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {toast && <div className="toast-wrap"><div className="toast"><CheckCircle2 size={15} /> {toast}</div></div>}
    </OpsShell>
  )
}
