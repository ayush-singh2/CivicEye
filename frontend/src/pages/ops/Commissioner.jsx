// Municipal Commissioner (IAS) — strategic / executive command center. The
// highest tier: a single pane of glass over the whole city. Mirrors an ICCC
// (Integrated Command & Control Centre) — live map, ward-accountability league
// table, severity-scored escalations landing on the commissioner's desk, and
// city-wide SLA / MTTR analytics. Read-mostly; the one action is escalation.
import { useEffect, useMemo, useState } from 'react'
import {
  ShieldCheck, Layers, Timer, Inbox, AlertTriangle, Map as MapIcon,
  Trophy, TrendingUp, PieChart as PieIcon, BarChart3, Siren, Building2,
  Activity, ArrowUpRight, CheckCheck,
} from 'lucide-react'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, PieChart, Pie, Cell, BarChart, Bar as RBar,
} from 'recharts'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import OpsShell from '../../components/OpsShell'
import {
  KPI, Card, DataTable, Badge, SLABadge, CategoryTag, Bar,
} from '../../components/ui'
import { useMyComplaints, useToasts } from '../../lib/hooks'
import {
  getOverview, getWards, getTrend, getDepartments, escalateComplaint,
} from '../../api'
import { catMeta, CATEGORIES, CHART_COLORS } from '../../lib/constants'

const CENTER = [12.9716, 77.5946]
const DONE = ['Resolved', 'Closed']
const AXIS = { stroke: '#64748b', fontSize: 11 }
const GRID = { stroke: '#26334f', strokeDasharray: '3 3' }
const TIP = {
  background: '#182238', border: '1px solid #33436a',
  borderRadius: 8, color: '#eef3fb',
}

// hours → human ("Xh" under a day, else "X.Xd")
function humanDur(h) {
  if (h == null) return '—'
  if (h < 24) return `${Math.round(h)}h`
  return `${(h / 24).toFixed(1)}d`
}

// dict {key:count} → [{name,value}] sorted desc
function toSeries(obj) {
  if (!obj) return []
  return Object.entries(obj)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
}

