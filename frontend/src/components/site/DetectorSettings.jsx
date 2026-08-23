// DetectorSettings — small modal to configure the REAL Roboflow detector.
//
// Lets the user paste their Roboflow *Private API key* and (optionally) override
// the model id. Persists via detect.js setters (localStorage). Purely local —
// the key never leaves the browser except to call Roboflow's inference API.
import { useState } from 'react'
import { X, KeyRound, CheckCircle2 } from 'lucide-react'
import { getRoboflowKey, setRoboflowKey, getModel, setModel, hasDetector } from '../../lib/detect'

export default function DetectorSettings({ onClose, onSaved }) {
  const [key, setKey] = useState(getRoboflowKey())
  const [model, setModelId] = useState(getModel())
  const connected = hasDetector()

  function save() {
    setRoboflowKey(key.trim())
    setModel(model.trim())
    onSaved?.()
    onClose?.()
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 16,
        background: 'rgba(6,9,15,.6)', backdropFilter: 'blur(4px)',
      }}
    >
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 440, position: 'relative' }}
      >
        <button
          className="btn ghost sm"
          onClick={onClose}
          style={{ position: 'absolute', top: 10, right: 10 }}
          aria-label="Close"
        >
          <X size={16} />
        </button>

        <div className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <KeyRound size={18} />
          <strong>Real AI detection settings</strong>
        </div>

        <div className="row" style={{ marginBottom: 12 }}>
          {connected ? (
            <span className="badge green"><CheckCircle2 size={13} /> Detector: connected</span>
          ) : (
            <span className="badge">Not configured</span>
          )}
        </div>

        <ol className="muted small" style={{ margin: '0 0 14px', paddingLeft: 18, lineHeight: 1.6 }}>
          <li>Create a free account at <strong>roboflow.com</strong></li>
          <li>Go to <strong>Settings → API Keys</strong> and copy your <strong>Private API Key</strong></li>
          <li>Paste it below</li>
        </ol>

        <label className="field">
          <span className="lbl">Roboflow Private API key</span>
          <input
            className="input"
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="rf_xxxxxxxxxxxxxxxxxxxx"
            autoComplete="off"
          />
        </label>

        <label className="field">
          <span className="lbl">Model id (optional override)</span>
          <input
            className="input"
            type="text"
            value={model}
            onChange={(e) => setModelId(e.target.value)}
            placeholder="pothole-detection-bt5rs/2"
          />
          <span className="muted small">Format: <code>slug/version</code>. Default is a public pothole model.</span>
        </label>

        <div className="row" style={{ gap: 8, marginTop: 4 }}>
          <button className="btn block" onClick={save}>Save</button>
        </div>
      </div>
    </div>
  )
}
