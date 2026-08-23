import { Link } from 'react-router-dom'
import { Eye } from 'lucide-react'

const COLS = [
  { h: 'Solutions by role', links: ['City Manager', 'Public Works Director', 'Ward Officer', 'Commissioner'] },
  { h: 'By agency type', links: ['City', 'County', 'State', 'Special District'] },
  { h: 'Product', links: ['Live map', 'Analytics', 'Dashcam intake', 'Public tracker'] },
  { h: 'Company', links: ['About', 'Case studies', 'Careers', 'Contact'] },
]

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="nav-logo" style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 19 }}>
              <Eye size={20} style={{ color: 'var(--brand)' }} /> Civic<span style={{ color: 'var(--brand)' }}>Eye</span>
            </div>
            <p className="muted small" style={{ marginTop: 12, maxWidth: 260, lineHeight: 1.6 }}>
              AI-powered civic reporting & resolution for modern cities. See it → Snap it → Fixed.
            </p>
            <div className="row" style={{ gap: 8, marginTop: 16 }}>
              <span className="badge">WCAG 2.1 AA</span>
              <span className="badge">SOC 2</span>
              <span className="badge">StateRAMP</span>
            </div>
          </div>
          {COLS.map((c) => (
            <div key={c.h}>
              <h5>{c.h}</h5>
              {c.links.map((l) => <a key={l} href="#">{l}</a>)}
            </div>
          ))}
        </div>
        <div className="footer-bottom">
          <span>© 2026 CivicEye · Team AyurNova · SIH 2025</span>
          <div className="row" style={{ gap: 18 }}>
            <a href="#" style={{ padding: 0 }}>Accessibility</a>
            <a href="#" style={{ padding: 0 }}>Privacy</a>
            <a href="#" style={{ padding: 0 }}>Security</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