export default function Commissioner() {
  const { rows } = useMyComplaints()
  const { push } = useToasts()
  const [overview, setOverview] = useState(null)
  const [wards, setWards] = useState([])
  const [trend, setTrend] = useState([])
  const [depts, setDepts] = useState([])
  const [busy, setBusy] = useState(null)

  async function loadAnalytics() {
    const [ov, wd, tr, dp] = await Promise.all([
      getOverview(), getWards(), getTrend(14), getDepartments(),
    ])
    setOverview(ov); setWards(wd); setTrend(tr); setDepts(dp)
  }

  useEffect(() => { loadAnalytics() }, [])

  // Escalations landing on the commissioner's desk: anything escalated and
  // still open, severity-ordered (level desc, then soonest SLA).
  const escalations = useMemo(() => {
    return rows
      .filter((r) => (r.escalation_level || 0) > 0 && !DONE.includes(r.status))
      .sort((a, b) =>
        (b.escalation_level - a.escalation_level) ||
        (new Date(a.sla_due).getTime() - new Date(b.sla_due).getTime()))
  }, [rows])

  async function bump(r) {
    setBusy(r.id)
    try {
      await escalateComplaint(r.id)
      await loadAnalytics()
      push(`Escalated ${r.tracking_id} to next authority`, <Siren size={15} />)
    } finally { setBusy(null) }
  }

  const catSeries = useMemo(() => toSeries(overview?.by_category), [overview])
  const zoneSeries = useMemo(() => toSeries(overview?.by_zone), [overview])

  const slaPct = overview ? Math.round(overview.sla_compliance) : null
  const slaAccent = slaPct == null ? '' : slaPct < 70 ? 'accent-red' : 'accent-green'

  // ---- Escalations table columns ----
  const escCols = [
    { key: 'category', label: 'Category', render: (r) => <CategoryTag category={r.category} /> },
    { key: 'tracking_id', label: 'Tracking ID', render: (r) => <span className="mono small">{r.tracking_id}</span> },
    { key: 'ward', label: 'Ward', render: (r) => <span className="mono small">{r.ward}</span> },
    {
      key: 'escalation_level', label: 'Escalation', num: true,
      sort: (r) => r.escalation_level,
      render: (r) => <Badge tone="red">L{r.escalation_level}</Badge>,
    },
    {
      key: 'sla_due', label: 'SLA', sort: (r) => new Date(r.sla_due).getTime(),
      render: (r) => <SLABadge due={r.sla_due} status={r.status} />,
    },
    {
      key: 'action', label: '', sortable: false,
      render: (r) => (
        <button className="btn small primary" disabled={busy === r.id} onClick={() => bump(r)}>
          <ArrowUpRight size={13} /> Escalate further
        </button>
      ),
    },
  ]

  // ---- Ward league table columns (worst-first, already sorted) ----
  const wardCols = [
    {
      key: 'rank', label: '#', num: true, sortable: false,
      render: (_r, i) => <span className="mono small muted">{i + 1}</span>,
    },
    { key: 'ward', label: 'Ward', render: (r) => <span style={{ fontWeight: 600 }}>{r.ward}</span> },
    { key: 'zone', label: 'Zone', render: (r) => <span className="small muted">{r.zone}</span> },
    { key: 'total', label: 'Total', num: true, render: (r) => <span className="mono">{r.total}</span> },
    { key: 'open', label: 'Open', num: true, render: (r) => <span className="mono">{r.open}</span> },
    {
      key: 'breached', label: 'Breached', num: true,
      render: (r) => <span className="mono" style={{ color: r.breached ? 'var(--danger)' : 'inherit' }}>{r.breached}</span>,
    },
    {
      key: 'sla_compliance', label: 'SLA compliance', sort: (r) => r.sla_compliance,
      render: (r) => <Bar pct={Math.round(r.sla_compliance)} />,
    },
    {
      key: 'per_1000', label: 'per 1k', num: true, sort: (r) => r.per_1000,
      render: (r) => <span className="mono small">{r.per_1000}</span>,
    },
  ]

  const deptMax = Math.max(1, ...depts.map((d) => d.total))

  return (
    <OpsShell
      role="commissioner"
      title="City Command Center"
      subtitle={
        <span className="row" style={{ gap: 8 }}>
          Municipal Commissioner (IAS) — integrated command &amp; control · single pane of glass
          <span className="live-dot" /> live
        </span>
      }
      toolbar={
        <Badge tone={escalations.length ? 'red' : 'green'} dot>
          {escalations.length} on my desk
        </Badge>
      }
    >
      {/* ---- KPI band ---- */}
      <div className="grid grid-5" style={{ marginBottom: 16 }}>
        <KPI
          label="Total Complaints" icon={Layers} accent="accent-blue"
          value={overview ? overview.total.toLocaleString() : '—'}
          sub="city-wide, all time"
        />
        <KPI
          label="SLA Compliance" icon={ShieldCheck} accent={slaAccent}
          value={slaPct == null ? '—' : `${slaPct}%`}
          sub={slaPct != null && slaPct < 70 ? 'below target' : 'on / above target'}
        />
        <KPI
          label="Avg Resolution" icon={Timer} accent="accent-amber"
          value={overview ? humanDur(overview.avg_resolution_hours) : '—'}
          sub="mean time-to-resolve"
        />
        <KPI
          label="Open Backlog" icon={Inbox} accent="accent-violet"
          value={overview ? overview.open.toLocaleString() : '—'}
          sub="unresolved city-wide"
        />
        <KPI
          label="Escalations on Desk" icon={AlertTriangle}
          accent={escalations.length ? 'accent-red' : 'accent-green'}
          value={overview ? overview.escalated : escalations.length}
          sub="require intervention"
        />
      </div>

      {/* ---- Centerpiece: city live map ---- */}
      <Card
        title="City Live Complaint Map" icon={MapIcon}
        right={<CityLegend />}
        style={{ marginBottom: 16 }}
      >
        <div className="map-fill">
          <MapContainer center={CENTER} zoom={12} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {rows.map((c) => {
              const meta = catMeta(c.category)
              const done = DONE.includes(c.status)
              const radius = 5 + Math.min(10, (c.confirm_count || 0) * 1.4)
              return (
                <CircleMarker
                  key={c.id}
                  center={[c.lat, c.lng]}
                  radius={radius}
                  pathOptions={{
                    color: meta.color,
                    fillColor: meta.color,
                    fillOpacity: done ? 0.18 : 0.75,
                    weight: 1,
                  }}
                >
                  <Popup>
                    <div style={{ minWidth: 160 }}>
                      <div style={{ fontWeight: 700 }}>{meta.label}</div>
                      <div className="mono small">{c.tracking_id}</div>
                      <div className="small">{c.ward} · {c.zone}</div>
                      <div className="small">{c.status} · {c.confirm_count || 0} confirms</div>
                      {(c.escalation_level || 0) > 0 && (
                        <div className="small" style={{ color: '#ef4444' }}>Escalation L{c.escalation_level}</div>
                      )}
                    </div>
                  </Popup>
                </CircleMarker>
              )
            })}
          </MapContainer>
        </div>
      </Card>

      {/* ---- Accountability row: league table + escalations ---- */}
      <div className="grid grid-2" style={{ marginBottom: 16, alignItems: 'start' }}>
        <Card
          title="Ward Accountability League" icon={Trophy}
          right={<span className="muted small">worst-first · sortable</span>}
        >
          <DataTable
            columns={wardCols}
            rows={wards}
            empty="No ward data"
          />
        </Card>

        <Card
          title="Escalations Requiring Intervention" icon={Siren}
          right={<Badge tone={escalations.length ? 'red' : 'green'}>{escalations.length}</Badge>}
        >
          <DataTable
            columns={escCols}
            rows={escalations}
            initialSort="escalation_level"
            initialDir="desc"
            empty="No escalations — the city is under control."
          />
        </Card>
      </div>

      {/* ---- Trend ---- */}
      <Card
        title="City Inflow vs Resolution (14 days)" icon={TrendingUp}
        style={{ marginBottom: 16 }}
      >
        <div className="chart-h">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="date" {...AXIS} tickFormatter={(d) => String(d).slice(5)} />
              <YAxis {...AXIS} allowDecimals={false} />
              <Tooltip contentStyle={TIP} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="created" name="Created" stroke="#f59e0b" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#22c55e" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* ---- Charts row: category donut + zone bars ---- */}
      <div className="grid grid-2" style={{ marginBottom: 16, alignItems: 'start' }}>
        <Card title="Complaint Mix by Category" icon={PieIcon}>
          <div className="chart-h">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={catSeries} dataKey="value" nameKey="name"
                  cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={2}
                >
                  {catSeries.map((s, i) => {
                    const cm = CATEGORIES.find((c) => c.key === s.name)
                    return <Cell key={s.name} fill={cm ? cm.color : CHART_COLORS[i % CHART_COLORS.length]} />
                  })}
                </Pie>
                <Tooltip contentStyle={TIP} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Complaint Distribution by Zone" icon={BarChart3}>
          <div className="chart-h">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="name" {...AXIS} />
                <YAxis {...AXIS} allowDecimals={false} />
                <Tooltip contentStyle={TIP} cursor={{ fill: '#ffffff10' }} />
                <RBar dataKey="value" name="Complaints" radius={[4, 4, 0, 0]}>
                  {zoneSeries.map((s, i) => (
                    <Cell key={s.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* ---- Department SLA scorecard ---- */}
      <Card
        title="SLA Compliance by Department" icon={Building2}
        right={<span className="muted small">quick read on failing services</span>}
      >
        {depts.length ? (
          <div className="col" style={{ gap: 14 }}>
            {depts.map((d) => (
              <div key={d.department} className="row spread" style={{ gap: 16, alignItems: 'center' }}>
                <div style={{ minWidth: 190 }}>
                  <div style={{ fontWeight: 600 }} className="row">
                    <CategoryTag category={d.category} showLabel={false} />
                    <span style={{ marginLeft: 6 }}>{d.department}</span>
                  </div>
                  <div className="small muted">
                    {d.total} total · {d.open} open · {d.breached} breached · MTTR {humanDur(d.avg_resolution_hours)}
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <Bar pct={Math.round(d.sla_compliance)} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">No department data</div>
        )}
      </Card>

      {/* subtle footer telemetry */}
      <div className="row spread muted small" style={{ marginTop: 12 }}>
        <span className="row" style={{ gap: 6 }}>
          <Activity size={13} /> {rows.length} pins tracked · {wards.length} wards under watch
        </span>
        <span className="row" style={{ gap: 6 }}>
          <CheckCheck size={13} /> {overview ? `${overview.resolved.toLocaleString()} resolved` : 'syncing…'}
          {deptMax > 0 ? '' : ''}
        </span>
      </div>
    </OpsShell>
  )
}

// Category color legend for the map — the "single pane of glass" key.
function CityLegend() {
  return (
    <div className="legend row" style={{ gap: 14, flexWrap: 'wrap' }}>
      {CATEGORIES.map((c) => (
        <span key={c.key} className="row small" style={{ gap: 6 }}>
          <span style={{
            width: 10, height: 10, borderRadius: 10,
            background: c.color, display: 'inline-block',
          }} />
          {c.label}
        </span>
      ))}
      <span className="small muted">· larger = more confirms · faded = resolved</span>
    </div>
  )
}
