// CivicEye marketing homepage — production-grade gov-tech landing.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, Check, Camera, Cpu, LayoutDashboard, Wrench, Activity,
  MapPin, BarChart3, Timer, Route, Trash2, Building2, ShieldCheck, Plus,
  Star, Users, Zap, Bell,
} from 'lucide-react'
import Nav from '../components/site/Nav.jsx'
import Footer from '../components/site/Footer.jsx'
import { Reveal, RevealGroup, RevealItem, BrowserFrame } from '../components/site/primitives.jsx'

const M = '/mockups'

const CITIES = ['Bengaluru', 'Pune', 'Indore', 'Surat', 'Kochi', 'Jaipur', 'Nagpur', 'Bhopal']

const FEATURES = [
  { n: '01', icon: Camera, t: 'Report from anywhere', proof: 'Phone photo, one-tap upload, or passive dashcam — no forms, no phone trees.',
    bullets: ['One-tap citizen photo reports', 'Passive dashcam auto-capture while driving', 'Auto-geotag + crowd-confirm duplicates'], img: `${M}/map.png`, url: 'civiceye.gov/report' },
  { n: '02', icon: Cpu, t: 'AI reads, tags, and routes every report', proof: 'The AI classifies the issue, scores severity, and routes it to the right department automatically.',
    bullets: ['Pothole / garbage / streetlight classification', 'Auto-route to PWD, Sanitation or Electrical', 'Per-category SLA timers start instantly'], img: `${M}/ward.png`, url: 'civiceye.gov/ops/ward', flip: true },
  { n: '03', icon: LayoutDashboard, t: 'One command center for every officer', proof: 'Role-based consoles from field engineer to Commissioner — same data, the right altitude.',
    bullets: ['Field: my tasks + resolve with photo proof', 'Ward: SLA-at-risk dispatch & assignment', 'Commissioner: city-wide KPIs & escalations'], img: `${M}/commissioner.png`, url: 'civiceye.gov/ops/commissioner' },
  { n: '04', icon: Activity, t: 'Residents track every fix in real time', proof: 'A public tracking ID and live timeline keep residents informed — and trust rising.',
    bullets: ['Registered → Resolved live timeline', 'Feedback-gated closure + reopen', 'Public city map of every complaint'], img: `${M}/field.png`, url: 'civiceye.gov/track', flip: true },
]

const BENTO = [
  { icon: MapPin, t: 'Live city map', d: 'Every complaint as a live pin, clustered by hotspot and severity.', lg: true, img: `${M}/map.png` },
  { icon: BarChart3, t: 'Analytics', d: 'SLA compliance, MTTR, aging buckets & ward league tables.' },
  { icon: Timer, t: 'SLA & escalation', d: 'Per-category timers auto-escalate up the municipal ladder.' },
  { icon: Route, t: 'Auto-routing', d: 'Category → department → the right field officer, instantly.' },
  { icon: Camera, t: 'Dashcam intake', d: 'Passive detection files reports with zero taps while driving.' },
  { icon: ShieldCheck, t: 'Audit trail', d: 'Immutable, feedback-gated closure with photo proof.' },
]

const STEPS = [
  { n: '01', t: 'Report', d: 'Resident snaps a photo or the dashcam auto-detects damage.' },
  { n: '02', t: 'Route', d: 'AI classifies, scores severity and routes to the department.' },
  { n: '03', t: 'Resolve', d: 'The field officer acts and closes with photo proof.' },
  { n: '04', t: 'Track', d: 'The resident watches it move to Resolved in real time.' },
]

const STATS = [
  { v: '4.2d', l: 'Avg resolution time' },
  { v: '312K', l: 'Reports resolved' },
  { v: '40%', l: 'Faster response' },
  { v: '99.9%', l: 'Platform uptime' },
]

const COMPARE = [
  ['AI photo & dashcam intake', true, false, false],
  ['Auto-routing to departments', true, false, true],
  ['Real-time resident tracking', true, false, false],
  ['Role-based command center', true, false, true],
  ['SLA auto-escalation ladder', true, false, false],
  ['WCAG 2.1 AA accessible', true, false, false],
]

