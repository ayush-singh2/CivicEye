// /login/staff — municipal staff sign-in (centered card). Staff are invited,
// never self-serve; role comes from the signed token. Demo accounts offer
// one-click sign-in for the prototype.
import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { KeyRound, Building2 } from 'lucide-react'
import { AuthLayout, Field, isEmail } from '../../components/site/authkit.jsx'
import { useAuth, HOME_FOR } from '../../lib/auth.jsx'
import { demoAccounts } from '../../api'

const ROLE_LABEL = { field: 'Field Officer', ward: 'Ward Officer', dept: 'Department Head', commissioner: 'Commissioner', driver: 'Survey Driver', admin: 'Corporation Admin' }

export default function StaffLogin() {
  const nav = useNavigate()
  const loc = useLocation()
  const { login } = useAuth()
  const hintRole = new URLSearchParams(loc.search).get('role')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [demos, setDemos] = useState([])

  useEffect(() => {
    demoAccounts().then((all) => {
      const seen = {}
      const list = all.filter((a) => !seen[a.role] && (seen[a.role] = 1))
      setDemos(list)
      // pre-fill the email for the chosen stakeholder
      const match = list.find((a) => a.role === hintRole)
      if (match) setEmail(match.email)
    }).catch(() => {})
  }, [hintRole])

  async function go(e2, p2) {
    setBusy(true); setError('')
    try {
      const u = await login(e2, p2)
      nav(loc.state?.from || HOME_FOR[u.role] || '/', { replace: true })
    } catch {
      setError("Sign-in failed. Check your credentials.")
    } finally { setBusy(false) }
  }

  return (
    <AuthLayout centered title="Staff sign in" subtitle="Access your role-based command center.">
      <form onSubmit={(e) => { e.preventDefault(); go(email, pw) }}>
        <Field label="Work email" name="email" type="email" value={email} onChange={setEmail} validate={isEmail} autoComplete="email" autoFocus placeholder="you@city.gov" />
        <Field label="Password" name="password" type="password" value={pw} onChange={setPw} autoComplete="current-password" placeholder="Your password" />
        {error && <div className="field-err" role="alert" style={{ marginBottom: 10 }}>{error}</div>}
        <button className="btn block lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>

      <button className="btn ghost block" style={{ marginTop: 10 }} disabled title="SSO configured per city in production">
        <KeyRound size={15} /> Sign in with city SSO
      </button>

      {demos.length > 0 && (
        <>
          <div className="divider">demo accounts · one-click</div>
          <div className="demo-accounts">
            {demos.map((d) => (
              <button key={d.email} className="demo-acc" onClick={() => go(d.email, d.password)}>
                <Building2 size={15} style={{ color: 'var(--brand)' }} />
                <b>{ROLE_LABEL[d.role] || d.role}</b>
                <span className="mono" style={{ marginLeft: 'auto' }}>{d.email}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="muted small center" style={{ marginTop: 16 }}>
        Not staff? <Link to="/login/citizen" style={{ color: 'var(--brand)' }}>Resident sign in</Link>
      </p>
    </AuthLayout>
  )
}
