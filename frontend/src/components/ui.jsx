// Shared UI primitives used across every dashboard. Keep these consistent so
// the whole product feels like one system.
import { useState, useMemo } from 'react'
import { catMeta, STATUS_COLOR, SEVERITY_COLOR } from '../lib/constants'

// ---- Badges ------------------------------------------------------------
export function Badge({ tone = '', dot = false, children, className = '' }) {
  return <span className={`badge ${tone} ${dot ? 'dot' : ''} ${className}`}>{children}</span>
}

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_COLOR[status] || ''} dot>{status}</Badge>
}

export function SeverityBadge({ severity }) {
  return <Badge tone={SEVERITY_COLOR[severity] || ''}>{severity}</Badge>
}

export function CategoryTag({ category, showLabel = true }) {
  const { label, color, Icon } = catMeta(category)
  return (
    <span className="row" style={{ gap: 7 }}>
      <span style={{ color }}><Icon size={15} /></span>
      {showLabel && <span>{label}</span>}
    </span>
  )
}

// SLA badge — computes hours-left / breach from due date + status.
export function SLABadge({ due, status }) {
  const done = status === 'Resolved' || status === 'Closed'
  const ms = new Date(due).getTime() - Date.now()
  if (done) return <Badge tone="green">met</Badge>
  if (ms <= 0) return <Badge tone="red">⚠ breached</Badge>
  const hrs = Math.floor(ms / 3600000)
  const tone = hrs < 12 ? 'amber' : 'blue'
  return <Badge tone={tone}>{hrs < 48 ? `${hrs}h left` : `${Math.floor(hrs / 24)}d left`}</Badge>
}

// ---- KPI card ----------------------------------------------------------
export function KPI({ label, value, sub, icon: Icon, accent = '', delta }) {
  return (
    <div className={`card kpi ${accent}`}>
      <div className="k-label">{label}</div>
      <div className="k-value">{value}</div>
      {(sub || delta) && (
        <div className="k-sub">
          {delta != null && (
            <span className={delta >= 0 ? 'delta-up' : 'delta-down'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}</span>
          )}
          {sub}
        </div>
      )}
      {Icon && <span className="k-icon"><Icon size={40} /></span>}
    </div>
  )
}

// ---- Card wrapper ------------------------------------------------------
export function Card({ title, icon: Icon, right, children, className = '', style }) {
  return (
    <div className={`card ${className}`} style={style}>
      {(title || right) && (
        <div className="row spread" style={{ marginBottom: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>{Icon && <Icon size={15} />}{title}</div>
          {right}
        </div>
      )}
      {children}
    </div>
  )
}

// ---- Progress bar ------------------------------------------------------
export function Bar({ pct, color }) {
  const c = color || (pct >= 80 ? 'var(--brand)' : pct >= 50 ? 'var(--warn)' : 'var(--danger)')
  return (
    <div className="row" style={{ gap: 8 }}>
      <div className="bar"><i style={{ width: `${Math.max(3, pct)}%`, background: c }} /></div>
      <span className="mono small" style={{ minWidth: 42, textAlign: 'right' }}>{pct}%</span>
    </div>
  )
}

// ---- Sortable data table ----------------------------------------------
// columns: [{ key, label, render?(row), num?, sort?(row)=>value, className? }]
export function DataTable({ columns, rows, initialSort, initialDir = 'desc', empty = 'No records' }) {
  const [sortKey, setSortKey] = useState(initialSort || null)
  const [dir, setDir] = useState(initialDir)

  const sorted = useMemo(() => {
    if (!sortKey) return rows
    const col = columns.find((c) => c.key === sortKey)
    const val = col?.sort || ((r) => r[sortKey])
    const s = [...rows].sort((a, b) => {
      const va = val(a), vb = val(b)
      if (va < vb) return dir === 'asc' ? -1 : 1
      if (va > vb) return dir === 'asc' ? 1 : -1
      return 0
    })
    return s
  }, [rows, sortKey, dir, columns])

  function toggle(key, sortable) {
    if (sortable === false) return
    if (sortKey === key) setDir(dir === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setDir('desc') }
  }

  if (!rows.length) return <div className="empty">{empty}</div>
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.sortable === false ? 'no-sort' : ''} onClick={() => toggle(c.key, c.sortable)}
                  style={{ textAlign: c.num ? 'right' : 'left' }}>
                {c.label}{sortKey === c.key ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={r.id ?? i}>
              {columns.map((c) => (
                <td key={c.key} className={`${c.num ? 'num' : ''} ${c.className || ''}`}>
                  {c.render ? c.render(r, i) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---- Toast host --------------------------------------------------------
export function Toasts({ items }) {
  if (!items?.length) return null
  return (
    <div className="toast-wrap">
      {items.map((t) => <div key={t.id} className="toast">{t.icon}{t.msg}</div>)}
    </div>
  )
}