const FAQS = [
  ['How does procurement work?', 'CivicEye supports RFP responses, sole-source justifications and standard government contract vehicles. Request a demo and our team will guide your procurement path.'],
  ['Is it secure and compliant?', 'The platform targets SOC 2 and StateRAMP, with role-based access control, an immutable audit trail, and WCAG 2.1 AA accessibility. Data residency options are available.'],
  ['How long is implementation?', 'A single city can be live in weeks: configure zones/wards, import departments, and onboard staff by invitation. No app-store deployment — it runs as a PWA on any phone.'],
  ['Does it integrate with our systems?', 'Yes — an open API and webhook layer let CivicEye plug into existing ERP, CRM and grievance systems (e.g. Swachhata / CPGRAMS-style workflows).'],
]

function Tabs() {
  const items = [
    { k: 'Command center', img: `${M}/commissioner.png`, url: 'civiceye.gov/ops/commissioner' },
    { k: 'Dispatch', img: `${M}/ward.png`, url: 'civiceye.gov/ops/ward' },
    { k: 'City map', img: `${M}/map.png`, url: 'civiceye.gov/map' },
  ]
  const [i, setI] = useState(0)
  return (
    <>
      <div className="tabs">
        {items.map((it, idx) => (
          <button key={it.k} className={`tab ${i === idx ? 'active' : ''}`} onClick={() => setI(idx)}>{it.k}</button>
        ))}
      </div>
      <Reveal><BrowserFrame src={items[i].img} url={items[i].url} alt={items[i].k} /></Reveal>
    </>
  )
}

function FAQItem({ q, a }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`faq-item ${open ? 'open' : ''}`}>
      <button className="faq-q" onClick={() => setOpen(!open)}>{q}<Plus size={18} /></button>
      <div className="faq-a">{a}</div>
    </div>
  )
}

