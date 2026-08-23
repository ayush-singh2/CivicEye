// /login/citizen — resident sign-in.
import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { AuthLayout, Field, isEmail } from '../../components/site/authkit.jsx'
import { useAuth, HOME_FOR } from '../../lib/auth.jsx'

export default function CitizenLogin() {
  const nav = useNavigate()
  const loc = useLocation()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const u = await login(email, pw)
      nav(loc.state?.from || HOME_FOR[u.role] || '/report', { replace: true })
    } catch {
      setError("We couldn't sign you in. Check your email and password.")
    } finally { setBusy(false) }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to report and track civic issues.">
      <form onSubmit={submit}>
        <Field label="Email" name="email" type="email" value={email} onChange={setEmail} validate={isEmail} autoComplete="email" autoFocus placeholder="you@example.com" />
        <Field label="Password" name="password" type="password" value={pw} onChange={setPw} autoComplete="current-password" placeholder="Your password" />
        {error && <div className="field-err" role="alert" style={{ marginBottom: 10 }}>{error}</div>}
        <button className="btn block lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="muted small center" style={{ marginTop: 16 }}>
        New here? <Link to="/signup" style={{ color: 'var(--brand)' }}>Create an account</Link> · <Link to="/login/staff" style={{ color: 'var(--muted)' }}>Staff sign in</Link>
      </p>
    </AuthLayout>
  )
}
