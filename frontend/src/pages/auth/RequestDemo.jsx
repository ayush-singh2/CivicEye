// /request-demo — the gov conversion path (lead capture). Demo-only submit.
import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { AuthLayout, Field, isEmail } from '../../components/site/authkit.jsx'

export default function RequestDemo() {
  const [f, setF] = useState({ name: '', email: '', city: '', role: 'Commissioner / City Manager', msg: '' })
  const [sent, setSent] = useState(false)
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }))

  if (sent) {
    return (
      <AuthLayout title="Request received" subtitle="Our team will reach out within one business day.">
        <div className="center" style={{ padding: '10px 0' }}>
          <div className="icon-chip" style={{ margin: '0 auto 14px', width: 54, height: 54, background: 'rgba(34,197,94,.15)' }}><CheckCircle2 size={26} /></div>
          <p className="muted small">Thanks, {f.name || 'there'} — we'll tailor a 20-minute walkthrough to {f.city || 'your city'}.</p>
        </div>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout title="Request a demo" subtitle="See CivicEye on your city's data in 20 minutes.">
      <form onSubmit={(e) => { e.preventDefault(); if (!isEmail(f.email)) setSent(true) }}>
        <Field label="Full name" name="name" value={f.name} onChange={set('name')} autoFocus placeholder="Your name" />
        <Field label="Work email" name="email" type="email" value={f.email} onChange={set('email')} validate={isEmail} placeholder="you@city.gov" />
        <Field label="City / agency" name="city" value={f.city} onChange={set('city')} placeholder="e.g. Bengaluru Municipal Corp." />
        <label className="field">
          <span className="lbl">Your role</span>
          <select className="input" value={f.role} onChange={(e) => set('role')(e.target.value)}>
            <option>Commissioner / City Manager</option><option>Department Head</option>
            <option>IT / Digital</option><option>Elected Official</option><option>Other</option>
          </select>
        </label>
        <label className="field">
          <span className="lbl">Anything specific? (optional)</span>
          <textarea className="input" rows={3} value={f.msg} onChange={(e) => set('msg')(e.target.value)} placeholder="What would you like to see?" />
        </label>
        <button className="btn block lg">Request a demo</button>
        <p className="muted tiny center" style={{ marginTop: 12 }}>No pricing shown — every deployment is scoped to your city.</p>
      </form>
    </AuthLayout>
  )
}
