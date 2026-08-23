// Shared UI constants for CivicEye. Mirrors backend models.py.
import { TriangleAlert, Trash2, Lightbulb, MapPin } from 'lucide-react'

export const CATEGORIES = [
  { key: 'pothole',     label: 'Pothole',     dept: 'Public Works (Roads)',   color: '#ef4444', Icon: TriangleAlert },
  { key: 'garbage',     label: 'Garbage',     dept: 'Solid Waste Management', color: '#f59e0b', Icon: Trash2 },
  { key: 'streetlight', label: 'Streetlight', dept: 'Electrical',             color: '#38bdf8', Icon: Lightbulb },
]

export function catMeta(key) {
  return CATEGORIES.find((c) => c.key === key) || { label: key, dept: 'General', color: '#818cf8', Icon: MapPin }
}

export const STATUS_FLOW = ['Registered', 'Verified', 'Assigned', 'In-Progress', 'Resolved', 'Closed']

export const STATUS_COLOR = {
  Registered: 'blue',
  Verified: 'blue',
  Assigned: 'violet',
  'In-Progress': 'amber',
  Resolved: 'green',
  Closed: 'green',
}

export const SEVERITY_COLOR = { low: 'blue', med: 'amber', high: 'red' }

export const CHART_COLORS = ['#22c55e', '#38bdf8', '#f59e0b', '#818cf8', '#ef4444', '#2dd4bf']

// Fallback location (Bengaluru CBD) when geolocation is denied/unavailable.
export const FALLBACK_LATLNG = [12.9716, 77.5946]

// Demo capture jurisdiction — the dashcam simulator & survey driver file into the
// demo Ward Officer's ward (Indiranagar) so the full pipeline (capture → ward →
// field → resolved) is visible & connected with the seeded accounts.
export const DEMO_CAPTURE = { lat: 12.9784, lng: 77.6408, ward: 'Indiranagar' }

// Role definitions for the ops portal (mirrors research hierarchy).
export const ROLES = {
  field: { label: 'Field Officer', desc: 'Junior Engineer / Sanitary Inspector', person: 'R. Kumar' },
  ward: { label: 'Ward Officer', desc: 'Administrative ward owner', person: 'S. Reddy' },
  dept: { label: 'Department Head', desc: 'Executive Engineer', person: 'Er. P. Nair' },
  commissioner: { label: 'Commissioner', desc: 'Municipal Commissioner (IAS)', person: 'V. Iyer, IAS' },
  driver: { label: 'Survey Driver', desc: 'Municipal camera-vehicle operator', person: 'M. Das' },
}
