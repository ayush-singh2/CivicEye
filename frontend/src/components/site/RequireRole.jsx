// Route guard. Redirects to /login (preserving intended path) if not signed in,
// or to the user's own home if their role lacks access. Client-side gate only —
// the backend enforces authorization from the signed JWT on every request.
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth, HOME_FOR } from '../../lib/auth.jsx'

export default function RequireRole({ roles, children }) {
  const { user, loading } = useAuth()
  const loc = useLocation()

  if (loading) return <div className="site" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><span className="muted">Loading…</span></div>
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME_FOR[user.role] || '/'} replace />
  return children
}
