import { useState, useEffect, useCallback, useRef } from 'react'
import { listComplaints, myComplaints, subscribe } from '../api'

// Role-scoped feed for a signed-in stakeholder (server enforces the scope).
export function useMyComplaints() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const reload = useCallback(async () => {
    try { setRows(await myComplaints()) } catch { setRows([]) } finally { setLoading(false) }
  }, [])
  useEffect(() => { reload() }, [reload])
  useEffect(() => subscribe(() => reload()), [reload])
  return { rows, loading, reload }
}

// Fetch complaints (optionally filtered) and keep them live over WebSocket.
export function useComplaints(filters = {}) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const filterRef = useRef(filters)
  filterRef.current = filters

  const reload = useCallback(async () => {
    const data = await listComplaints(filterRef.current)
    setRows(data)
    setLoading(false)
  }, [])

  useEffect(() => { reload() }, [reload, JSON.stringify(filters)])

  useEffect(() => {
    const unsub = subscribe(() => reload())
    return unsub
  }, [reload])

  return { rows, loading, reload }
}

// Simple ephemeral toast queue.
export function useToasts() {
  const [items, setItems] = useState([])
  const idRef = useRef(0)
  const push = useCallback((msg, icon = null, ttl = 3200) => {
    const id = ++idRef.current
    setItems((s) => [...s, { id, msg, icon }])
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), ttl)
  }, [])
  return { items, push }
}
