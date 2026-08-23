# CivicEye — Product Reference Doc (PRD v2)

> **AI-Powered Passive Civic Damage Reporting & Live Complaint Tracking System**
> SIH 2025 · PS `CE-25-SMARTCITY` · Theme: Smart Cities & Clean/Green Governance
> Team **AyurNova** (#88228) — Ayush Singh, Siddant H, Somen Sagar D, Sripriya, Vedant Soni, Venkata Yaswanth

This is the reference we build against. **v2** upgrades the prototype from a demo into a
production-shaped platform: a **drivable dashcam simulator** over a real city map, and a **role-based
municipal command center** modeled on how Indian Urban Local Bodies (ULBs) actually work.

AI *detection* runs in **demo/simulation mode** (reliable for video); everything around it — filing,
routing, escalation, SLA, analytics, live tracking — is really implemented.

---

## 1. Research foundation (what makes v2 accurate)

Built on deep research into Indian municipal governance and real 311/smart-city dashboards. Sources
include CPGRAMS, Swachhata-MoHUA (SBM), BBMP Sahaaya 2.0, MCD311, Boston CityScore, NYC311, SeeClickFix,
FixMyStreet, and Smart-Cities ICCC command centers.

**Municipal hierarchy modeled (three role classes + vendor):**
- **ELECTED** (Mayor, Corporators) — oversight only.
- **ADMIN** (Municipal Commissioner → Zonal Deputy Commissioner → Ward Officer) — routing & escalation.
- **TECHNICAL / FIELD** (Executive Engineer → Assistant Engineer → **Junior Engineer / Sanitary Inspector**) — the resolvers.
- **VENDOR** — contractors who do the physical repair.

**Escalation ladder (time-triggered on SLA breach):**
`Junior Engineer / Sanitary Inspector → Assistant Engineer → Executive Engineer → Zonal Deputy Commissioner → Municipal Commissioner`

**Geography:** City → **Zone** → **Ward** (12 wards across 4 zones in the demo, each with population & centroid).

**Category → Department → SLA:**
| Category | Department | Ground officer | SLA (demo) |
|----------|-----------|----------------|-----------|
| Pothole | Public Works (Roads) | Junior Engineer | 120h (5d) |
| Garbage | Solid Waste Management | Sanitary Inspector | 24h |
| Streetlight | Electrical | Electrical JE | 72h (3d) |

**Lifecycle (feedback-gated closure + reopen, per Swachhata/BBMP 2.0):**
`Registered → Verified → Assigned → In-Progress → Resolved → Closed` (+ Reopen, + Escalate).

---

## 2. Product surface (what's built)

### A. Citizen app (mobile-first)
- **Report** — one-tap photo → simulated AI classify → auto-geotag → file → tracking ID + civic score + badge.
- **Track** — live status timeline by tracking ID (WebSocket); **confirm-fix / reopen** feedback.
- **City live map** — all complaints as pins (color=category, size=confirmations, faded=resolved), live.

### B. Dashcam Driving Simulator (flagship — 3D first-person)
- **3D driver's-eye view** (Three.js / react-three-fiber): drive through a dusk city with WASD / arrow keys — asphalt road, lane markings, lit buildings, glowing street lamps, endless recycling world.
- **3D civic hazards on the road** (sculpted potholes, garbage piles, broken streetlights). When one enters the dashcam's range, an **AI bounding box** appears in-scene ("Pothole 0.92") and it **auto-files a real complaint** (`source=dashcam`) that instantly appears on every dashboard.
- Cockpit HUD: speedometer, live auto-file counter + feed, detection flash. Fire-once + re-arm hysteresis. The frame loop runs entirely on refs (no React re-render in the hot path).

### C. Municipal Ops Portal (role-based command center)
Same live data, four altitudes (research: "same data, different altitude"):
1. **Field Officer** (JE/Sanitary Inspector) — *My Tasks* queue sorted by SLA urgency; Start; **Resolve-with-photo** (mandatory proof); job detail + stepper; personal performance.
2. **Ward Officer** — HERO **SLA-at-risk exception list** (not chronological); assign to field officers; escalate breached; ward queue; category/status charts; **staff workload balancing**.
3. **Department Head** (Executive Engineer) — departmental KPI scorecard; department comparison; created-vs-resolved trend; status funnel; **contractor performance**; backlog aging buckets.
4. **Commissioner** (IAS) — city command center: 5-KPI band, **live pin map**, **ward accountability league table**, **escalations on my desk**, trend, category donut + zone bars, SLA-by-department.

### Out of scope (roadmap): real YOLOv8/TF.js model, PostGIS, auth, multilingual, open API, real cloud.

---

## 3. Architecture

Two processes. Frontend derives the API base from the current host (works on laptop and phone/LAN).

```
React PWA (Vite :5173) ──REST──▶ FastAPI (:8000) ──▶ SQLite (complaints, events)
        ▲     │                        │
        │     └── WebSocket /ws ◀── broadcast create/updated
        └─ map / tracker / all dashboards subscribe → live UI
```

**Backend** (`backend/`): `main.py`, `db.py` (schema), `models.py` (municipal constants: zones, wards,
officers, SLA, escalation ladder), `routes.py` (CRUD + assign/advance/resolve/escalate/feedback + `/api/meta`),
`analytics.py` (overview, wards league, departments, trend, contractors), `dedup.py` (haversine), `ws.py`, `seed.py`.

**Frontend** (`frontend/src/`):
- `api.js`, `lib/{constants,geo,hooks}.js`
- `components/{ui.jsx, OpsShell.jsx, DriveController.jsx, TopBar.jsx, StatusTimeline.jsx}`
- `pages/{Landing, Report, Track, Success, MapView, Simulator, Dashcam, OpsPicker}.jsx`
- `pages/ops/{FieldOfficer, WardOfficer, DeptHead, Commissioner}.jsx`

**Design system:** dark command-center (slate `#0a0f1a` base + status-green `#22c55e`), Inter + Fira Code,
lucide-react SVG icons (no emoji), Recharts for charts, React-Leaflet for maps.

---

## 4. API contract (v2)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/meta` | city, zones, wards, departments, SLA, escalation ladder, officers |
| GET | `/api/complaints` | list (filters: zone, ward, category, status) |
| GET | `/api/complaints/{tracking_id}` | one + ordered events |
| POST | `/api/complaints` | multipart create; haversine dedup → merge; auto ward/zone/dept/SLA |
| POST | `/api/complaints/{id}/assign` | assign officer + contractor |
| POST | `/api/complaints/{id}/advance` | next status |
| POST | `/api/complaints/{id}/resolve` | resolve with photo proof |
| POST | `/api/complaints/{id}/escalate` | bump escalation ladder |
| POST | `/api/complaints/{id}/feedback` | rating; confirm-close or reopen |
| GET | `/api/analytics/overview` | city KPIs (filters: zone, category) |
| GET | `/api/analytics/wards` | ward league table (worst-first) |
| GET | `/api/analytics/departments` | per-department KPIs |
| GET | `/api/analytics/trend?days=N` | daily created vs resolved |
| GET | `/api/analytics/contractors` | vendor performance |
| WS | `/ws` | broadcast create/updated |

---

## 5. Demo video script (~3–4 min)

Pre-seed (`python seed.py`) so the map & dashboards look alive. Record with two windows for the live beat.

1. **Hook (10s):** Landing — "See it. Snap it. Fixed." Three portals: Citizen · Simulator · Ops.
2. **Dashcam simulator (45s):** Launch it. **Drive** with arrow keys across the real map. Pass a pothole → **detection flash + "Auto-filed CE-XXXX — zero taps"**, counter ticks up. Drive into 2–3 more.
3. **Commissioner command center (40s):** Open it in a 2nd window *while still driving* — new pins appear **live** on the city map; KPI band, ward accountability league, escalations queue.
4. **Citizen report + track (35s):** Report a garbage photo → tracking ID + civic score. Open Track → live timeline.
5. **The workflow across tiers (50s):** Ward Officer → **SLA-at-risk list** → assign a breached complaint to a field officer. Field Officer → **Resolve with photo**. Back on Track (citizen) → status advances **live**. Show SLA breach → **escalate** → it lands on the Commissioner's "escalations" desk.
6. **Department analytics (20s):** Dept Head → trend, contractor performance, aging buckets.
7. **Close (15s):** "Real municipal hierarchy · live map · phone-only · demo-mode AI, production-shaped." Team slide.

---

## 6. Honesty note (say in video)
"AI detection runs in **demo/simulation mode** for a reliable walkthrough; production uses YOLOv8 (server)
+ TensorFlow.js (on-device) trained on RDD2022. The municipal hierarchy, SLAs, and escalation matrix are
modeled on real Indian ULB structure (CPGRAMS, Swachhata, BBMP Sahaaya, Smart-Cities ICCC)."
