// Department Head (Executive Engineer) tactical dashboard.
// Owns a single department (category): process-control analytics — SLA health,
// department comparison, created/resolved trend, status funnel, contractor
// scorecard, and backlog aging. Read-only BI view.
import { useState, useEffect } from 'react'
import OpsShell from '../../components/OpsShell.jsx'
import { KPI, Card, DataTable, Bar, Badge } from '../../components/ui.jsx'
import { getOverview, getDepartments, getTrend, getContractors } from '../../api'
import { CATEGORIES, STATUS_FLOW, catMeta } from '../../lib/constants'
import {
  Building2, ShieldCheck, Clock, TriangleAlert, RotateCcw,
} from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar as RBar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Cell, Legend,
} from 'recharts'

const AXIS = { stroke: '#64748b', fontSize: 11 }
const GRID = { stroke: '#26334f', strokeDasharray: '3 3' }
const TIP = { background: '#182238', border: '1px solid #33436a', borderRadius: 8, color: '#eef3fb' }

// Format hours into a compact "31h" / "1.3d" label.
function fmtHours(h) {
  if (h == null) return '—'
  const n = Number(h)
  if (n < 48) return `${Math.round(n)}h`
  return `${(n / 24).toFixed(1)}d`
}

// SLA -> accent color by health band.
function slaAccent(sla) {
  if (sla == null) return 'accent-blue'
  if (sla < 70) return 'accent-red'
  if (sla < 85) return 'accent-amber'
  return 'accent-green'
}

const AGING_KEYS = ['0-1d', '1-3d', '3-7d', '7d+']

