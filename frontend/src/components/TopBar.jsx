import { Link } from 'react-router-dom'

// Sticky header. `back` shows a link to home; `title` overrides the tagline.
export default function TopBar({ back = true, title }) {
  return (
    <div className="topbar">
      {back && <Link to="/" className="back">‹ Home</Link>}
      <div style={{ marginLeft: back ? 6 : 0 }}>
        <div className="logo">Civic<span className="eye">Eye</span></div>
        <div className="tagline">{title || 'See it. Snap it. Fixed.'}</div>
      </div>
    </div>
  )
}
