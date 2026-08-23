# CivicEye — Production Website Build Plan

How we turn CivicEye from "looks like an internal tool" into a **production-grade product website**:
a real marketing homepage with polished product mockups, a role-based auth system, and a design
system with the visual craft that separates premium products (Linear/Stripe/Vercel) from student
projects. Grounded in deep research (sources at the end of each section in the research notes).

> **North star:** a city procurement officer lands on the homepage and thinks *"this is a real,
> fundable product,"* then a resident or an official can sign in to the right experience.

---

## 0. Strategic frame

CivicEye sells to **city governments** — a regulated, sales-led purchase. So the site is
**demo-first**, not self-serve pricing. Primary CTA everywhere = **"Request a demo"**; secondary =
**"See how it works"**. But we borrow the *visual polish* of PLG SaaS so it reads as a real product.
Two audiences, two front doors: **Citizens** (open, self-serve app) and **Municipal staff** (invited,
role-based command center).

---

## 1. Design System (the foundation — build this first)

The single highest-leverage work. ~30 small decisions compound into "premium." Encode as CSS tokens.

### 1.1 Color (dark gov-tech, one green accent)
```css
--bg-base:#0A0C0F; --bg-subtle:#0E1116;
--surface-1:#14181F; --surface-2:#1A1F27; --surface-3:#222831;   /* elevation = lighter, not darker */
--border-subtle:rgba(255,255,255,.06); --border-default:rgba(255,255,255,.10); --border-strong:rgba(255,255,255,.16);
--text-primary:rgba(255,255,255,.95); --text-secondary:rgba(255,255,255,.65); --text-tertiary:rgba(255,255,255,.45);
--accent:#2DD48F; --accent-hover:#34E39A; --accent-pressed:#22B87A; --accent-fg:#04140D;  /* DARK text on green */
--accent-subtle:rgba(45,212,143,.12); --accent-ring:rgba(45,212,143,.35);
--warning:#F5B14C; --danger:#F0616D; --info:#4C9AF5;
--shadow-md:0 4px 12px rgba(0,0,0,.35),0 1px 2px rgba(0,0,0,.25);
--shadow-lg:0 12px 32px rgba(0,0,0,.45),0 2px 6px rgba(0,0,0,.30);
--glow-accent:0 0 0 1px rgba(45,212,143,.20),0 8px 24px rgba(45,212,143,.18);
```
Rules: **never `#000`/`#fff`**; one accent only; near-invisible borders; soft layered shadows;
top-edge highlight `inset 0 1px 0 rgba(255,255,255,.05)` for tactile cards; subtle accent radial glow
behind hero; 3–5% noise overlay on gradients to kill banding.

### 1.2 Typography
- **Fonts:** **Inter** (or **Geist**) for UI/body + **Space Grotesk** (or General Sans) for display
  headings + **Geist Mono / IBM Plex Mono** for data/IDs/timestamps. `font-feature-settings:"tnum"` in tables.
- **Scale (1.25 major-third, 16px base):** 12 / 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48 / 60 / 72.
- **Hero:** `clamp(2.5rem, 6vw + 1rem, 4.5rem)`, line-height 1.05, letter-spacing −0.03em, weight 800, `text-wrap:balance`.
- **Body:** 16px, line-height 1.6, max 65–75ch, `--text-secondary`. Negative tracking on big headings,
  positive on uppercase eyebrows. Weights: 400 body / 500 UI / 700–800 headings. **No 300 on dark.**

### 1.3 Spacing / radius / motion
- **8pt grid:** 4/8/12/16/24/32/48/64/80/96/128/160. Section padding `clamp(4.5rem,10vw,10rem)`.
  Content max-width 1200px; prose 640–720px; gutters `clamp(16px,5vw,32px)`.
