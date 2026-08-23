// Field Officer (Junior Engineer / Sanitary Inspector) — mobile-operational
// dashboard. The officer resolves jobs on the ground. There is no per-user
// auth, so "my jobs" is approximated by status in {Assigned, In-Progress}.
import { useMemo, useRef, useState } from 'react'
import {
  Hammer, Clock, CheckCircle2, Star, Users, MapPin, Camera, Play,
  Navigation, ClipboardCheck, Gauge,
} from 'lucide-react'
import OpsShell from '../../components/OpsShell'
import {
  KPI, Card, DataTable, Badge, StatusBadge, SeverityBadge, SLABadge,
  CategoryTag, Bar,
} from '../../components/ui'
import { useMyComplaints, useToasts } from '../../lib/hooks'
import { advanceComplaint, resolveComplaint, API } from '../../api'
import { STATUS_FLOW, catMeta } from '../../lib/constants'

const ACTIVE = ['Assigned', 'In-Progress']
const DONE = ['Resolved', 'Closed']
const dueMs = (r) => new Date(r.sla_due).getTime()
const within24 = (r) => {
  const ms = dueMs(r) - Date.now()
  return ms > 0 && ms <= 24 * 3600000
}

export default function FieldOfficer() {
  const { rows, reload } = useMyComplaints()  // server-scoped to tasks assigned to me
  const { items, push } = useToasts()
  const [selId, setSelId] = useState(null)
  const [busy, setBusy] = useState(null)
  const fileRef = useRef(null)
  const pendingRef = useRef(null) // id awaiting file pick

  const mine = useMemo(
    () => rows.filter((r) => ACTIVE.includes(r.status)).sort((a, b) => dueMs(a) - dueMs(b)),
    [rows],
  )
  const done = useMemo(() => rows.filter((r) => DONE.includes(r.status)), [rows])
  const atRisk = useMemo(() => mine.filter(within24), [mine])
  const rated = useMemo(() => done.filter((r) => r.citizen_rating != null), [done])
  const avgRating = rated.length
    ? (rated.reduce((s, r) => s + r.citizen_rating, 0) / rated.length).toFixed(1)
    : '—'

  const sel = useMemo(() => rows.find((r) => r.id === selId) || null, [rows, selId])

  async function start(r) {
    setBusy(r.id)
    try {
      await advanceComplaint(r.id)
      await reload()
      push(`▶ Started ${r.tracking_id}`, <Play size={15} />)
    } finally { setBusy(null) }
  }

  function pickPhoto(r) {
    pendingRef.current = r
    fileRef.current?.click()
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    const r = pendingRef.current
    if (!file || !r) return
    setBusy(r.id)
    try {
      await resolveComplaint(r.id, file)
      await reload()
      push(`✓ Resolved ${r.tracking_id} with photo proof`, <CheckCircle2 size={15} />)
      if (selId === r.id) setSelId(null)
    } finally { setBusy(null); pendingRef.current = null }
  }

  const columns = [
    {
      key: 'category', label: 'Category',
      render: (r) => (
        <button className="linklike" onClick={() => setSelId(r.id)}
                style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit' }}>
          <CategoryTag category={r.category} />
        </button>
      ),
    },
    { key: 'ward', label: 'Ward', render: (r) => <span className="mono small">{r.ward}</span> },
    { key: 'severity', label: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
    {
      key: 'confirm_count', label: 'Confirms', num: true,
      render: (r) => (
        <span className="row" style={{ gap: 5, justifyContent: 'flex-end' }}>
          <Users size={14} className="muted" />{r.confirm_count ?? 0}
        </span>
      ),
    },
    { key: 'sla_due', label: 'SLA', sort: (r) => dueMs(r), render: (r) => <SLABadge due={r.sla_due} status={r.status} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'action', label: 'Action', sortable: false,
      render: (r) => (
        <div onClick={(e) => e.stopPropagation()}>
          {r.status === 'Assigned' ? (
            <button className="btn small" disabled={busy === r.id} onClick={() => start(r)}>
              <Play size={13} /> Start
            </button>
          ) : (
            <button className="btn small primary" disabled={busy === r.id} onClick={() => pickPhoto(r)}>
              <Camera size={13} /> Resolve with photo
            </button>
          )}
        </div>
      ),
    },
  ]

  const completionRate = done.length + mine.length
    ? Math.round((done.length / (done.length + mine.length)) * 100)
    : 0

  return (
    <OpsShell
      role="field"
      title="Field Operations"
      subtitle="Junior Engineer / Sanitary Inspector — on-ground job execution"
      toolbar={<Badge tone="amber" dot>{mine.length} active</Badge>}
    >
      <input ref={fileRef} type="file" accept="image/*" capture="environment"
             style={{ display: 'none' }} onChange={onFile} />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <KPI label="My Active Jobs" value={mine.length} sub="Assigned + In-Progress"
             icon={Hammer} accent="accent-blue" />
        <KPI label="Due Today / SLA-at-risk" value={atRisk.length} sub="due within 24h"
             icon={Clock} accent={atRisk.length ? 'accent-red' : 'accent-green'} />
        <KPI label="Completed" value={done.length} sub="Resolved + Closed"
             icon={CheckCircle2} accent="accent-green" />
        <KPI label="Avg Citizen Rating" value={avgRating}
             sub={`${rated.length} rated`} icon={Star} accent="accent-amber" />
      </div>

      <div className="grid grid-3" style={{ gap: 16, alignItems: 'start' }}>
        <div style={{ gridColumn: 'span 2', minWidth: 0 }}>
          <Card title="My Tasks" icon={ClipboardCheck}
                right={<span className="muted small">sorted by SLA urgency · tap a row for detail</span>}>
            <DataTable
              columns={columns}
              rows={mine}
              initialSort="sla_due"
              initialDir="asc"
              empty="No active jobs assigned. You're all caught up."
            />
          </Card>
        </div>

        <div style={{ minWidth: 0, display: 'grid', gap: 16 }}>
          {sel ? (
            <JobDetail
              c={sel}
              busy={busy === sel.id}
              onStart={() => start(sel)}
              onResolve={() => pickPhoto(sel)}
              onClose={() => setSelId(null)}
            />
          ) : (
            <Card title="Job Detail" icon={MapPin}>
              <div className="empty" style={{ padding: '28px 8px' }}>
                Select a task to view location, citizen confirmations,
                its status timeline, and the resolve action.
              </div>
            </Card>
          )}

          <Card title="My Performance" icon={Gauge}>
            <div className="col" style={{ gap: 12 }}>
              <div>
                <div className="small muted" style={{ marginBottom: 5 }}>Completion rate</div>
                <Bar pct={completionRate} />
              </div>
              <div className="row spread">
                <span className="muted small">Jobs done (session)</span>
                <span className="mono">{done.length}</span>
              </div>
              <div className="row spread">
                <span className="muted small">Open workload</span>
                <span className="mono">{mine.length}</span>
              </div>
              <div className="row spread">
                <span className="muted small">Avg citizen rating</span>
                <span className="mono">{avgRating}{rated.length ? ' / 5' : ''}</span>
              </div>
              <div className="row spread">
                <span className="muted small">SLA at risk</span>
                <span className="mono" style={{ color: atRisk.length ? 'var(--danger)' : 'var(--brand)' }}>
                  {atRisk.length}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </OpsShell>
  )
}

function Stepper({ status }) {
  const idx = STATUS_FLOW.indexOf(status)
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      {STATUS_FLOW.map((s, i) => {
        const state = i < idx ? 'done' : i === idx ? 'current' : 'todo'
        const bg = state === 'done' ? 'var(--brand)'
          : state === 'current' ? 'var(--warn)' : 'var(--line, #2a3142)'
        return (
          <span key={s} className="small" title={s}
                style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: state === 'todo' ? 0.5 : 1 }}>
            <span style={{ width: 9, height: 9, borderRadius: 9, background: bg, display: 'inline-block' }} />
            {s}{i < STATUS_FLOW.length - 1 && <span className="muted">›</span>}
          </span>
        )
      })}
    </div>
  )
}