export default function DeptHead() {
  // Selected department is a category key. Default: Public Works (Roads).
  const [cat, setCat] = useState('pothole')
  const [overview, setOverview] = useState(null)
  const [departments, setDepartments] = useState(null)
  const [contractors, setContractors] = useState(null)
  const [trend, setTrend] = useState(null)

  // Overview is category-scoped; re-fetch on selection change.
  useEffect(() => {
    let alive = true
    getOverview({ category: cat }).then((d) => { if (alive) setOverview(d) }).catch(() => {})
    return () => { alive = false }
  }, [cat])

  // Cross-department comparators — fetch once, refresh alongside selection.
  useEffect(() => {
    let alive = true
    getDepartments().then((d) => { if (alive) setDepartments(d) }).catch(() => {})
    getContractors().then((d) => { if (alive) setContractors(d) }).catch(() => {})
    getTrend(14).then((d) => { if (alive) setTrend(d) }).catch(() => {})
    return () => { alive = false }
  }, [cat])

  const meta = catMeta(cat)
  const deptName = meta.dept

  const toolbar = (
    <div className="row" style={{ gap: 8 }}>
      <span className="small muted">Department</span>
      <select className="btn" value={cat} onChange={(e) => setCat(e.target.value)}>
        {CATEGORIES.map((c) => (
          <option key={c.key} value={c.key}>{c.dept}</option>
        ))}
      </select>
    </div>
  )

  // ---- KPI scorecard values ----
  const total = overview?.total ?? 0
  const sla = overview?.sla_compliance
  const avgH = overview?.avg_resolution_hours
  const breached = overview?.breached ?? 0
  const reopened = overview?.reopened ?? 0

  // ---- status funnel data (ordered by STATUS_FLOW) ----
  const byStatus = overview?.by_status || {}
  const funnel = STATUS_FLOW.map((s) => ({ status: s, count: byStatus[s] || 0 }))

  // ---- aging buckets ----
  const aging = overview?.aging || {}
  const agingData = AGING_KEYS.map((k) => ({ bucket: k, count: aging[k] || 0 }))

  // ---- contractors: sort by jobs desc, flag worst SLA ----
  const contractorRows = contractors || []
  const worstSla = contractorRows.length
    ? Math.min(...contractorRows.map((c) => c.sla_compliance ?? 100))
    : null

  const loading = !overview

  return (
    <OpsShell
      role="dept"
      title="Department Head — Tactical Dashboard"
      subtitle={`${deptName} · process control & SLA operations`}
      toolbar={toolbar}
    >
      {/* ---- KPI scorecard ---- */}
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <KPI label="Total complaints" value={loading ? '…' : total}
             sub={deptName} icon={Building2} accent="accent-blue" />
        <KPI label="SLA compliance" value={loading ? '…' : `${sla ?? 0}%`}
             sub={sla != null && sla < 70 ? 'below target' : 'within target'}
             icon={ShieldCheck} accent={slaAccent(sla)} />
        <KPI label="Avg resolution" value={loading ? '…' : fmtHours(avgH)}
             sub="mean time to resolve" icon={Clock} accent="accent-blue" />
        <KPI label="SLA breached" value={loading ? '…' : breached}
             sub="over deadline" icon={TriangleAlert}
             accent={breached > 0 ? 'accent-red' : 'accent-green'} />
      </div>
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <KPI label="Reopened / repeat" value={loading ? '…' : reopened}
             sub="citizen re-raised" icon={RotateCcw}
             accent={reopened > 0 ? 'accent-amber' : 'accent-green'} />
      </div>

      {/* ---- Trend + Status funnel ---- */}
      <div className="grid grid-2" style={{ marginBottom: 16 }}>
        <Card title="Created vs Resolved — 14 days" icon={Clock}>
          {!trend ? <div className="empty">Loading…</div> : (
            <div className="chart-h">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="date" tick={AXIS} stroke={AXIS.stroke} />
                  <YAxis tick={AXIS} stroke={AXIS.stroke} allowDecimals={false} />
                  <Tooltip contentStyle={TIP} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="created" name="Created" stroke="#38bdf8"
                        strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#22c55e"
                        strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Status funnel — where work piles up" icon={TriangleAlert}>
          {loading ? <div className="empty">Loading…</div> : (
            <div className="chart-h">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnel} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid {...GRID} vertical={false} />
                  <XAxis dataKey="status" tick={AXIS} stroke={AXIS.stroke} interval={0}
                         angle={-18} textAnchor="end" height={48} />
                  <YAxis tick={AXIS} stroke={AXIS.stroke} allowDecimals={false} />
                  <Tooltip contentStyle={TIP} cursor={{ fill: '#ffffff08' }} />
                  <RBar dataKey="count" radius={[4, 4, 0, 0]}>
                    {funnel.map((f, i) => (
                      <Cell key={i}
                            fill={f.status === 'Resolved' || f.status === 'Closed' ? '#22c55e' : '#38bdf8'} />
                    ))}
                  </RBar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* ---- Department comparison ---- */}
      <Card title="Department comparison" icon={Building2}
            right={<span className="small muted">across all civic departments</span>}>
        <DataTable
          initialSort="total"
          empty="Loading…"
          rows={departments || []}
          columns={[
            {
              key: 'department', label: 'Department',
              render: (r) => (
                <span className={r.category === cat ? 'row' : 'row'} style={{ gap: 8 }}>
                  {r.category === cat && <Badge tone="blue">owned</Badge>}
                  <span style={{ fontWeight: r.category === cat ? 700 : 500 }}>{r.department}</span>
                </span>
              ),
            },
            { key: 'total', label: 'Total', num: true },
            { key: 'open', label: 'Open', num: true },
            { key: 'resolved', label: 'Resolved', num: true },
            {
              key: 'breached', label: 'Breached', num: true,
              render: (r) => <span className={r.breached > 0 ? 'mono' : 'mono muted'}
                                   style={r.breached > 0 ? { color: '#ef4444' } : undefined}>{r.breached}</span>,
            },
            {
              key: 'sla_compliance', label: 'SLA compliance',
              sort: (r) => r.sla_compliance ?? 0,
              render: (r) => <Bar pct={Math.round(r.sla_compliance ?? 0)} />,
            },
            {
              key: 'avg_resolution_hours', label: 'Avg resolution', num: true,
              sort: (r) => r.avg_resolution_hours ?? 0,
              render: (r) => <span className="mono">{fmtHours(r.avg_resolution_hours)}</span>,
            },
          ]}
        />
      </Card>

      <div className="hr" />

      {/* ---- Contractor scorecard ---- */}
      <Card title="Contractor / vendor performance" icon={ShieldCheck}
            right={<span className="small muted">civic repair is subcontracted — worst SLA flagged</span>}>
        <DataTable
          initialSort="jobs"
          empty="Loading…"
          rows={contractorRows}
          columns={[
            {
              key: 'contractor', label: 'Contractor',
              render: (r) => (
                <span className="row" style={{ gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{r.contractor}</span>
                  {worstSla != null && (r.sla_compliance ?? 100) === worstSla &&
                    contractorRows.length > 1 && <Badge tone="red">worst SLA</Badge>}
                </span>
              ),
            },
            { key: 'jobs', label: 'Jobs', num: true },
            { key: 'resolved', label: 'Resolved', num: true },
            {
              key: 'sla_compliance', label: 'SLA compliance',
              sort: (r) => r.sla_compliance ?? 0,
              render: (r) => <Bar pct={Math.round(r.sla_compliance ?? 0)} />,
            },
            {
              key: 'avg_resolution_hours', label: 'Avg resolution', num: true,
              sort: (r) => r.avg_resolution_hours ?? 0,
              render: (r) => <span className="mono">{fmtHours(r.avg_resolution_hours)}</span>,
            },
            {
              key: 'breached', label: 'Breached', num: true,
              render: (r) => <span className="mono"
                                   style={r.breached > 0 ? { color: '#ef4444' } : undefined}>{r.breached}</span>,
            },
          ]}
        />
      </Card>

      <div className="hr" />

      {/* ---- Aging buckets ---- */}
      <Card title="Backlog aging" icon={Clock}
            right={<span className="small muted">open complaints by age — 7d+ is critical</span>}>
        {loading ? <div className="empty">Loading…</div> : (
          <div className="chart-h sm">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingData} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="bucket" tick={AXIS} stroke={AXIS.stroke} />
                <YAxis tick={AXIS} stroke={AXIS.stroke} allowDecimals={false} />
                <Tooltip contentStyle={TIP} cursor={{ fill: '#ffffff08' }} />
                <RBar dataKey="count" radius={[4, 4, 0, 0]}>
                  {agingData.map((d, i) => (
                    <Cell key={i} fill={d.bucket === '7d+' ? '#ef4444'
                      : d.bucket === '3-7d' ? '#f59e0b' : '#38bdf8'} />
                  ))}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </OpsShell>
  )
}