- **Spacing hierarchy** (the #1 fix): related items close (8–12px), groups far (48–96px). Card padding 24–32px.
- **Radius scale:** 4/8/12/16/24; buttons/inputs `md`, cards `lg`. Nested radius = outer − padding.
- **Motion:** durations 120–300ms; entrances 400–600ms; easing `cubic-bezier(0.16,1,0.3,1)`.
  Framer Motion reveal (fade + `y:24`→0, `once:true`, stagger 60–90ms). Hover = transform/shadow/color
  only (reserve transparent border, never reflow). `:focus-visible` ring. Respect `prefers-reduced-motion`.

### 1.4 Stack additions
`framer-motion` (reveals), keep `lucide-react` (icons — no emoji), Space Grotesk + Inter + Geist Mono via Google Fonts.

---

## 2. The Homepage (section-by-section)

Marketing route at `/` (the current app moves under `/app`, `/ops`, `/simulator`). Every section
fades/slelides in on scroll (Framer Motion, `once:true`).

1. **Sticky blurred nav** — logo · Product / Solutions / Impact / Resources · **Sign in** + **Request a demo** (filled). Slim announcement bar: "New: AI dashcam intake is live →". `backdrop-filter:blur`.
2. **Hero (split)** — eyebrow → headline → subhead → dual CTA → **product mockup** (right) → trust strip.
   - Headline: **"Fix your city faster — and earn residents' trust doing it."**
   - Subhead: *Residents report potholes, garbage and broken streetlights from their phone or dashcam. Your officers resolve them from one AI command center.*
   - CTA: **Request a demo** + **See how it works**. Beneath: "Trusted by 40+ municipal teams".
3. **Logo cloud / social proof** — animated marquee of (placeholder) municipality seals + "Serving 340M+ residents" style stat band.
4. **Problem framing (PAS)** — status quo (phone trees, silos, slow, low trust) vs the CivicEye way. Anchor stat: "<40% of residents rate local government positively."
5. **Feature rows (alternating, numbered pipeline)** — 1 Intake · 2 AI triage · 3 Command center · 4 Resolve · 5 Transparency. Each: headline + proof line + 3–4 bullets + real UI mockup on the flipping side.
6. **Bento grid** — breadth tiles: Live map · Analytics · SLA tracking · Multi-dept routing · Dashcam intake · Public status page · Escalation ladder · Audit log. Varied tile sizes, one hero 2×2.
7. **Product-screenshot showcase** — tabbed **Map / Queue / Analytics** views (real dashboard screenshots in browser frames); zoom to one workflow, annotated.
8. **How it works** — 3–4 outcome cards (Report → Route → Resolve → Track).
9. **Impact / metrics band** — big stat + label: "4.2-day avg resolution", "312K reports resolved", "40% faster response", "99.9% uptime".
10. **Testimonial / case study** — named official quote (city, title) + one hard metric.
11. **Comparison table** — CivicEye vs "Phone/email + spreadsheets" vs "Legacy 311": AI intake, dashcam, auto-routing, real-time resident tracking, RBAC, WCAG 2.1 AA.
12. **Request-a-demo band** — lead form (name, work email, city, role, message) → the gov conversion path.
13. **FAQ** — procurement, security/compliance (SOC 2, StateRAMP, CJIS, 508/WCAG), implementation, integrations.
14. **Final CTA band** — eyebrow + outcome headline + Request a demo.
15. **Mega footer** — Solutions by role / by agency type · Product · Resources · Company · Legal & Security (Accessibility statement, Privacy, Security as distinct links).

---

## 3. Product mockups / "fake screens" (the credibility engine)

We already have **real dashboards** — use them, don't fake them.

- **Capture real screenshots** of the Commissioner, Ward, Field dashboards, city map, and the 3D
  simulator (Playwright at 1440×900, dark). Store in `public/mockups/`.
- **Frame every screenshot** in a **browser chrome** component (rounded top bar, 3 traffic dots or a
  URL pill, `--surface-1` frame, `--border-subtle`, `--shadow-lg`, radius 12). Phone frame for citizen flows.
- **Backdrop:** soft accent radial glow behind each mockup; optional `perspective(1200px) rotateX(4deg)` tilt (pick one style, keep consistent). Long shots fade at bottom via `mask-image`.
- **Bento tiles** get cropped close-ups (a KPI card, the SLA-at-risk list, a map cluster) — not full screens.
- **Hero visual:** a clean, annotated map+dashboard composite (NOT a live interactive map — even Esri
  doesn't). A short muted autoplay loop of "report → route → resolved" is a stretch upgrade.

---

## 4. Auth & role-based signup

Two provisioning tracks that **never share a path** (security-critical):

| Class | Pattern | Role at creation |
|-------|---------|------------------|
| **Citizen** | open self-serve signup | hard-coded `citizen` (not user-selectable) |
| **Staff** | invite-only, role pre-assigned by admin | role fixed in the invite |

**Invariant:** no one self-selects a privileged role (self-select "Commissioner" = OWASP A01 privilege
escalation). Role lives in a **signed JWT claim**, enforced **server-side on every request** — never
trusted from a client field. Deny-by-default; admins grant only at/below their own authority; audit log.

### Screens to build
1. **Role-choice landing** (`/login`) — two cards: "I'm a Resident" vs "I'm Staff / Government".
2. **Citizen sign-up** (split-screen, brand/trust panel left) — email, password, optional name + Google.
3. **Citizen log-in** (identifier-first).
4. **Staff log-in** (centered card, work-email-first; "SSO" button as a production placeholder).
5. **Invite acceptance** (centered, pre-filled email, set password, shows who invited + which ward).
6. **Forgot password** (two steps, neutral "if that email exists…" message).
7. **First-run onboarding** — "select your city/ward" gate + a 3–5 item per-role checklist; every dashboard empty state is an onboarding surface.

### Form UX (production tells)
Single-column, labels **above** fields (never placeholder-as-label), validate **on blur** ("reward
early, punish late" for password), requirements shown up front, show/hide password, "or" divider for
SSO, submit → **loading** state (no double-submit), autofocus first field, Enter submits, `aria-invalid`
+ `aria-live` errors + focus first error. WCAG 2.1 AA.

### Post-auth redirect (role → home)
citizen→`/app/report` · field→`/ops/field` · ward→`/ops/ward` · dept→`/ops/dept` · commissioner→`/ops/commissioner`
(deep-link `redirect` overrides). One server-side role→route map.

### Stack: "Real-JWT-lite" (production-shaped, demo-simple)
Polished branded screens + real **FastAPI OAuth2 + PyJWT** against an in-memory user store; React holds
the token in context; **role read from the signed claim, not a client field**. Swap the store → Postgres
to ship. Name the production upgrade path (WorkOS for gov SSO/SCIM, or Clerk for B2C DX). State honestly:
localStorage token = XSS-readable and UI-only; real authz is server-side.

**Backend additions:** `auth.py` (`/api/auth/signup` citizen-only, `/api/auth/login` → JWT,
`/api/auth/me`, invite accept), `get_current_user` dependency, demo staff seeded with known passwords.

---

## 5. Routing / information architecture

```
/                     Marketing homepage (new)
/login                Role-choice → citizen/staff auth
/signup               Citizen signup
/request-demo         Lead form
/app                  Citizen app shell (report, track, map)   [was the citizen pages]
/simulator            3D dashcam simulator
/ops, /ops/*          Municipal command center (existing dashboards, behind staff auth)
```

---

## 6. Component inventory to build
- **Primitives:** `Button` (variants/sizes/loading), `Input`/`Field` (label, error, aria), `Badge`, `Card`, `Section` (padding+reveal), `Container`, `BrowserFrame`, `PhoneFrame`, `Marquee`, `Stat`, `Reveal` (Framer Motion wrapper), `Nav`, `Footer`.
- **Homepage sections:** `Hero`, `LogoCloud`, `ProblemBand`, `FeatureRow`, `BentoGrid`, `ShowcaseTabs`, `HowItWorks`, `ImpactBand`, `Testimonial`, `ComparisonTable`, `FAQ`, `CTABand`.
- **Auth:** `AuthLayout` (split + centered), `RoleChoice`, `SignupForm`, `LoginForm`, `StaffLogin`, `InviteAccept`, `ForgotPassword`, `OnboardingWizard`, `AuthProvider` (context + token).

---

## 7. Implementation phases
1. **Design tokens + primitives** — `theme.css` tokens, fonts, `Button/Input/Card/Section/Reveal/BrowserFrame`, Framer Motion. Refactor a couple existing dashboard bits to the new tokens as reference.
2. **Homepage** — nav + hero + footer first (the "does it look real" test), then the remaining sections top-to-bottom.
3. **Product mockups** — Playwright-capture real dashboards → frame → place in hero/bento/showcase.
4. **Auth** — backend JWT + `AuthProvider` + the 7 screens + role redirect + route guards.
5. **Onboarding + polish** — empty states, reduced-motion, responsive passes (375/768/1024/1440), a11y, Lighthouse.
6. **Verify** — Playwright across homepage + auth flows + role redirects; screenshot every breakpoint.

---

## 8. Amateur-tell checklist (gate before shipping)
No `#000`/`#fff` · one accent · near-invisible borders · soft shadows · SVG icons (no emoji) · one radius
scale · left-align body (center only short intros) · hover+focus+active on all interactives · 24–32px card
padding · spacing hierarchy (not uniform) · no 300 weight on dark · prose ≤75ch · display line-height 1.0–1.1 /
body 1.5–1.6 · negative tracking on big headings · framed screenshots (not raw) · no layout-shift hover ·
150–300ms motion · `prefers-reduced-motion` · dark text on green CTA · type-scale steps only.

---

## 9. Definition of done
A stranger believes CivicEye is a funded product; a resident can sign up and reach `/app`; a demo staff
login reaches the right command center; homepage passes Lighthouse (perf/a11y/best-practices ≥90) and
renders cleanly at 375/768/1024/1440 with zero console errors.
