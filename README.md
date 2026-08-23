# CivicEye 👁️

**AI-Powered Passive Civic Damage Reporting & Live Complaint Tracking System**
SIH 2025 · PS `CE-25-SMARTCITY` · Team AyurNova (#88228)

> See it → Snap it → Fixed. Phone-only, city-agnostic, open-source.

CivicEye is a production-shaped civic-complaint platform with three surfaces:
1. **Citizen app** — one-tap photo reporting + live complaint tracking.
2. **Dashcam Driving Simulator (3D first-person)** — drive through a 3D city in a driver's-eye view;
   the dashcam AI boxes potholes/garbage/broken-lights on the road ahead and files complaints with **zero taps**.
3. **Municipal Ops Portal** — a role-based command center (Field Officer → Ward Officer → Department
   Head → Commissioner) modeled on the real Indian ULB hierarchy, with SLAs, escalation, and analytics.

See **[`docs/PRD.md`](docs/PRD.md)** for the full spec, research foundation, API contract, and demo script.

---

## Prototype scope
AI **detection** runs in **simulation/demo mode** (a reliable scripted/proximity overlay). Everything
else — filing, geotagging, ward/zone/department routing, crowd-confirm dedup, escalation ladder, SLA
timers, feedback-gated closure, live tracking, and all analytics — is really implemented. Production
would swap in YOLOv8 + TensorFlow.js trained on RDD2022.

## Stack
- **Backend:** FastAPI + SQLite + WebSocket (Python)
- **Frontend:** Vite + React PWA · Three.js / react-three-fiber (3D simulator) · React-Leaflet (maps) · Recharts (charts) · lucide-react (icons)
- **Design:** dark command-center theme (slate + status-green), Inter / Fira Code

---

## Run it (two terminals)

### 1. Backend → http://localhost:8000
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python seed.py            # 75-complaint realistic dataset across 12 wards / 4 zones
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend → http://localhost:5173
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. For a real phone camera + GPS, open
**http://<laptop-LAN-IP>:5173** on a phone on the same Wi-Fi.

> **Camera/GPS note:** browsers allow camera+geolocation only on `localhost` or `https`. The **Dashcam
> Simulator** needs no camera — it drives over a map — so it's the most reliable thing to record.

---

## Sign in (demo accounts)
- **Staff:** `/login` → "Staff / government" → one-click demo accounts, or email +
  `demo1234`: `field@city.gov` · `ward@city.gov` · `dept@city.gov` · `commissioner@city.gov` ·
  **`driver@city.gov`** (survey-vehicle operator). Role comes from a **signed JWT**; `/ops/*` is guarded.
- **Citizen:** `/signup` self-serve (role hard-locked to `citizen`). After sign-in, citizens land on
  **`/community`** — their municipality feed (real GPS → reverse-geocoded → nearest seeded city).

## Real pothole detection (Roboflow) — 2-minute setup
Detection uses a **real hosted model** (`pothole-detection-bt5rs/2`). To enable it:
1. Create a free account at **roboflow.com**.
2. **Settings → API Keys** → copy your **Private API Key**.
3. In the app, open **Report → Detector settings** and paste the key (stored in your browser).
   Now uploading a photo runs real inference and draws real bounding boxes. Without a key, the app
   is **honest** — it lets you pick a category manually and shows *no* fake percentage.

## What's real now
- **Multi-city:** 5 municipalities (Bengaluru, Delhi, Mumbai, Pune, Hyderabad); GPS reverse-geocode maps a resident to their city's live complaints.
- **Complaint cards:** problem image/illustration + locality, status, SLA, upvotes, progress bar; click → detail modal with timeline, registered date, upvotes, progress %.
- **Upvotes:** `POST /api/complaints/{id}/upvote`.
- **Survey Driver role:** 3D vehicle drives the city, auto-captures damage on its route → cards.

## Routes / screens
| Path | Screen |
|------|--------|
| `/` | **Marketing homepage** (hero, mockups, features, bento, pricing/demo, FAQ) |
| `/login`, `/signup`, `/request-demo` | Role choice · citizen/staff auth · demo lead form |
| `/report`, `/track`, `/success`, `/map` | Citizen app |
| `/simulator` | **Dashcam driving simulator (flagship)** |
| `/ops` | Ops role picker |
| `/ops/field` | Field Officer (JE / Sanitary Inspector) |
| `/ops/ward` | Ward Officer (dispatch + SLA-at-risk) |
| `/ops/dept` | Department Head (analytics) |
| `/ops/commissioner` | Commissioner (city command center) |

**Simulator controls:** Click **Start driving**, then `W A S D` / arrow keys. Drive toward a hazard on
the road → the dashcam AI boxes it and auto-files. (Needs WebGL — runs best on a real GPU at 60fps.)

---

## Recording the demo
1. `python seed.py` for a populated map + dashboards.
2. Two browser windows side-by-side (e.g. Simulator + Commissioner) for the live-update beat.
3. Follow the 7-beat script in `docs/PRD.md` §5. Money shots: driving auto-files pins **live** on the
   Commissioner map; ward officer assigns → field officer resolves → citizen tracker updates live;
   SLA breach → escalate → lands on Commissioner's desk.

## Reset demo data
```bash
cd backend && source .venv/bin/activate && python seed.py
```
