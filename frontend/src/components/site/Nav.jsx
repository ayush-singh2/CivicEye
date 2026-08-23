import { Link } from 'react-router-dom'
import { Eye, ArrowRight } from 'lucide-react'

export default function Nav() {
  return (
    <nav className="nav">
      <div className="container" style={{ paddingTop: 12 }}>
        <div className="announce" style={{ marginBottom: 4 }}>
          <Link to="/simulator"><span className="tag">New</span> AI dashcam auto-intake is live <ArrowRight size={13} /></Link>
        </div>
        <div className="nav-bar">
          <Link to="/" className="nav-logo"><Eye size={20} className="eye" /> Civic<span className="eye">Eye</span></Link>
          <div className="nav-links">
            <a href="#product">Product</a>
            <a href="#how">How it works</a>
            <a href="#impact">Impact</a>
            <a href="#faq">Resources</a>
          </div>
          <div className="nav-actions">
            <Link to="/login" className="btn ghost sm">Sign in</Link>
            <Link to="/request-demo" className="btn sm pill glow">Request a demo</Link>
          </div>
        </div>
      </div>
    </nav>
  )
}
