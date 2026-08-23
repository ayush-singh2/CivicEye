import { STATUS_FLOW } from '../lib/constants'

// Shows the 5-step civic status flow, marking everything up to `current` done.
// If `events` are supplied, their notes/timestamps are shown inline.
export default function StatusTimeline({ current, events = [] }) {
  const currentIdx = STATUS_FLOW.indexOf(current)
  const noteFor = (status) => {
    const ev = [...events].reverse().find((e) => e.status === status)
    return ev
  }
  return (
    <ul className="timeline">
      {STATUS_FLOW.map((status, i) => {
        const ev = noteFor(status)
        return (
          <li key={status} className={i <= currentIdx ? 'done' : ''}>
            <div className="st">{status}</div>
            {ev?.note && <div className="nt">{ev.note}</div>}
            {ev?.at && <div className="nt">{new Date(ev.at).toLocaleString()}</div>}
          </li>
        )
      })}
    </ul>
  )
}
