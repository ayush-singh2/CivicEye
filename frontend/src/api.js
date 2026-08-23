// REST + WebSocket client. API base derives from the current host so the app
// works both on localhost and on a phone over the LAN.
const HOST = window.location.hostname || 'localhost'
export const API = import.meta.env.VITE_API || `http://${HOST}:8000`
const WS_URL = API.replace(/^http/, 'ws') + '/ws'

async function j(path, opts) {
  const r = await fetch(`${API}${path}`, opts)
  if (!r.ok) throw new Error(`${r.status}`)
  return r.json()
}

// ---- reference / meta ----
export const getMeta = () => j('/api/meta')

// ---- complaints ----
export function listComplaints(filters = {}) {
  const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
  return j(`/api/complaints${q ? '?' + q : ''}`)
}
export const getComplaint = (tid) => j(`/api/complaints/${tid}`)

export function fileComplaint({ category, severity = 'med', lat, lng, source = 'upload', imageBlob }) {
  const fd = new FormData()
  fd.append('category', category); fd.append('severity', severity)
  fd.append('lat', lat); fd.append('lng', lng); fd.append('source', source)
  if (imageBlob) fd.append('image', imageBlob, 'capture.jpg')
  // Sending a token is optional for public intake, but attributes a signed-in
  // resident's report to their account so only they can later give feedback.
  return j('/api/complaints', { method: 'POST', headers: authHeaders(), body: fd })
}

function form(obj) {
  const fd = new FormData()
  Object.entries(obj).forEach(([k, v]) => v != null && fd.append(k, v))
  return fd
}
// Officer/citizen actions are RBAC-guarded server-side — always send the token.
const authPost = (path, fd) => j(path, { method: 'POST', headers: authHeaders(), body: fd })
export const assignComplaint = (id, officer, contractor) =>
  authPost(`/api/complaints/${id}/assign`, form({ officer, contractor }))
export const advanceComplaint = (id) => authPost(`/api/complaints/${id}/advance`, form({}))
export const resolveComplaint = (id, imageBlob) => {
  const fd = form({}); if (imageBlob) fd.append('image', imageBlob, 'proof.jpg')
  return authPost(`/api/complaints/${id}/resolve`, fd)
}
export const upvoteComplaint = (id) => authPost(`/api/complaints/${id}/upvote`, form({}))
export const escalateComplaint = (id) => authPost(`/api/complaints/${id}/escalate`, form({}))
export const sendFeedback = (id, rating, reopen = 0) =>
  authPost(`/api/complaints/${id}/feedback`, form({ rating, reopen }))
export const locate = (lat, lng) => j(`/api/locate?lat=${lat}&lng=${lng}`)
// Role-scoped feed for a signed-in stakeholder's own console.
export const myComplaints = () => j('/api/my/complaints', { headers: authHeaders() })

// ---- analytics ----
export const getOverview = (filters = {}) => {
  const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
  return j(`/api/analytics/overview${q ? '?' + q : ''}`, { headers: authHeaders() })
}
export const getWards = () => j('/api/analytics/wards', { headers: authHeaders() })
export const getDepartments = () => j('/api/analytics/departments', { headers: authHeaders() })
export const getTrend = (days = 14) => j(`/api/analytics/trend?days=${days}`, { headers: authHeaders() })
export const getContractors = () => j('/api/analytics/contractors', { headers: authHeaders() })

// ---- authed requests (send the stored JWT) ----
function authHeaders() {
  const t = localStorage.getItem('civiceye_token')
  return t ? { Authorization: `Bearer ${t}` } : {}
}
export const getAdminUsers = () => j('/api/admin/users', { headers: authHeaders() })
export const getAdminRoles = () => j('/api/admin/roles', { headers: authHeaders() })
export const setUserRole = (uid, role) =>
  j(`/api/admin/users/${uid}/role`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify({ role }) })

// ---- auth ----
export const authSignup = (email, password, name) =>
  j('/api/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, name }) })
export const authLogin = (email, password) =>
  j('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
export const authMe = (token) =>
  j('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
export const demoAccounts = () => j('/api/auth/demo-accounts')

// ---- live updates ----
export function subscribe(onMessage) {
  let ws, closed = false
  function connect() {
    ws = new WebSocket(WS_URL)
    ws.onmessage = (e) => { try { onMessage(JSON.parse(e.data)) } catch {} }
    ws.onclose = () => { if (!closed) setTimeout(connect, 1500) }
  }
  connect()
  return () => { closed = true; if (ws) ws.close() }
}
