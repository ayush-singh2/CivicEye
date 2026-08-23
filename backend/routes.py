"""REST + WebSocket endpoints, backed by the normalized relational DB.
Reads use the complaint_full view (name fields); writes go to base tables with
real foreign keys. RBAC enforcement (require/scoping) is applied as the
authenticated dashboards are rebuilt; the API contract here is kept stable."""
import os
import uuid
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, UploadFile, File, Form, HTTPException, WebSocket, WebSocketDisconnect

from fastapi import Depends

from db import get_conn
from models import STATUS_FLOW, DEPARTMENT, FIELD_ROLE, SLA_HOURS, ESCALATION_LADDER, CITY_CENTERS
from dedup import find_duplicate
from ws import hub
from auth import require, get_current_user, optional_user

router = APIRouter()

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


def now():
    return datetime.now(timezone.utc)


def now_iso():
    return now().isoformat()


def new_tracking_id():
    return "CE-" + secrets.token_hex(3).upper()


def row_to_dict(row):
    return {k: row[k] for k in row.keys()}


def fetch_all(conn):
    cur = conn.execute("SELECT * FROM complaint_full ORDER BY created_at DESC")
    return [row_to_dict(r) for r in cur.fetchall()]


def fetch_events(conn, complaint_id):
    cur = conn.execute(
        """SELECT e.status, e.note, e.at, (SELECT name FROM users WHERE id = e.actor_user_id) AS actor
           FROM events e WHERE e.complaint_id = ? ORDER BY e.id ASC""", (complaint_id,))
    return [row_to_dict(r) for r in cur.fetchall()]


def log_event(conn, cid, status, note, actor_user_id=None):
    conn.execute("INSERT INTO events(complaint_id,status,note,actor_user_id,at) VALUES(?,?,?,?,?)",
                 (cid, status, note, actor_user_id, now_iso()))


def _wards(conn):
    return conn.execute(
        """SELECT w.id AS ward_id, w.name AS ward, w.lat, w.lng, w.zone_id,
                  w.city_id, ci.name AS city, z.name AS zone
           FROM wards w JOIN cities ci ON ci.id = w.city_id JOIN zones z ON z.id = w.zone_id""").fetchall()


def nearest_ward(conn, lat, lng):
    best, bd = None, 1e18
    for w in _wards(conn):
        d = (w["lat"] - lat) ** 2 + (w["lng"] - lng) ** 2
        if d < bd:
            best, bd = w, d
    return best


def dept_id_for(conn, category):
    r = conn.execute("SELECT id FROM departments WHERE category=?", (category,)).fetchone()
    return r[0] if r else None


def scoped_or_403(user, c):
    """A staff user may only act on complaints inside their operational scope:
    field→assigned to them · ward→their ward · dept→their department ·
    commissioner→their city · admin→any. Enforced server-side (defense in depth)."""
    r = user["role"]
    ok = False
    if r == "admin":
        ok = True
    elif r == "commissioner":
        ok = user.get("city_id") in (None, c["city_id"])
    elif r == "dept":
        ok = c["department_id"] == user.get("department_id")
    elif r == "ward":
        ok = c["ward_id"] == user.get("ward_id")
    elif r == "field":
        ok = c["assigned_user_id"] == user["id"]
    if not ok:
        raise HTTPException(403, "Complaint is outside your scope")


def scope_rows(user, rows):
    r = user["role"]
    if r == "admin":
        return rows
    if r == "commissioner":
        return [x for x in rows if user.get("city_id") in (None, x["city_id"])]
    if r == "dept":
        return [x for x in rows if x["department_id"] == user.get("department_id")]
    if r == "ward":
        return [x for x in rows if x["ward_id"] == user.get("ward_id")]
    if r == "field":
        return [x for x in rows if x["assigned_user_id"] == user["id"]]
    if r == "driver":
        return [x for x in rows if x["source"] == "dashcam"]
    return [x for x in rows if x["reporter_user_id"] == user["id"]]  # citizen: own reports


@router.get("/api/locate")
def locate(lat: float, lng: float):
    conn = get_conn()
    w = nearest_ward(conn, lat, lng)
    conn.close()
    return {"city": w["city"], "ward": w["ward"], "zone": w["zone"]}


@router.get("/api/complaints")
def list_complaints(city: str = None, zone: str = None, ward: str = None, category: str = None, status: str = None):
    conn = get_conn()
    rows = fetch_all(conn)
    conn.close()
    def keep(r):
        return ((not city or r["city"] == city) and (not zone or r["zone"] == zone)
                and (not ward or r["ward"] == ward) and (not category or r["category"] == category)
                and (not status or r["status"] == status))
    return [r for r in rows if keep(r)]


@router.get("/api/my/complaints")
def my_complaints(user=Depends(get_current_user)):
    """Role-scoped feed for the signed-in stakeholder's own console."""
    conn = get_conn()
    rows = fetch_all(conn)
    conn.close()
    return scope_rows(user, rows)


