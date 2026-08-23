"""Seed a realistic city dataset so every dashboard looks production-grade.
Generates ~75 complaints across all wards/zones/categories and the full
lifecycle (open, assigned, in-progress, resolved, closed, escalated, reopened).

Run:  python seed.py
"""
import random
import secrets
from datetime import datetime, timedelta, timezone

from db import get_conn, init_db
from models import (
    WARDS, CATEGORIES, DEPARTMENT, SLA_HOURS, OFFICERS, CONTRACTORS,
    ESCALATION_LADDER, STATUS_FLOW, ward_zone, ward_city, BASE_SCORE,
)

random.seed(42)  # reproducible demo

SEVERITIES = ["low", "med", "high"]
FIELD_OFFICERS = [o["name"] for o in OFFICERS if o["role"] == "field"]

# Weight so the map has clear hotspots. Bengaluru (primary demo city) is densest;
# other cities get lighter coverage so reverse-geocode always finds live data.
_BENGALURU = {
    "BTM Layout": 5, "Koramangala": 4, "Whitefield": 4, "Yelahanka": 4,
    "Indiranagar": 3, "Jayanagar": 3, "Rajajinagar": 2, "Vijayanagar": 2,
    "Malleshwaram": 2, "Hebbal": 2, "CV Raman Nagar": 1, "RT Nagar": 1,
}
WARD_WEIGHTS = dict(_BENGALURU)
for _w, _m in WARDS.items():
    if _m["city"] != "Bengaluru":
        WARD_WEIGHTS[_w] = 2  # every other-city ward gets a few complaints
CATEGORY_WEIGHTS = {"pothole": 5, "garbage": 4, "streetlight": 3}


def now():
    return datetime.now(timezone.utc)


def weighted(d):
    items, weights = zip(*d.items())
    return random.choices(items, weights=weights, k=1)[0]


def jitter(v, amt=0.006):
    return v + random.uniform(-amt, amt)


def run():
    init_db()
    conn = get_conn()
    conn.execute("DELETE FROM events")
    conn.execute("DELETE FROM complaints")

    N = 130
    for _ in range(N):
        ward = weighted(WARD_WEIGHTS)
        w = WARDS[ward]
        zone = ward_zone(ward)
        city = ward_city(ward)
        category = weighted(CATEGORY_WEIGHTS)
        severity = random.choices(SEVERITIES, weights=[2, 3, 2])[0]
        dept = DEPARTMENT[category]
        sla_h = SLA_HOURS[category]
        source = random.choices(["dashcam", "upload"], weights=[3, 2])[0]

        # created 0..30 days ago
        age_h = random.uniform(1, 30 * 24)
        created = now() - timedelta(hours=age_h)
        sla_due = created + timedelta(hours=sla_h)

        # Decide a lifecycle outcome based on age.
        # Older complaints are more likely resolved/closed.
        p = min(0.95, age_h / (sla_h * 1.5))
        roll = random.random()
        assigned_to = None
        contractor = None
        escalation = 0
        resolution_image = None
        rating = None
        reopened = 0
        resolved_at = None

        if roll < p * 0.55:
            status = random.choice(["Resolved", "Closed"])
        elif roll < p * 0.8:
            status = "In-Progress"
        elif roll < p:
            status = "Assigned"
        else:
            status = random.choice(["Registered", "Verified"])

        # Fill dependent fields
        if status in ("Assigned", "In-Progress", "Resolved", "Closed"):
            assigned_to = random.choice(FIELD_OFFICERS)
            contractor = random.choice(CONTRACTORS)
        if status in ("Resolved", "Closed"):
            # resolved somewhere between created and now
            res_offset = random.uniform(sla_h * 0.4, sla_h * 1.6)
            resolved_at = created + timedelta(hours=res_offset)
            if resolved_at > now():
                resolved_at = now() - timedelta(hours=random.uniform(1, 10))
            resolution_image = None
        if status == "Closed":
            rating = random.choices([2, 3, 4, 5], weights=[1, 2, 4, 5])[0]
            if rating <= 2 and random.random() < 0.5:
                reopened = 1
                status = "Registered"
                resolved_at = None
        # Escalation: some breached-and-open complaints escalate up the ladder.
        breached = now() > sla_due and status not in ("Resolved", "Closed")
        if breached and random.random() < 0.6:
            escalation = random.randint(1, len(ESCALATION_LADDER) - 1)

        tid = "CE-" + secrets.token_hex(3).upper()
        lat, lng = jitter(w["lat"]), jitter(w["lng"])
        confirm = random.choices([1, 1, 1, 2, 3, 5], weights=[5, 4, 3, 2, 1, 1])[0]
        upvotes = random.choices([0, 1, 3, 7, 15, 42], weights=[4, 4, 3, 2, 1, 1])[0]

        cur = conn.execute(
            """INSERT INTO complaints
               (tracking_id, category, severity, lat, lng, city, zone, ward, locality, upvotes,
                image_path, status, department, assigned_to, contractor, escalation_level,
                confirm_count, reporter_score, sla_hours, sla_due, resolution_image, citizen_rating,
                reopened, source, created_at, resolved_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (tid, category, severity, lat, lng, city, zone, ward, ward, upvotes,
             None, status, dept, assigned_to, contractor, escalation,
             confirm, BASE_SCORE, sla_h, sla_due.isoformat(), resolution_image, rating,
             reopened, source, created.isoformat(),
             resolved_at.isoformat() if resolved_at else None),
        )
        cid = cur.lastrowid

        # Build a plausible event trail up to current status.
        reached = STATUS_FLOW[: STATUS_FLOW.index(status) + 1] if status in STATUS_FLOW else ["Registered"]
        t = created
        for st in reached:
            note = {
                "Registered": f"Auto-filed via {source}; routed to {dept} · {ward}",
                "Verified": "Server re-verified detection",
                "Assigned": f"Assigned to {assigned_to or 'field officer'}",
                "In-Progress": "Work started on site",
                "Resolved": "Marked resolved with photo proof",
                "Closed": f"Citizen confirmed fix (rating {rating or 4}/5)",
            }.get(st, st)
            conn.execute(
                "INSERT INTO events (complaint_id, status, note, actor, at) VALUES (?,?,?,?,?)",
                (cid, st, note, "system", t.isoformat()),
            )
            t = t + timedelta(hours=random.uniform(2, 20))
        if escalation:
            conn.execute(
                "INSERT INTO events (complaint_id, status, note, actor, at) VALUES (?,?,?,?,?)",
                (cid, status, f"SLA breached — escalated to {ESCALATION_LADDER[escalation]}", "system", now().isoformat()),
            )

    conn.commit()
    total = conn.execute("SELECT COUNT(*) FROM complaints").fetchone()[0]
    conn.close()
    print(f"Seeded {total} complaints across {len(WARDS)} wards / {len(set(ward_zone(w) for w in WARDS))} zones.")


if __name__ == "__main__":
    run()
