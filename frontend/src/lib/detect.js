// Roboflow hosted-inference client for CivicEye.
//
// This is REAL object detection — unlike the old fake code path in Report.jsx
// that stamped "pothole 89%" on ANY uploaded image. Here we send the actual
// image bytes to a hosted Roboflow model and draw back the boxes it returns.
//
// Default model: `pothole-detection-bt5rs/2` — a public Roboflow Universe
// pothole-detection model (UMKC, Roboflow 2.0 Object Detection, ~726 images).
// Users can override it with any `slug/version` model id they have access to.
//
// Hosted inference endpoint (per Roboflow docs):
//   POST https://detect.roboflow.com/{model}/{version}?api_key={KEY}
//   header: Content-Type: application/x-www-form-urlencoded
//   body:   base64 image string (NO "data:image/...;base64," prefix)
// Response JSON:
//   { predictions: [{ x, y, width, height, class, confidence }],
//     image: { width, height } }
// NOTE: x,y is the CENTER of the box (image pixels), not the top-left corner.

const KEY_STORAGE = 'civiceye_rf_key'
const MODEL_STORAGE = 'civiceye_rf_model'
const DEFAULT_MODEL = 'pothole-detection-bt5rs/2'

// ---- Config getters/setters (localStorage first, then build-time env) -------

export function getRoboflowKey() {
  try {
    const stored = localStorage.getItem(KEY_STORAGE)
    if (stored) return stored
  } catch {
    /* localStorage may be unavailable (SSR / privacy mode) */
  }
  return import.meta.env.VITE_ROBOFLOW_KEY || ''
}

export function setRoboflowKey(k) {
  try {
    if (k) localStorage.setItem(KEY_STORAGE, k)
    else localStorage.removeItem(KEY_STORAGE)
  } catch {
    /* ignore */
  }
}

export function getModel() {
  try {
    return localStorage.getItem(MODEL_STORAGE) || DEFAULT_MODEL
  } catch {
    return DEFAULT_MODEL
  }
}

export function setModel(m) {
  try {
    if (m) localStorage.setItem(MODEL_STORAGE, m)
    else localStorage.removeItem(MODEL_STORAGE)
  } catch {
    /* ignore */
  }
}

// True when a key is configured (localStorage or env). Used to decide whether
// the UI should attempt real detection or fall back to manual selection.
export function hasDetector() {
  return !!getRoboflowKey()
}

// ---- Class → CivicEye category mapping --------------------------------------
// Roboflow models return their own class names ("pothole", "Pothole", "trash"…);
// normalize them onto our three categories (see lib/constants.js).
function mapCategory(rawClass) {
  const c = String(rawClass || '').toLowerCase()
  if (c.includes('pothole')) return 'pothole'
  if (c.includes('garbage') || c.includes('trash') || c.includes('litter')) return 'garbage'
  if (c.includes('light')) return 'streetlight'
  return 'pothole' // sensible default for road-damage models
}

// ---- Image → base64 (no data: prefix) ---------------------------------------
// Roboflow wants the raw base64 string only. FileReader gives us a
// "data:...;base64,XXXX" data URL, so we strip everything up to the comma.
function fileToBase64(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new Error('Could not read image file'))
    reader.readAsDataURL(fileOrBlob)
  })
}

// ---- Main entry point -------------------------------------------------------
// Runs REAL inference against the hosted Roboflow model.
// Returns one of:
//   { configured: false, predictions: [] }                 // no API key
//   { configured: true, error: '…', predictions: [] }      // request failed
//   { configured: true, predictions: [...], imageW, imageH } // success
// where each prediction is { label, category, confidence, x, y, width, height }
// (x,y = box center in image pixels, matching Roboflow's coordinate system).
export async function detectImage(fileOrBlob) {
  const key = getRoboflowKey()
  if (!key) return { configured: false, predictions: [] }

  try {
    const base64 = await fileToBase64(fileOrBlob)
    const model = getModel()
    const url = `https://detect.roboflow.com/${model}?api_key=${encodeURIComponent(key)}`

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: base64,
    })

    if (!resp.ok) {
      const text = await resp.text().catch(() => '')
      return {
        configured: true,
        error: `Roboflow request failed (${resp.status}). ${text.slice(0, 140)}`.trim(),
        predictions: [],
      }
    }

    const data = await resp.json()
    const raw = Array.isArray(data.predictions) ? data.predictions : []

    // Normalize class → label/category and keep box geometry as-is.
    const predictions = raw.map((p) => ({
      label: p.class,
      category: mapCategory(p.class),
      confidence: p.confidence,
      x: p.x,
      y: p.y,
      width: p.width,
      height: p.height,
    }))

    // Top-confidence prediction is treated as the primary classification.
    predictions.sort((a, b) => (b.confidence || 0) - (a.confidence || 0))

    return {
      configured: true,
      predictions,
      imageW: data.image?.width,
      imageH: data.image?.height,
    }
  } catch (err) {
    return {
      configured: true,
      error: err?.message || 'Detection failed — check your connection and model id.',
      predictions: [],
    }
  }
}