@router.get("/api/complaints/{tracking_id}")
def get_complaint(tracking_id: str):
    conn = get_conn()
    row = conn.execute("SELECT * FROM complaint_full WHERE tracking_id=?", (tracking_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Tracking ID not found")
    c = row_to_dict(row)
    c["events"] = fetch_events(conn, c["id"])
    conn.close()
    return c


@router.post("/api/complaints")
async def create_complaint(
    category: str = Form(...), severity: str = Form("med"),
    lat: float = Form(...), lng: float = Form(...),
    source: str = Form("upload"), locality: str = Form(None),
    image: UploadFile = File(None),
    user=Depends(optional_user),   # public civic intake; attributed if signed in
):
    conn = get_conn()

    # crowd-confirm dedup (same category within 15m of an unresolved report)
    existing = find_duplicate(fetch_all(conn), category, lat, lng)
    if existing:
        n = existing["confirm_count"] + 1
        conn.execute("UPDATE complaints SET confirm_count=? WHERE id=?", (n, existing["id"]))
        log_event(conn, existing["id"], existing["status"], f"Confirmed by {n} citizens")
        conn.commit()
        merged = row_to_dict(conn.execute("SELECT * FROM complaint_full WHERE id=?", (existing["id"],)).fetchone())
        conn.close()
        await hub.broadcast({"type": "updated", "complaint": merged})
        return {"merged": True, **merged}

    image_path = None
    if image is not None:
        ext = os.path.splitext(image.filename or "")[1] or ".jpg"
        fname = f"{uuid.uuid4().hex}{ext}"
        with open(os.path.join(UPLOAD_DIR, fname), "wb") as f:
            f.write(await image.read())
        image_path = f"/uploads/{fname}"

    w = nearest_ward(conn, lat, lng)
    did = dept_id_for(conn, category)
    from models import SLA_HOURS
    sla_h = SLA_HOURS.get(category, 72)
    sla_due = (now() + timedelta(hours=sla_h)).isoformat()
    created = now_iso()
    tid = new_tracking_id()
    loc = locality or w["ward"]

    reporter = user["id"] if user else None
    cur = conn.execute(
        """INSERT INTO complaints(tracking_id,category,severity,lat,lng,city_id,zone_id,ward_id,
           department_id,locality,status,sla_hours,sla_due,source,image_path,reporter_user_id,created_at)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (tid, category, severity, lat, lng, w["city_id"], w["zone_id"], w["ward_id"], did, loc,
         "Registered", sla_h, sla_due, source, image_path, reporter, created))
    cid = cur.lastrowid
    log_event(conn, cid, "Registered",
              f"Auto-filed via {source}; AI-classified {category}; routed to {DEPARTMENT.get(category)} · {w['ward']} ({FIELD_ROLE.get(category)})",
              reporter)
    conn.commit()
    c = row_to_dict(conn.execute("SELECT * FROM complaint_full WHERE id=?", (cid,)).fetchone())
    conn.close()
    await hub.broadcast({"type": "created", "complaint": c})
    return {"merged": False, **c}


def _get(conn, cid):
    row = conn.execute("SELECT * FROM complaint_full WHERE id=?", (cid,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Complaint not found")
    return row_to_dict(row)


async def _save_and_broadcast(conn, cid):
    conn.commit()
    c = row_to_dict(conn.execute("SELECT * FROM complaint_full WHERE id=?", (cid,)).fetchone())
    conn.close()
    await hub.broadcast({"type": "updated", "complaint": c})
    return c


@router.post("/api/complaints/{cid}/assign")
async def assign(cid: int, officer: str = Form(...), contractor: str = Form(None),
                 user=Depends(require("complaint:assign"))):
    conn = get_conn()
    c = _get(conn, cid)
    scoped_or_403(user, c)
    ou = conn.execute(
        """SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id
           WHERE u.name=? AND r.key='field'""", (officer,)).fetchone()
    co = conn.execute("SELECT id FROM contractors WHERE name=?", (contractor,)).fetchone() if contractor else None
    if not ou:
        conn.close()
        raise HTTPException(400, "Field officer not found")
    if contractor and not co:
        conn.close()
        raise HTTPException(400, "Contractor not found")
    conn.execute("UPDATE complaints SET status='Assigned', assigned_user_id=?, contractor_id=? WHERE id=?",
                 (ou[0] if ou else None, co[0] if co else None, cid))
    log_event(conn, cid, "Assigned", f"Assigned to {officer}" + (f" · {contractor}" if contractor else ""), user["id"])
    return await _save_and_broadcast(conn, cid)


@router.post("/api/complaints/{cid}/advance")
async def advance(cid: int, user=Depends(require("complaint:advance"))):
    conn = get_conn()
    c = _get(conn, cid)
    scoped_or_403(user, c)
    i = STATUS_FLOW.index(c["status"])
    if i >= len(STATUS_FLOW) - 1:
        conn.close()
        raise HTTPException(400, "Already Closed")
    nxt = STATUS_FLOW[i + 1]
    resolved = now_iso() if nxt == "Resolved" else c.get("resolved_at")
    conn.execute("UPDATE complaints SET status=?, resolved_at=? WHERE id=?", (nxt, resolved, cid))
    log_event(conn, cid, nxt, f"Status advanced to {nxt}", user["id"])
    return await _save_and_broadcast(conn, cid)


@router.post("/api/complaints/{cid}/resolve")
async def resolve(cid: int, image: UploadFile = File(None), user=Depends(require("complaint:resolve"))):
    conn = get_conn()
    c = _get(conn, cid)
    scoped_or_403(user, c)
    res_path = None
    if image is not None:
        ext = os.path.splitext(image.filename or "")[1] or ".jpg"
        fname = f"res_{uuid.uuid4().hex}{ext}"
        with open(os.path.join(UPLOAD_DIR, fname), "wb") as f:
            f.write(await image.read())
        res_path = f"/uploads/{fname}"
    conn.execute("UPDATE complaints SET status='Resolved', resolution_image=?, resolved_at=? WHERE id=?",
                 (res_path, now_iso(), cid))
    log_event(conn, cid, "Resolved", "Field officer marked resolved with photo proof", user["id"])
    return await _save_and_broadcast(conn, cid)


@router.post("/api/complaints/{cid}/upvote")
async def upvote(cid: int, user=Depends(require("complaint:upvote"))):
    conn = get_conn()
    c = _get(conn, cid)
    # one upvote per user (prevents ballot-stuffing)
    dup = conn.execute("SELECT 1 FROM upvotes WHERE complaint_id=? AND user_id=?", (cid, user["id"])).fetchone()
    if dup:
        conn.close()
        return c
    conn.execute("INSERT INTO upvotes(complaint_id,user_id,at) VALUES(?,?,?)", (cid, user["id"], now_iso()))
    conn.execute("UPDATE complaints SET upvotes=? WHERE id=?", (c["upvotes"] + 1, cid))
    return await _save_and_broadcast(conn, cid)


@router.post("/api/complaints/{cid}/escalate")
async def escalate(cid: int, user=Depends(require("complaint:escalate"))):
    conn = get_conn()
    c = _get(conn, cid)
    scoped_or_403(user, c)
    lvl = min(c["escalation_level"] + 1, len(ESCALATION_LADDER) - 1)
    conn.execute("UPDATE complaints SET escalation_level=? WHERE id=?", (lvl, cid))
    log_event(conn, cid, c["status"], f"Escalated to {ESCALATION_LADDER[lvl]}", user["id"])
    return await _save_and_broadcast(conn, cid)


@router.post("/api/complaints/{cid}/feedback")
async def feedback(cid: int, rating: int = Form(...), reopen: int = Form(0),
                   user=Depends(require("complaint:read:own"))):
    conn = get_conn()
    c = _get(conn, cid)
    if c["reporter_user_id"] != user["id"]:
        conn.close()
        raise HTTPException(403, "You can only provide feedback on your own complaint")
    if not 1 <= rating <= 5:
        conn.close()
        raise HTTPException(400, "Rating must be between 1 and 5")
    if c["status"] != "Resolved":
        conn.close()
        raise HTTPException(400, "Feedback is available only after a complaint is resolved")
    if reopen:
        conn.execute("UPDATE complaints SET status='Registered', reopened=1, citizen_rating=?, resolved_at=NULL WHERE id=?", (rating, cid))
        log_event(conn, cid, "Registered", f"Reopened by citizen (rating {rating}/5)")
    else:
        conn.execute("UPDATE complaints SET status='Closed', citizen_rating=? WHERE id=?", (rating, cid))
        log_event(conn, cid, "Closed", f"Citizen confirmed fix (rating {rating}/5)")
    return await _save_and_broadcast(conn, cid)


@router.get("/api/meta")
def meta():
    conn = get_conn()
    wards = {w["ward"]: {"city": w["city"], "zone": w["zone"], "lat": w["lat"], "lng": w["lng"]}
             for w in _wards(conn)}
    zones = sorted({(w["city"], w["zone"]) for w in _wards(conn)})
    officers = [{"name": r["name"], "role": r["role"], "email": r["email"]}
                for r in conn.execute(
                    """SELECT u.name,u.email,rl.key AS role FROM users u JOIN roles rl ON rl.id=u.role_id
                       WHERE rl.key IN ('field','ward','dept','commissioner','driver')""").fetchall()]
    conn.close()
    return {"city": "Bengaluru (demo)", "center": CITY_CENTERS["Bengaluru"],
            "zones": [{"city": city, "name": zone} for city, zone in zones],
            "wards": wards, "departments": DEPARTMENT, "sla_hours": SLA_HOURS,
            "escalation_ladder": ESCALATION_LADDER, "officers": officers,
            "status_flow": STATUS_FLOW}


@router.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await hub.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        hub.disconnect(ws)
