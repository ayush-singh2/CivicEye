// Product landing / portal picker: Citizen app · Dashcam simulator · Ops portal.
import { Link, useNavigate } from 'react-router-dom'
import {
  Eye, Camera, Car, Building2, ArrowRight, Hammer, ClipboardList,
  ShieldCheck, MapPin, Activity,
} from 'lucide-react'
import { ROLES } from '../lib/constants'

export default function Landing() {
  const nav = useNavigate()
  return (
    <div className="landing">
      <div className="topbar" style={{ maxWidth: 1080, margin: '0 auto', width: '100%', padding: '16px 24px', background: 'none' }}>
        <div className="logo" style={{ fontSize: 22, fontWeight: 800 }}>
          <Eye size={20} style={{ color: 'var(--brand)', verticalAlign: '-3px' }} /> Civic<span style={{ color: 'var(--brand)' }}>Eye</span>
        </div>
        <span className="badge green dot" style={{ marginLeft: 'auto' }}>SIH 2025 · CE-25-SMARTCITY</span>
      </div>

      <div className="landing-hero">
        <span className="badge violet" style={{ marginBottom: 16 }}><Activity size={13} /> AI-Powered Passive Civic Reporting</span>
        <h1>See it. Snap it. <span className="grad">Fixed.</span></h1>
        <p>CivicEye turns every phone into a civic sensor — auto-detecting potholes, garbage and
        broken streetlights, routing them through the real municipal hierarchy, and tracking every
        complaint live from <b>Registered → Resolved</b>.</p>
      </div>

      <div className="portal-grid">
        <div className="portal-card" onClick={() => nav('/report')}>
          <div className="pc-icon" style={{ background: 'rgba(34,197,94,.15)', color: 'var(--brand)' }}><Camera size={24} /></div>
          <h3>Citizen App</h3>
          <p>Report a problem in one tap, track it live with a public ID, and confirm the fix.</p>
          <div className="role-list">
            <div className="role-row"><MapPin size={15} style={{ color: 'var(--brand)' }} /> One-tap photo report + civic score</div>
            <div className="role-row"><Activity size={15} style={{ color: 'var(--info)' }} /> Live status tracker</div>
          </div>
          <div className="btn block mt"><span>Open citizen app</span><ArrowRight size={16} /></div>
        </div>

        <div className="portal-card" onClick={() => nav('/simulator')} style={{ borderColor: 'rgba(34,197,94,.35)' }}>
          <div className="pc-icon" style={{ background: 'rgba(56,189,248,.15)', color: 'var(--info)' }}><Car size={24} /></div>
          <h3>Dashcam Simulator <span className="badge green" style={{ marginLeft: 6 }}>FLAGSHIP</span></h3>
          <p>Drive a vehicle across a real city map. The dashcam AI auto-detects damage and files
          complaints with zero taps.</p>
          <div className="role-list">
            <div className="role-row"><Car size={15} style={{ color: 'var(--info)' }} /> Keyboard-drive over OpenStreetMap</div>
            <div className="role-row"><Eye size={15} style={{ color: 'var(--brand)' }} /> Proximity auto-detection → live filing</div>
          </div>
          <div className="btn secondary block mt"><span>Launch simulator</span><ArrowRight size={16} /></div>
        </div>

        <div className="portal-card" onClick={() => nav('/ops')}>
          <div className="pc-icon" style={{ background: 'rgba(129,140,248,.15)', color: 'var(--accent)' }}><Building2 size={24} /></div>
          <h3>Municipal Ops Portal</h3>
          <p>Role-based command center mirroring the real ULB hierarchy — from field engineer to
          the Commissioner.</p>
          <div className="role-list">
            <Link to="/ops/field" className="role-row"><Hammer size={15} style={{ color: 'var(--brand)' }} /> {ROLES.field.label}</Link>
            <Link to="/ops/ward" className="role-row"><ClipboardList size={15} style={{ color: 'var(--info)' }} /> {ROLES.ward.label}</Link>
            <Link to="/ops/commissioner" className="role-row"><ShieldCheck size={15} style={{ color: 'var(--accent)' }} /> {ROLES.commissioner.label}</Link>
          </div>
          <div className="btn ghost block mt"><span>Enter ops portal</span><ArrowRight size={16} /></div>
        </div>
      </div>

      <div className="center muted small" style={{ padding: '10px 0 40px' }}>
        Team AyurNova · Ayush Singh · Built as a working prototype — AI detection runs in demo mode.
      </div>
    </div>
  )
}
