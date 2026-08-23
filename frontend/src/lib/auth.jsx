// Auth context. Holds the JWT + user; role is read from the signed token via
// /api/auth/me. NOTE: a localStorage token is XSS-readable and UI-only — real
// authorization is enforced server-side from the signed claim. Production would
// use httpOnly cookies + a real DB + refresh tokens.
import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authLogin, authSignup, authMe } from '../api'

const AuthCtx = createContext(null)
const KEY = 'civiceye_token'

// Where each role lands after auth.
export const HOME_FOR = {
  citizen: '/community',
  field: '/portal/field',
  ward: '/portal/ward',
  dept: '/portal/dept',
  commissioner: '/portal/commissioner',
  driver: '/portal/driver',
  admin: '/portal/admin',
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(KEY))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!localStorage.getItem(KEY))

  // Hydrate user from an existing token on load.
  useEffect(() => {
    if (!token) { setLoading(false); return }
    authMe(token)
      .then((u) => setUser(u))
      .catch(() => { localStorage.removeItem(KEY); setToken(null) })
      .finally(() => setLoading(false))
  }, [token])

  const persist = useCallback((res) => {
    localStorage.setItem(KEY, res.token)
    setToken(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const login = useCallback(async (email, password) => persist(await authLogin(email, password)), [persist])
  const signup = useCallback(async (email, password, name) => persist(await authSignup(email, password, name)), [persist])
  const logout = useCallback(() => { localStorage.removeItem(KEY); setToken(null); setUser(null) }, [])

  return (
    <AuthCtx.Provider value={{ token, user, loading, login, signup, logout }}>
      {children}
    </AuthCtx.Provider>
  )
}

export const useAuth = () => useContext(AuthCtx)
