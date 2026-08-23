// Reusable marketing primitives: scroll reveals + product-mockup frames.
import { motion } from 'framer-motion'

const EASE = [0.16, 1, 0.3, 1]

// Scroll-triggered fade + slide-up. `delay` staggers siblings.
export function Reveal({ children, delay = 0, y = 24, className = '', as = 'div' }) {
  const M = motion[as] || motion.div
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.5, ease: EASE, delay }}
    >
      {children}
    </M>
  )
}

// Staggered container for lists/grids.
export function RevealGroup({ children, className = '', stagger = 0.08 }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: stagger, delayChildren: 0.05 } } }}
    >
      {children}
    </motion.div>
  )
}
export function RevealItem({ children, className = '', y = 18 }) {
  return (
    <motion.div
      className={className}
      variants={{ hidden: { opacity: 0, y }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } }}
    >
      {children}
    </motion.div>
  )
}

// macOS-style browser chrome around a product screenshot.
export function BrowserFrame({ src, alt, url = 'civiceye.gov', tilt = false, children, className = '' }) {
  return (
    <div className={`frame-wrap ${className}`}>
      <div className={`browser ${tilt ? 'tilt' : ''}`}>
        <div className="browser-bar">
          <span className="dot" style={{ background: '#ef5f57' }} />
          <span className="dot" style={{ background: '#febc2e' }} />
          <span className="dot" style={{ background: '#28c840' }} />
          <span className="url">{url}</span>
        </div>
        {src ? <img src={src} alt={alt} loading="lazy" /> : children}
      </div>
    </div>
  )
}

export function PhoneFrame({ src, alt, children }) {
  return (
    <div className="frame-wrap" style={{ display: 'inline-block' }}>
      <div className="phone">{src ? <img src={src} alt={alt} loading="lazy" /> : children}</div>
    </div>
  )
}
