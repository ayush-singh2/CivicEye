"""Analytics endpoints — KPIs, league tables, trends, aging buckets.
Metrics chosen from research §2 (SLA compliance, MTTR, aging, per-1000, etc.).
All computed in Python over SQLite rows (fine at demo scale)."""
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException

from db import get_conn
from models import WARDS, ZONES, DEPARTMENT, CATEGORIES, STATUS_FLOW
from auth import get_current_user

router = APIRouter()

OPEN_STATUSES = {"Registered", "Verified", "Assigned", "In-Progress"}
DONE_STATUSES = {"Resolved", "Closed"}


def _now():
    return datetime.now(timezone.utc)


def _parse(ts):
    try:
        return datetime.fromisoformat(ts)
    except Exception:
        return None


def _rows():
    conn = get_conn()
    cur = conn.execute("SELECT * FROM complaint_full")
    rows = [{k: r[k] for k in r.keys()} for r in cur.fetchall()]
    conn.close()
    return rows


def _analytics_user(user=Depends(get_current_user)):
    """Admit only roles with an analytics permission; scopes are applied below."""
    if not any(p.startswith("analytics:") for p in user["permissions"]):
        raise HTTPException(403, "Missing analytics permission")
    return user


def _scoped_rows(user):
    """Keep analytics data inside the authenticated user's operational scope."""
    rows = _rows()
    if user["role"] == "admin":
        return rows
    if user["role"] == "commissioner":
        return [r for r in rows if r["city_id"] == user.get("city_id")]
    if user["role"] == "dept":
        return [r for r in rows if r["department_id"] == user.get("department_id")]
    if user["role"] == "ward":
        return [r for r in rows if r["ward_id"] == user.get("ward_id")]
    raise HTTPException(403, "Analytics are not available for this role")


def _require_city_analytics(user):
    if "analytics:city" not in user["permissions"]:
        raise HTTPException(403, "Missing permission: analytics:city")


def _resolution_hours(r):
    if r.get("resolved_at") and r.get("created_at"):
        a, b = _parse(r["created_at"]), _parse(r["resolved_at"])
        if a and b:
            return (b - a).total_seconds() / 3600.0
    return None


def _sla_met(r):
    """Resolved before SLA due, or (if still open) not yet breached."""
    due = _parse(r["sla_due"])
    if r["status"] in DONE_STATUSES:
        res = _parse(r.get("resolved_at") or "")
        return bool(res and due and res <= due)
    return bool(due and _now() <= due)


def _is_breached(r):
    due = _parse(r["sla_due"])
    if r["status"] in DONE_STATUSES:
        res = _parse(r.get("resolved_at") or "")
        return bool(res and due and res > due)
    return bool(due and _now() > due)


def _filter(rows, zone=None, category=None):
    return [r for r in rows if (not zone or r["zone"] == zone) and (not category or r["category"] == category)]


@router.get("/api/analytics/overview")
def overview(zone: str = None, category: str = None, user=Depends(_analytics_user)):
    rows = _filter(_scoped_rows(user), zone, category)
    total = len(rows)
    open_ = [r for r in rows if r["status"] in OPEN_STATUSES]
    done = [r for r in rows if r["status"] in DONE_STATUSES]
    breached = [r for r in rows if _is_breached(r)]
    res_hours = [h for h in (_resolution_hours(r) for r in done) if h is not None]
    avg_res = round(sum(res_hours) / len(res_hours), 1) if res_hours else 0
    sla_ok = sum(1 for r in rows if _sla_met(r))
    ratings = [r["citizen_rating"] for r in rows if r.get("citizen_rating")]

    # aging buckets for open complaints
    buckets = {"0-1d": 0, "1-3d": 0, "3-7d": 0, "7d+": 0}
    for r in open_:
        c = _parse(r["created_at"])
        age_h = (_now() - c).total_seconds() / 3600.0 if c else 0
        if age_h <= 24: buckets["0-1d"] += 1
        elif age_h <= 72: buckets["1-3d"] += 1
        elif age_h <= 168: buckets["3-7d"] += 1
        else: buckets["7d+"] += 1

    def group(key):
        out = {}
        for r in rows:
            out[r[key]] = out.get(r[key], 0) + 1
        return out

    return {
        "total": total,
        "open": len(open_),
        "resolved": len(done),
        "breached": len(breached),
        "escalated": sum(1 for r in rows if r["escalation_level"] > 0),
        "reopened": sum(1 for r in rows if r["reopened"]),
        "sla_compliance": round(100 * sla_ok / total, 1) if total else 100,
        "avg_resolution_hours": avg_res,
        "avg_rating": round(sum(ratings) / len(ratings), 1) if ratings else None,
        "by_category": group("category"),
        "by_status": {s: sum(1 for r in rows if r["status"] == s) for s in STATUS_FLOW},
        "by_zone": group("zone"),
        "aging": buckets,
    }


