// /signup — citizen self-serve. Role is hard-locked to `citizen` server-side.
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { AuthLayout, Field, isEmail, minPw } from '../../components/site/authkit.jsx'
import { useAuth, HOME_FOR } from '../../lib/auth.jsx'

export default function Signup() {
  const nav = useNavigate()
  const { signup } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (isEmail(email) || minPw(pw)) { setError('Please fix the errors above.'); return }
    setBusy(true); setError('')
    try {
      const u = await signup(email, pw, name)
      nav(HOME_FOR[u.role] || '/report', { replace: true })
    } catch {
      setError('That email is already registered. Try signing in instead.')
    } finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Report civic issues and track them to resolution.">
      <form onSubmit={submit}>
        <Field label="Full name" name="name" value={name} onChange={setName} autoComplete="name" autoFocus placeholder="Your name" />
        <Field label="Email" name="email" type="email" value={email} onChange={setEmail} validate={isEmail} autoComplete="email" placeholder="you@example.com" />
        <Field label="Password" name="password" type="password" value={pw} onChange={setPw} validate={minPw} autoComplete="new-password" placeholder="At least 6 characters" />
        {error && <div className="field-err" role="alert" style={{ marginBottom: 10 }}>{error}</div>}
        <button className="btn block lg" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="muted small center" style={{ marginTop: 16 }}>
        Already have an account? <Link to="/login/citizen" style={{ color: 'var(--brand)' }}>Sign in</Link>
      </p>
    </AuthLayout>
  )
}
