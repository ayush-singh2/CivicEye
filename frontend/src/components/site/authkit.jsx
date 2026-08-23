// Auth building blocks: split-screen layout + accessible form field with
// on-blur validation, error announcement, and a password show/hide toggle.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck, Activity, Cpu, ArrowLeft } from 'lucide-react'

const BRAND_POINTS = [
  { ic: Activity, t: 'Live from report to resolved', d: 'Every complaint tracked in real time across the city.' },
  { ic: Cpu, t: 'AI does the routing', d: 'Issues classified and sent to the right department automatically.' },
  { ic: ShieldCheck, t: 'Secure & role-based', d: 'Access control mirrors your municipal hierarchy.' },
]

export function AuthLayout({ title, subtitle, children, centered = false }) {
  return (
    <div className={`auth site ${centered ? 'centered' : ''}`}>
      {!centered && (
        <div className="auth-brandside">
          <Link to="/" className="nav-logo" style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 20 }}>
            <Eye size={22} style={{ color: 'var(--brand)' }} /> Civic<span style={{ color: 'var(--brand)' }}>Eye</span>
          </Link>
          <div className="pts">
            {BRAND_POINTS.map((p) => (
              <div key={p.t} className="pt">
                <span className="ic"><p.ic size={18} /></span>
                <div><div style={{ fontWeight: 600, fontSize: 15 }}>{p.t}</div><div className="muted small">{p.d}</div></div>
              </div>
            ))}
          </div>
          <div className="muted small">Trusted by 40+ municipal teams · 340M+ residents</div>
        </div>
      )}
      <div className="auth-form-side">
        <div className="auth-card">
          <Link to="/" className="back" style={{ marginBottom: 18, display: 'inline-flex' }}><ArrowLeft size={14} /> Home</Link>
          <h1>{title}</h1>
          {subtitle && <p className="sub">{subtitle}</p>}
          <div style={{ marginTop: 22 }}>{children}</div>
        </div>
      </div>
    </div>
  )
}

// Labeled field with on-blur validation. `validate(value)` returns an error string or ''.
export function Field({ label, type = 'text', value, onChange, validate, autoComplete, autoFocus, placeholder, name }) {
  const [err, setErr] = useState('')
  const [touched, setTouched] = useState(false)
  const [show, setShow] = useState(false)
  const isPw = type === 'password'
  const t = isPw && show ? 'text' : type

  function check() {
    setTouched(true)
    if (validate) setErr(validate(value))
  }
  return (
    <label className="field">
      <span className="lbl">{label}</span>
      <div className={isPw ? 'pw-wrap' : ''}>
        <input
          className={`input ${err ? 'err' : ''}`} type={t} value={value} name={name}
          placeholder={placeholder} autoComplete={autoComplete} autoFocus={autoFocus}
          aria-invalid={!!err} aria-describedby={err ? `${name}-err` : undefined}
          onChange={(e) => { onChange(e.target.value); if (touched && validate) setErr(validate(e.target.value)) }}
          onBlur={check}
        />
        {isPw && (
          <button type="button" className="toggle" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {err && <span className="field-err" id={`${name}-err`} role="alert">{err}</span>}
    </label>
  )
}

export const isEmail = (v) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? '' : 'Enter a valid email address')
export const minPw = (v) => (v.length >= 6 ? '' : 'Password must be at least 6 characters')