function JobDetail({ c, busy, onStart, onResolve, onClose }) {
  const meta = catMeta(c.category)
  const gmaps = `https://www.google.com/maps?q=${c.lat},${c.lng}`
  return (
    <Card
      title={c.tracking_id}
      icon={meta.Icon}
      right={<button className="btn small ghost" onClick={onClose}>Close</button>}
    >
      <div className="col" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <CategoryTag category={c.category} />
          <SeverityBadge severity={c.severity} />
          <StatusBadge status={c.status} />
          <SLABadge due={c.sla_due} status={c.status} />
        </div>

        <div className="col" style={{ gap: 6 }}>
          <div className="row spread"><span className="muted small">Ward</span><span className="mono small">{c.ward}</span></div>
          <div className="row spread"><span className="muted small">Zone</span><span className="mono small">{c.zone}</span></div>
          <div className="row spread">
            <span className="muted small">Coordinates</span>
            <a className="mono small" href={gmaps} target="_blank" rel="noreferrer"
               style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Navigation size={12} />{Number(c.lat).toFixed(4)}, {Number(c.lng).toFixed(4)}
            </a>
          </div>
          <div className="row spread">
            <span className="muted small">Citizen confirmations</span>
            <span className="row mono small" style={{ gap: 5 }}><Users size={13} />{c.confirm_count ?? 0}</span>
          </div>
          <div className="row spread"><span className="muted small">Contractor</span><span className="mono small">{c.contractor || '—'}</span></div>
          <div className="row spread"><span className="muted small">Department</span><span className="small">{c.department || meta.dept}</span></div>
        </div>

        <div>
          <div className="small muted" style={{ marginBottom: 6 }}>Status timeline</div>
          <Stepper status={c.status} />
        </div>

        {c.resolution_image && (
          <img src={`${API}${c.resolution_image}`} alt="proof"
               style={{ width: '100%', borderRadius: 8, border: '1px solid var(--line, #2a3142)' }} />
        )}

        <div className="row" style={{ gap: 8 }}>
          {c.status === 'Assigned' && (
            <button className="btn" disabled={busy} onClick={onStart}>
              <Play size={14} /> Start job
            </button>
          )}
          {c.status === 'In-Progress' && (
            <button className="btn primary" disabled={busy} onClick={onResolve}>
              <Camera size={14} /> Resolve with photo proof
            </button>
          )}
          {DONE.includes(c.status) && <Badge tone="green" dot>Completed</Badge>}
        </div>
        {c.status === 'In-Progress' && (
          <div className="muted tiny">Photo proof is mandatory to close a field job.</div>
        )}
      </div>
    </Card>
  )
}
