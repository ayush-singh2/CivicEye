// Ward Officer dashboard — the administrative supervisor for a single ward.
// Operational -> tactical: the hero is an SLA-at-risk EXCEPTION list (what needs
// action now), not a chronological feed. Officer dispatches field staff, escalates
// breaches, and balances workload across their team.
import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, Clock, TriangleAlert, Inbox, ListChecks,
  Users, BarChart3, PieChart, Send, ArrowUpRight,
} from 'lucide-react'
import {
  BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import OpsShell from '../../components/OpsShell.jsx'
import {
  KPI, Card, DataTable, StatusBadge, SeverityBadge, SLABadge,
  CategoryTag, Bar, Toasts,
} from '../../components/ui.jsx'
import { useMyComplaints, useToasts } from '../../lib/hooks.js'
import { assignComplaint, escalateComplaint, getMeta } from '../../api.js'
import { catMeta, CATEGORIES, STATUS_FLOW, CHART_COLORS } from '../../lib/constants.js'

const CONTRACTORS = ['UrbanFix Infra', 'GreenCity Services', 'BrightLite Electricals', 'RoadCare Ltd']
const DEFAULT_WARD = 'BTM Layout'
const H24 = 24 * 3600 * 1000

// Contractor best-suited to a category, with a round-robin fallback for balance.
function contractorFor(category, i) {
  if (category === 'pothole') return 'RoadCare Ltd'
  if (category === 'garbage') return 'GreenCity Services'
  if (category === 'streetlight') return 'BrightLite Electricals'
  return CONTRACTORS[i % CONTRACTORS.length]
}

const isOpen = (s) => s !== 'Resolved' && s !== 'Closed'
const isUnassigned = (s) => s === 'Registered' || s === 'Verified'
const isActive = (s) => s === 'Assigned' || s === 'In-Progress'
const dueMs = (r) => new Date(r.sla_due).getTime() - Date.now()

// Inline assign control — a compact select of field officers + a dispatch button.
function AssignControl({ row, officers, onAssign, idx }) {
  const [officer, setOfficer] = useState(officers[0]?.name || '')
  useEffect(() => { if (!officer && officers[0]) setOfficer(officers[0].name) }, [officers]) // eslint-disable-line
  if (!officers.length) return <span className="muted small">no staff</span>
  return (
    <div className="row" style={{ gap: 6 }}>
      <select className="input" style={{ height: 30, padding: '2px 8px', fontSize: 12, maxWidth: 190 }}
              value={officer} onChange={(e) => setOfficer(e.target.value)}>
        {officers.map((o) => (
          <option key={o.id || o.name} value={o.name}>{o.name} · {o.designation}</option>
        ))}
      </select>
      <button className="btn sm" onClick={() => onAssign(row, officer, idx)}>
        <Send size={13} /> Assign
      </button>
    </div>
  )
}

export default function WardOfficer() {
  const [meta, setMeta] = useState(null)
  const [ward, setWard] = useState(DEFAULT_WARD)
  const { items, push } = useToasts()
  const { rows, loading, reload } = useMyComplaints()  // server-scoped to this officer's ward

  useEffect(() => { getMeta().then(setMeta).catch(() => {}) }, [])
  // reflect the actual (server-enforced) ward in the header/label
  useEffect(() => { if (rows[0]?.ward && rows[0].ward !== ward) setWard(rows[0].ward) }, [rows])  // eslint-disable-line

  const wards = meta?.wards ? Object.keys(meta.wards) : []
  const fieldOfficers = useMemo(
    () => (meta?.officers || []).filter((o) => o.role === 'field'),
    [meta],
  )

  // ---- actions ---------------------------------------------------------
  async function doAssign(row, officer, idx = 0) {
    try {
      await assignComplaint(row.id, officer, contractorFor(row.category, idx))
      await reload()
      push(`Assigned ${row.tracking_id} to ${officer}`, <Send size={15} />)
    } catch { push(`Failed to assign ${row.tracking_id}`, <TriangleAlert size={15} />) }
  }
  async function doEscalate(row) {
    try {
      await escalateComplaint(row.id)
      await reload()
      push(`Escalated ${row.tracking_id} to next authority`, <ArrowUpRight size={15} />)
    } catch { push(`Failed to escalate ${row.tracking_id}`, <TriangleAlert size={15} />) }
  }

  // ---- derived slices --------------------------------------------------
  const open = useMemo(() => rows.filter((r) => isOpen(r.status)), [rows])
  const atRisk = useMemo(
    () => open.filter((r) => { const m = dueMs(r); return m <= H24 && m > 0 }),
    [open],
  )
  const breached = useMemo(() => open.filter((r) => dueMs(r) <= 0), [open])
  const unassigned = useMemo(() => rows.filter((r) => isUnassigned(r.status)), [rows])

  // Hero: everything open that is within 24h of breach or already past due, soonest first.
  const needsAction = useMemo(
    () => open.filter((r) => dueMs(r) <= H24).sort((a, b) => dueMs(a) - dueMs(b)),
    [open],
  )

  // ---- chart data ------------------------------------------------------
  const byCategory = useMemo(() => CATEGORIES.map((c) => ({
    name: c.label, key: c.key, value: rows.filter((r) => r.category === c.key).length, color: c.color,
  })), [rows])
  const byStatus = useMemo(() => STATUS_FLOW.map((s, i) => ({
    name: s, value: rows.filter((r) => r.status === s).length, color: CHART_COLORS[i % CHART_COLORS.length],
  })), [rows])

  // Workload: active jobs per field officer (for load balancing).
  const workload = useMemo(() => {
    const active = rows.filter((r) => isActive(r.status))
    const max = Math.max(1, ...fieldOfficers.map((o) => active.filter((r) => r.assigned_to === o.name).length))
    return fieldOfficers.map((o) => {
      const count = active.filter((r) => r.assigned_to === o.name).length
      return { ...o, count, pct: Math.round((count / max) * 100) }
    }).sort((a, b) => b.count - a.count)
  }, [rows, fieldOfficers])

  // ---- table column builders ------------------------------------------
  const actionCol = (row, i) => {
    if (isUnassigned(row.status)) return <AssignControl row={row} officers={fieldOfficers} onAssign={doAssign} idx={i} />
    if (dueMs(row) <= 0 && isActive(row.status)) {
      return (
        <button className="btn sm danger" onClick={() => doEscalate(row)}>
          <ArrowUpRight size={13} /> Escalate
        </button>
      )
    }
    return <span className="muted small">on track</span>
  }

  const heroCols = [
    { key: 'category', label: 'Category', render: (r) => <CategoryTag category={r.category} />, sort: (r) => r.category },
    { key: 'tracking_id', label: 'Tracking ID', className: 'mono', render: (r) => <span className="mono">{r.tracking_id}</span> },
    { key: 'severity', label: 'Severity', render: (r) => <SeverityBadge severity={r.severity} />, sort: (r) => ({ low: 0, med: 1, high: 2 }[r.severity]) },
    { key: 'confirm_count', label: 'Confirms', num: true, render: (r) => <span className="mono">{r.confirm_count}</span> },
    { key: 'sla', label: 'SLA', sort: (r) => dueMs(r), render: (r) => <SLABadge due={r.sla_due} status={r.status} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} />, sortable: false },
    { key: 'action', label: 'Action', sortable: false, render: actionCol },
  ]

  const poolCols = [
    { key: 'category', label: 'Category', render: (r) => <CategoryTag category={r.category} />, sort: (r) => r.category },
    { key: 'tracking_id', label: 'ID', className: 'mono', render: (r) => <span className="mono">{r.tracking_id}</span> },
    { key: 'severity', label: 'Sev', render: (r) => <SeverityBadge severity={r.severity} />, sort: (r) => ({ low: 0, med: 1, high: 2 }[r.severity]) },
    { key: 'sla', label: 'SLA', sort: (r) => dueMs(r), render: (r) => <SLABadge due={r.sla_due} status={r.status} /> },
    { key: 'action', label: 'Dispatch', sortable: false, render: (r, i) => <AssignControl row={r} officers={fieldOfficers} onAssign={doAssign} idx={i} /> },
  ]

  const chartAxis = { stroke: '#64748b', fontSize: 11, tickLine: false, axisLine: { stroke: '#334155' } }
  const tipStyle = { background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }

  const toolbar = (
    <div className="row" style={{ gap: 8 }}>
      <select className="input" value={ward} onChange={(e) => setWard(e.target.value)}>
        <option value="">All wards</option>
        {wards.map((w) => <option key={w} value={w}>{w}</option>)}
      </select>
    </div>
  )

  return (
    <OpsShell
      role="ward"
      title="Ward Officer — Dispatch"
      subtitle={ward ? `${ward} · ${open.length} open · ${breached.length} breached` : 'All wards'}
      toolbar={toolbar}
    >
      <Toasts items={items} />

      {/* KPI strip */}
      <div className="grid grid-4">
        <KPI label="Open in ward" value={open.length} icon={AlertTriangle} accent="accent-blue"
             sub={loading ? 'loading…' : `${rows.length} total`} />
        <KPI label="SLA at risk (24h)" value={atRisk.length} icon={Clock} accent="accent-amber"
             sub="due within 24h" />
        <KPI label="Breached" value={breached.length} icon={TriangleAlert} accent="accent-red"
             sub="past SLA due" />
        <KPI label="Unassigned" value={unassigned.length} icon={Inbox} accent="accent-green"
             sub="awaiting dispatch" />
      </div>

      {/* HERO — SLA exception list */}
      <Card title="Needs action now — SLA at risk" icon={AlertTriangle}
            right={<span className="badge red">{needsAction.length} flagged</span>}>
        <DataTable
          columns={heroCols}
          rows={needsAction}
          initialSort="sla"
          initialDir="asc"
          empty="All open complaints are comfortably within SLA."
        />
      </Card>

      {/* Unassigned pool */}
      <Card title="Ward queue — unassigned pool" icon={ListChecks}
            right={<span className="badge violet">{unassigned.length} waiting</span>}>
        <DataTable
          columns={poolCols}
          rows={unassigned}
          initialSort="sla"
          initialDir="asc"
          empty="No complaints awaiting dispatch."
        />
      </Card>

      {/* Charts */}
      <div className="grid grid-2">
        <Card title="Complaints by category" icon={PieChart}>
          <div className="chart-h">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="name" {...chartAxis} />
                <YAxis {...chartAxis} allowDecimals={false} />
                <Tooltip contentStyle={tipStyle} cursor={{ fill: '#1e293b55' }} />
                <RBar dataKey="value" radius={[4, 4, 0, 0]}>
                  {byCategory.map((d) => <Cell key={d.key} fill={d.color} />)}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Status breakdown" icon={BarChart3}>
          <div className="chart-h">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStatus} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="name" {...chartAxis} interval={0} angle={-18} textAnchor="end" height={48} />
                <YAxis {...chartAxis} allowDecimals={false} />
                <Tooltip contentStyle={tipStyle} cursor={{ fill: '#1e293b55' }} />
                <RBar dataKey="value" radius={[4, 4, 0, 0]}>
                  {byStatus.map((d, i) => <Cell key={i} fill={d.color} />)}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Staff workload */}
      <Card title="Field staff workload — balance the load" icon={Users}>
        {!fieldOfficers.length ? (
          <div className="empty">Staff directory loading…</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Officer</th><th>Designation</th><th className="num">Active jobs</th><th style={{ width: '38%' }}>Load</th>
              </tr>
            </thead>
            <tbody>
              {workload.map((o) => (
                <tr key={o.id || o.name}>
                  <td>{o.name}</td>
                  <td className="muted small">{o.designation}</td>
                  <td className="num mono">{o.count}</td>
                  <td><Bar pct={o.pct} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </OpsShell>
  )
}