export default function Home() {
  return (
    <div className="site">
      <div className="site-glow" />
      <Nav />

      {/* Hero */}
      <header className="container hero">
        <div className="hero-grid">
          <div>
            <Reveal><span className="eyebrow"><Activity size={13} /> AI-powered civic operations</span></Reveal>
            <Reveal delay={0.05}><h1>Fix your city faster — and earn residents' <span className="grad">trust</span> doing it.</h1></Reveal>
            <Reveal delay={0.1}><p className="sub">Residents report potholes, garbage and broken streetlights from their phone or dashcam. Your officers resolve them from one AI command center.</p></Reveal>
            <Reveal delay={0.15}>
              <div className="hero-cta">
                <Link to="/request-demo" className="btn lg pill glow">Request a demo <ArrowRight size={17} /></Link>
                <Link to="/simulator" className="btn lg ghost pill">See how it works</Link>
              </div>
            </Reveal>
            <Reveal delay={0.2}>
              <div className="hero-trust">
                <div className="avatars"><span>B</span><span>P</span><span>I</span><span>S</span></div>
                Trusted by 40+ municipal teams
              </div>
            </Reveal>
          </div>
          <Reveal delay={0.15}><BrowserFrame src={`${M}/commissioner.png`} url="civiceye.gov/ops/commissioner" alt="CivicEye command center" tilt /></Reveal>
        </div>
      </header>

      {/* Logo cloud */}
      <section className="section tight">
        <div className="container">
          <p className="center muted small" style={{ marginBottom: 22 }}>Serving 340M+ residents across India's smart cities</p>
          <div className="marquee">
            <div className="marquee-track">
              {[...CITIES, ...CITIES].map((c, i) => (
                <span key={i} className="logo-chip"><Building2 size={17} /> {c} Municipal Corp.</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="section" id="product">
        <div className="container">
          <div className="section-head">
            <Reveal><span className="eyebrow">The problem</span></Reveal>
            <Reveal delay={0.05}><h2>Civic complaints get lost between phone trees and spreadsheets.</h2></Reveal>
            <Reveal delay={0.1}><p>Fewer than 40% of residents rate their local government positively. Reports vanish into silos, resolution is slow and opaque, and trust erodes with every unfixed pothole.</p></Reveal>
          </div>
        </div>
      </section>

      {/* Feature rows */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          {FEATURES.map((f) => (
            <div key={f.n} className={`frow ${f.flip ? 'flip' : ''}`}>
              <Reveal>
                <div>
                  <span className="frow-step">{f.n}</span>
                  <h3>{f.t}</h3>
                  <p className="proof">{f.proof}</p>
                  <ul>{f.bullets.map((b) => <li key={b}><Check size={17} /> {b}</li>)}</ul>
                </div>
              </Reveal>
              <Reveal delay={0.1} className="frow-media"><BrowserFrame src={f.img} url={f.url} alt={f.t} /></Reveal>
            </div>
          ))}
        </div>
      </section>

      {/* Bento */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <Reveal><span className="eyebrow">One platform</span></Reveal>
            <Reveal delay={0.05}><h2>Everything a city needs to see it and fix it.</h2></Reveal>
          </div>
          <RevealGroup className="bento">
            {BENTO.map((b) => (
              <RevealItem key={b.t} className={`b ${b.lg ? 'lg' : ''}`}>
                <div className="top-hl" />
                <div className="b-ic"><b.icon size={20} /></div>
                <h4>{b.t}</h4>
                <p>{b.d}</p>
                {b.lg && <div style={{ marginTop: 18 }}><BrowserFrame src={b.img} url="civiceye.gov/map" alt="Live map" /></div>}
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* Showcase tabs */}
      <section className="section" id="how">
        <div className="container">
          <div className="section-head">
            <Reveal><span className="eyebrow">Product tour</span></Reveal>
            <Reveal delay={0.05}><h2>Real consoles, real workflows.</h2></Reveal>
          </div>
          <Tabs />
        </div>
      </section>

      {/* How it works */}
      <section className="section">
        <div className="container">
          <div className="section-head"><Reveal><h2>From reported to resolved.</h2></Reveal></div>
          <RevealGroup className="steps">
            {STEPS.map((s) => (
              <RevealItem key={s.n} className="step">
                <div className="n">{s.n}</div><h4>{s.t}</h4><p>{s.d}</p>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* Impact */}
      <section className="section impact" id="impact">
        <div className="container">
          <RevealGroup className="stats">
            {STATS.map((s) => (
              <RevealItem key={s.l} className="stat"><div className="v">{s.v}</div><div className="l">{s.l}</div></RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* Testimonial */}
      <section className="section">
        <div className="container quote">
          <Reveal><blockquote>"CivicEye turned a black-box complaint line into a live map our whole team works from. Residents finally see their reports move."</blockquote></Reveal>
          <Reveal delay={0.1}><div className="by"><b>Commissioner's Office</b> · Smart City Program · pilot deployment</div></Reveal>
        </div>
      </section>

      {/* Comparison */}
      <section className="section">
        <div className="container">
          <div className="section-head"><Reveal><h2>Why cities switch to CivicEye.</h2></Reveal></div>
          <Reveal>
            <table className="cmp">
              <thead>
                <tr><th>Capability</th><th className="us c">CivicEye</th><th className="c">Phone + spreadsheets</th><th className="c">Legacy 311</th></tr>
              </thead>
              <tbody>
                {COMPARE.map(([label, a, b, c]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td className="c us">{a ? <Check size={17} className="yes" /> : '—'}</td>
                    <td className="c">{b ? <Check size={17} className="yes" /> : <span className="no">—</span>}</td>
                    <td className="c">{c ? <Check size={17} className="yes" /> : <span className="no">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="section" id="faq">
        <div className="container">
          <div className="section-head"><Reveal><span className="eyebrow">FAQ</span></Reveal><Reveal delay={0.05}><h2>Answers for buyers.</h2></Reveal></div>
          <div className="faq">{FAQS.map(([q, a]) => <FAQItem key={q} q={q} a={a} />)}</div>
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container">
          <Reveal>
            <div className="cta-band">
              <h2>Ready to fix your city faster?</h2>
              <p>See CivicEye on your city's data in a 20-minute demo.</p>
              <div className="row" style={{ justifyContent: 'center', gap: 12, marginTop: 24 }}>
                <Link to="/request-demo" className="btn lg pill glow">Request a demo <ArrowRight size={17} /></Link>
                <Link to="/login" className="btn lg ghost pill">Sign in</Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <Footer />
    </div>
  )
}
