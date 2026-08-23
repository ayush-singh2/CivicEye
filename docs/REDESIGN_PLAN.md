# CivicEye — Ground-Up Redesign & Re-Architecture Plan

Senior design doc for rebuilding CivicEye correctly: a **real relational database for everything**,
**strict role-based access control (RBAC)** where each stakeholder sees only their own console, a
**Corporation Admin** to manage users/roles, and a **premium refined-dark** visual system (no neon green).

## Why we're rebuilding (what's wrong today)
1. **Broken RBAC** — a shared ops sidebar let every staff role open every dashboard (a driver could see the field officer's console). That is not access control.
2. **No real user database** — users lived in an in-memory dict; nothing persisted, no roles/permissions model.
3. **Visual** — the dark+green theme reads as amateur: green over-used as brand, flat surfaces, weak motion.

---

## 1. Database (SQLite, fully normalized) — build this first

One `civiceye.db` with real foreign keys + constraints. Seeded from a `schema.sql` + `seed`.

### Tables
```
cities(id, name, lat, lng)
zones(id, city_id→cities, name)
wards(id, city_id→cities, zone_id→zones, name, lat, lng, population)
departments(id, name, category)                    -- pothole→PWD, garbage→SWM, streetlight→Electrical
contractors(id, name)

roles(id, key UNIQUE, label, rank)                 -- citizen,field,ward,dept,commissioner,driver,admin
permissions(id, key UNIQUE, label)
role_permissions(role_id→roles, permission_id→permissions)   -- the RBAC matrix

users(id, email UNIQUE, name, password_hash, salt,
      role_id→roles, city_id→cities NULL, ward_id→wards NULL,
      department_id→departments NULL, created_at)

complaints(id, tracking_id UNIQUE, category, severity, lat, lng,
      city_id→cities, zone_id→zones, ward_id→wards, department_id→departments,
      locality, status, escalation_level, confirm_count, upvotes,
      reporter_score, sla_hours, sla_due, resolution_image, citizen_rating,
      reopened, source, created_at, resolved_at,
      reporter_user_id→users NULL, assigned_user_id→users NULL, contractor_id→contractors NULL)

events(id, complaint_id→complaints, status, note, actor_user_id→users NULL, at)
upvotes(id, complaint_id→complaints, user_id→users, at, UNIQUE(complaint_id,user_id))
```
Access layer: a thin `db.py` (connection + `schema.sql` init) and small repository helpers. Swappable to
Postgres later (same schema). All timestamps ISO-UTC.

---

## 2. RBAC — strict per-role, enforced server-side

### Roles & their ONE home (scoped — no cross-role navigation)
| Role | Home route | Sees only |
|------|-----------|-----------|
| citizen | `/app` | Their city's public feed + their own reports |
| field | `/portal/field` | Tasks **assigned to them**; resolve-with-photo |
| ward | `/portal/ward` | **Their ward** queue, SLA-at-risk, assign/escalate |
| dept | `/portal/dept` | **Their department** analytics + backlog |
| commissioner | `/portal/commissioner` | **City-wide** KPIs, league table, escalations |
| driver | `/portal/driver` | Their survey vehicle + route captures only |
| admin | `/portal/admin` | User & role management + org oversight |

### Permission keys (role_permissions matrix)
`complaint:create`, `complaint:read:own`, `complaint:read:assigned`, `complaint:read:ward`,
`complaint:read:department`, `complaint:read:city`, `complaint:read:route`,
`complaint:assign`, `complaint:advance`, `complaint:resolve`, `complaint:escalate`, `complaint:upvote`,
`analytics:ward`, `analytics:department`, `analytics:city`, `vehicle:operate`,
`user:manage`, `role:assign`.

| Role | Permissions |
|------|-------------|
| citizen | create, read:own, read:city(public), upvote |
| field | read:assigned, advance, resolve |
| ward | read:ward, assign, advance, escalate, analytics:ward |
| dept | read:department, escalate, analytics:department |
| commissioner | read:city, escalate, analytics:city |
| driver | vehicle:operate, create(dashcam), read:route |
| admin | user:manage, role:assign, read:city, analytics:city |

### Enforcement
- **Server:** every protected endpoint runs `require(permission)` derived from the JWT's role → looked up in `role_permissions`. Data is **scoped** (a ward officer's list query is filtered to `ward_id = user.ward_id`; a field officer's to `assigned_user_id = user.id`). The client is never trusted for scope.
- **Client:** `RequireRole roles={['ward']}` (exact role, not "any staff"). Each portal renders its **own** nav config only. A commissioner literally has no link — and no access — to the field console.
- **Deny by default**; admins may assign roles only at/below their rank; every role change writes an `events`-style audit row.

---

## 3. Login & navigation

- **`/login`** → a **"Municipal Corporation" access portal**: a grid of **stakeholder cards** (Commissioner · Department Head · Ward Officer · Field Officer · Survey Driver · Corporation Admin) + a separate **Resident** entry. Each card → a focused sign-in (email/password + one-click demo account) → routed to that role's **single** dashboard.
- **Role-scoped shell:** replace the shared `OpsShell` nav with a **per-role nav config** (`NAV_BY_ROLE[role]`). Sidebar shows only that role's sections + profile/sign-out. No role can see another's menu.
- **Admin console** (`/portal/admin`): users table (create/invite, assign role, set ward/department), role→permission viewer, org-wide KPI snapshot.

---

## 4. Premium refined-dark design system (no neon green)

**Principle:** cool navy canvas, layered **glass** surfaces, ONE sophisticated brand accent
(**electric indigo → violet**), green demoted to a mere *status* color. Depth via elevation + soft glow,
not harsh borders. Tasteful 150–600ms motion.

### Tokens
```css
/* canvas + glass surfaces (cool navy, elevation = lighter) */
--bg:#070B14; --bg-2:#0A1120;
--surface:#0E1728; --surface-2:#141F36; --surface-3:#1C2A46;
--glass:rgba(20,31,54,.55);            /* + backdrop-filter: blur(14px) saturate(140%) */
--line:rgba(255,255,255,.07); --line-2:rgba(255,255,255,.12);
--hl-top:inset 0 1px 0 rgba(255,255,255,.06);   /* tactile top edge */

/* text */
--text:#EAF0FB; --muted:#94A6C8; --muted-2:#5A6A88;

/* brand accent — electric indigo → violet (this is the identity, NOT green) */
--accent:#6E8BFF; --accent-2:#A78BFA; --accent-cyan:#57D8FF;
--accent-grad:linear-gradient(120deg,#6E8BFF,#A78BFA);
--accent-fg:#0A0E1A; --accent-glow:0 0 0 1px rgba(110,139,255,.25),0 10px 30px rgba(110,139,255,.22);

/* semantic status only (green is a status, never the brand) */
--ok:#34D399; --warn:#FBBF24; --danger:#F87171; --info:#57D8FF;

/* depth */
--shadow:0 18px 50px rgba(3,6,15,.55),0 4px 12px rgba(3,6,15,.4);
--radius:16px; --radius-sm:11px;
```
- **Typography:** Space Grotesk (display) · Inter (UI/body) · Fira Code (data/IDs). Fluid `clamp()` headings, negative tracking, tabular numerals in tables.
- **Glass cards:** `background:var(--glass); backdrop-filter:blur(14px); border:1px solid var(--line); box-shadow:var(--shadow),var(--hl-top);` with an accent-gradient hairline on featured cards.
- **Motion:** entrances fade+`y:16` 450ms `cubic-bezier(.16,1,.3,1)`; hover lifts (`translateY(-2px)`+glow), never layout-shift; `:focus-visible` accent ring; animated KPI count-ups; page-transition crossfade; `prefers-reduced-motion` respected.
- **Category colors** (data only): pothole `#F87171`, garbage `#FBBF24`, streetlight `#57D8FF`.
- **Status colors:** open→info, in-progress→warn, resolved/closed→`--ok`, breached→danger, escalated→accent-2.

---

## 5. Page inventory (scoped per role)
- **Citizen `/app`** — municipality feed (glass complaint cards), report, track, detail modal. (Redesigned to the new system.)
- **Field `/portal/field`** — my-tasks board, resolve-with-photo, personal stats. *(only)*
- **Ward `/portal/ward`** — ward queue + SLA-at-risk + assign/escalate + ward KPIs. *(only)*
- **Dept `/portal/dept`** — department analytics, contractor scorecards, aging. *(only)*
- **Commissioner `/portal/commissioner`** — city command center (map, league table, escalations, trends). *(only)*
- **Driver `/portal/driver`** — 3D survey drive + route-capture cards. *(only)*
- **Admin `/portal/admin`** — users & roles management + oversight. *(only)*
- **Marketing `/`** — homepage restyled to the new tokens.

---

## 6. Build plan (phases)
1. **Database** — `schema.sql`, `db.py`, repositories, `seed.py` (cities/zones/wards/departments/roles/permissions/users/complaints). Verify FKs.
2. **Auth + RBAC backend** — users from DB, `require(permission)` dependency, scoped queries, role→home. Port existing complaint/analytics routes onto the repository layer + scoping.
3. **Design system** — new `theme.css` tokens + primitives (GlassCard, Button, Reveal, KPI, DataTable, Badge) refactored to the new look. Framer-motion polish.
4. **Login portal** — stakeholder cards + per-role sign-in + demo accounts.
5. **Role-scoped shells + dashboards** — `NAV_BY_ROLE`; rebuild each of the 7 dashboards on the new system, each strictly isolated. Fan out per-dashboard to agents against the fixed design system.
6. **Admin console** — user/role management UI on real endpoints.
7. **Citizen app + marketing restyle** to the new tokens.
8. **Verify** — RBAC tests (each role can reach ONLY its route; cross-access 403/redirect), Playwright flows, screenshots at 375/768/1024/1440, zero console errors.

## 7. Migration notes
- Replace in-memory `auth.py` USERS with DB-backed users; keep JWT (claims: sub, role) but resolve permissions from DB.
- Retire the shared `OpsShell` all-roles nav → `RoleShell` with `NAV_BY_ROLE`.
- Tighten `RequireRole` to exact-role; add a permission-aware API guard server-side (defense in depth).
- Keep tracking IDs, WebSocket live updates, the 3D scene, and Roboflow detection — restyle, don't rewrite.

## 8. Definition of done
Each stakeholder logs in from a card and reaches **only** its console; no role can open another's (server-enforced); users/roles/permissions live in the DB with real FKs; the UI reads as a polished premium product (glass, indigo/violet accent, smooth motion) at all breakpoints with zero console errors.