@router.get("/api/analytics/wards")
def wards(user=Depends(_analytics_user)):
    """League table per ward (research §3 executive view)."""
    _require_city_analytics(user)
    rows = _scoped_rows(user)
    allowed_cities = {r["city"] for r in rows}
    if user["role"] == "commissioner" and not allowed_cities:
        conn = get_conn()
        city = conn.execute("SELECT name FROM cities WHERE id=?", (user.get("city_id"),)).fetchone()
        conn.close()
        allowed_cities = {city[0]} if city else set()
    out = []
    for name, w in WARDS.items():
        if allowed_cities and w["city"] not in allowed_cities:
            continue
        wr = [r for r in rows if r["ward"] == name]
        if not wr:
            out.append({"ward": name, "zone": w["zone"], "population": w["population"],
                        "total": 0, "open": 0, "breached": 0, "sla_compliance": 100,
                        "avg_resolution_hours": 0, "per_1000": 0})
            continue
        done = [r for r in wr if r["status"] in DONE_STATUSES]
        res_hours = [h for h in (_resolution_hours(r) for r in done) if h is not None]
        sla_ok = sum(1 for r in wr if _sla_met(r))
        out.append({
            "ward": name, "zone": w["zone"], "population": w["population"],
            "total": len(wr),
            "open": sum(1 for r in wr if r["status"] in OPEN_STATUSES),
            "breached": sum(1 for r in wr if _is_breached(r)),
            "sla_compliance": round(100 * sla_ok / len(wr), 1),
            "avg_resolution_hours": round(sum(res_hours) / len(res_hours), 1) if res_hours else 0,
            "per_1000": round(1000 * len(wr) / w["population"], 2),
        })
    out.sort(key=lambda x: (x["breached"], -x["sla_compliance"]), reverse=True)
    return out


@router.get("/api/analytics/departments")
def departments(user=Depends(_analytics_user)):
    rows = _scoped_rows(user)
    out = []
    for cat in CATEGORIES:
        dr = [r for r in rows if r["category"] == cat]
        dept = DEPARTMENT[cat]
        done = [r for r in dr if r["status"] in DONE_STATUSES]
        res_hours = [h for h in (_resolution_hours(r) for r in done) if h is not None]
        sla_ok = sum(1 for r in dr if _sla_met(r))
        out.append({
            "department": dept, "category": cat,
            "total": len(dr),
            "open": sum(1 for r in dr if r["status"] in OPEN_STATUSES),
            "resolved": len(done),
            "breached": sum(1 for r in dr if _is_breached(r)),
            "sla_compliance": round(100 * sla_ok / len(dr), 1) if dr else 100,
            "avg_resolution_hours": round(sum(res_hours) / len(res_hours), 1) if res_hours else 0,
        })
    return out


@router.get("/api/analytics/trend")
def trend(days: int = 14, user=Depends(_analytics_user)):
    """Daily created vs resolved for the last N days (time-series chart)."""
    if not 1 <= days <= 365:
        raise HTTPException(400, "days must be between 1 and 365")
    rows = _scoped_rows(user)
    today = _now().date()
    series = []
    for i in range(days - 1, -1, -1):
        day = today - timedelta(days=i)
        created = sum(1 for r in rows if _parse(r["created_at"]) and _parse(r["created_at"]).date() == day)
        resolved = sum(1 for r in rows if r.get("resolved_at") and _parse(r["resolved_at"])
                       and _parse(r["resolved_at"]).date() == day)
        series.append({"date": day.isoformat()[5:], "created": created, "resolved": resolved})
    return series


@router.get("/api/analytics/contractors")
def contractors(user=Depends(_analytics_user)):
    rows = _scoped_rows(user)
    stats = {}
    for r in rows:
        c = r.get("contractor")
        if not c:
            continue
        s = stats.setdefault(c, {"contractor": c, "jobs": 0, "resolved": 0, "breached": 0, "res_hours": []})
        s["jobs"] += 1
        if r["status"] in DONE_STATUSES:
            s["resolved"] += 1
            h = _resolution_hours(r)
            if h is not None:
                s["res_hours"].append(h)
        if _is_breached(r):
            s["breached"] += 1
    out = []
    for s in stats.values():
        rh = s.pop("res_hours")
        s["avg_resolution_hours"] = round(sum(rh) / len(rh), 1) if rh else 0
        s["sla_compliance"] = round(100 * (s["jobs"] - s["breached"]) / s["jobs"], 1) if s["jobs"] else 100
        out.append(s)
    out.sort(key=lambda x: -x["jobs"])
    return out
