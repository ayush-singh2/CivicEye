"""Build and populate the unified relational database (civiceye_v2.db) from
schema.sql. Real FKs across cities/zones/wards/departments/roles/permissions/
users/complaints/events/upvotes. Run:  python seed_v2.py"""
import os, sqlite3, secrets, hashlib, random
from datetime import datetime, timedelta, timezone

from models import (
    WARDS, CITY_CENTERS, DEPARTMENT, SLA_HOURS, CONTRACTORS,
    ESCALATION_LADDER, STATUS_FLOW, ward_zone, ward_city,
)
from rbac import ROLES, PERMISSIONS, ROLE_PERMISSIONS

random.seed(42)
DB = os.path.join(os.path.dirname(__file__), "civiceye_v2.db")
SCHEMA = os.path.join(os.path.dirname(__file__), "schema.sql")
DEMO_PW = "demo1234"


def hash_pw(pw):
    salt = secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 100_000).hex()
    return salt, h


def now():
    return datetime.now(timezone.utc)


def run():
    if os.path.exists(DB):
        os.remove(DB)
    conn = sqlite3.connect(DB)
    conn.execute("PRAGMA foreign_keys = ON")
    with open(SCHEMA) as f:
        conn.executescript(f.read())
    cur = conn.cursor()

    # cities
    city_id = {}
    for name, (lat, lng) in CITY_CENTERS.items():
        cur.execute("INSERT INTO cities(name,lat,lng) VALUES(?,?,?)", (name, lat, lng))
        city_id[name] = cur.lastrowid

    # zones (unique per city) + wards
    zone_id = {}
    ward_id = {}
    for wname, w in WARDS.items():
        cname = w["city"]
        zkey = (cname, w["zone"])
        if zkey not in zone_id:
            cur.execute("INSERT INTO zones(city_id,name) VALUES(?,?)", (city_id[cname], w["zone"]))
            zone_id[zkey] = cur.lastrowid
        cur.execute("INSERT INTO wards(city_id,zone_id,name,lat,lng,population) VALUES(?,?,?,?,?,?)",
                    (city_id[cname], zone_id[zkey], wname, w["lat"], w["lng"], w["population"]))
        ward_id[wname] = cur.lastrowid

    # departments + contractors
    dept_id = {}
    for cat, dname in DEPARTMENT.items():
        cur.execute("INSERT INTO departments(name,category) VALUES(?,?)", (dname, cat))
        dept_id[cat] = cur.lastrowid
    contractor_id = {}
    for c in CONTRACTORS:
        cur.execute("INSERT INTO contractors(name) VALUES(?)", (c,))
        contractor_id[c] = cur.lastrowid

    # roles + permissions + matrix
    role_id = {}
    for key, (label, rank) in ROLES.items():
        cur.execute("INSERT INTO roles(key,label,rank) VALUES(?,?,?)", (key, label, rank))
        role_id[key] = cur.lastrowid
    perm_id = {}
    for key, label in PERMISSIONS.items():
        cur.execute("INSERT INTO permissions(key,label) VALUES(?,?)", (key, label))
        perm_id[key] = cur.lastrowid
    for rkey, perms in ROLE_PERMISSIONS.items():
        for p in perms:
            cur.execute("INSERT INTO role_permissions(role_id,permission_id) VALUES(?,?)",
                        (role_id[rkey], perm_id[p]))

    # demo staff users (one per role, password demo1234), with scoped assignments
    def add_user(email, name, rkey, city=None, ward=None, dept_cat=None):
        salt, h = hash_pw(DEMO_PW)
        cur.execute(
            """INSERT INTO users(email,name,password_hash,salt,role_id,city_id,ward_id,department_id,created_at)
               VALUES(?,?,?,?,?,?,?,?,?)""",
            (email, name, h, salt, role_id[rkey],
             city_id.get(city) if city else None,
             ward_id.get(ward) if ward else None,
             dept_id.get(dept_cat) if dept_cat else None,
             now().isoformat()))
        return cur.lastrowid

    field_uid = add_user("field@city.gov", "R. Kumar", "field", city="Bengaluru", ward="Indiranagar", dept_cat="pothole")
    add_user("field2@city.gov", "L. Fernandes", "field", city="Bengaluru", ward="Jayanagar", dept_cat="garbage")
    add_user("ward@city.gov", "S. Reddy", "ward", city="Bengaluru", ward="Indiranagar")
    add_user("dept@city.gov", "Er. P. Nair", "dept", city="Bengaluru", dept_cat="pothole")
    add_user("commissioner@city.gov", "V. Iyer, IAS", "commissioner", city="Bengaluru")
    add_user("driver@city.gov", "M. Das", "driver", city="Bengaluru")
    add_user("admin@city.gov", "A. Menon", "admin", city="Bengaluru")

    field_uids = [r[0] for r in cur.execute("SELECT id FROM users WHERE role_id=?", (role_id["field"],)).fetchall()]

    # complaints (multi-city, full lifecycle) with FKs + events + upvotes
    SEV = ["low", "med", "high"]
    ward_weight = {}
    beng = {"BTM Layout": 5, "Koramangala": 4, "Whitefield": 4, "Yelahanka": 4, "Indiranagar": 3,
            "Jayanagar": 3, "Rajajinagar": 2, "Vijayanagar": 2, "Malleshwaram": 2, "Hebbal": 2,
            "CV Raman Nagar": 1, "RT Nagar": 1}
    for wn, wm in WARDS.items():
        ward_weight[wn] = beng.get(wn, 2)
    wnames = list(ward_weight); wweights = [ward_weight[w] for w in wnames]
    cat_choices = ["pothole", "garbage", "streetlight"]; cat_w = [5, 4, 3]

    for _ in range(130):
        wn = random.choices(wnames, weights=wweights)[0]
        wm = WARDS[wn]; cname = ward_city(wn); zkey = (cname, ward_zone(wn))
        cat = random.choices(cat_choices, weights=cat_w)[0]
        sev = random.choices(SEV, weights=[2, 3, 2])[0]
        sla_h = SLA_HOURS[cat]
        source = random.choices(["dashcam", "upload"], weights=[3, 2])[0]
        age_h = random.uniform(1, 30 * 24)
        created = now() - timedelta(hours=age_h)
        sla_due = created + timedelta(hours=sla_h)
        p = min(0.95, age_h / (sla_h * 1.5)); roll = random.random()
        assigned = contractor = resolved_at = None; esc = 0; rating = None; reopened = 0
        if roll < p * 0.55: status = random.choice(["Resolved", "Closed"])
        elif roll < p * 0.8: status = "In-Progress"
        elif roll < p: status = "Assigned"
        else: status = random.choice(["Registered", "Verified"])
        if status in ("Assigned", "In-Progress", "Resolved", "Closed"):
            assigned = random.choice(field_uids); contractor = random.choice(CONTRACTORS)
        if status in ("Resolved", "Closed"):
            resolved_at = created + timedelta(hours=random.uniform(sla_h * 0.4, sla_h * 1.4))
            if resolved_at > now(): resolved_at = now() - timedelta(hours=random.uniform(1, 8))
        if status == "Closed":
            rating = random.choices([2, 3, 4, 5], weights=[1, 2, 4, 5])[0]
            if rating <= 2 and random.random() < 0.5: reopened = 1; status = "Registered"; resolved_at = None
        if now() > sla_due and status not in ("Resolved", "Closed") and random.random() < 0.6:
            esc = random.randint(1, len(ESCALATION_LADDER) - 1)
        tid = "CE-" + secrets.token_hex(3).upper()
        lat = wm["lat"] + random.uniform(-.006, .006); lng = wm["lng"] + random.uniform(-.006, .006)
        confirm = random.choices([1, 1, 1, 2, 3, 5], weights=[5, 4, 3, 2, 1, 1])[0]
        upv = random.choices([0, 1, 3, 7, 15, 42], weights=[4, 4, 3, 2, 1, 1])[0]
        cur.execute(
            """INSERT INTO complaints(tracking_id,category,severity,lat,lng,city_id,zone_id,ward_id,
               department_id,locality,status,escalation_level,confirm_count,upvotes,sla_hours,sla_due,
               citizen_rating,reopened,source,assigned_user_id,contractor_id,created_at,resolved_at)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (tid, cat, sev, lat, lng, city_id[cname], zone_id[zkey], ward_id[wn], dept_id[cat], wn,
             status, esc, confirm, upv, sla_h, sla_due.isoformat(), rating, reopened, source,
             assigned, contractor_id.get(contractor) if contractor else None,
             created.isoformat(), resolved_at.isoformat() if resolved_at else None))
        cid = cur.lastrowid
        t = created
        for st in STATUS_FLOW[: STATUS_FLOW.index(status) + 1] if status in STATUS_FLOW else ["Registered"]:
            cur.execute("INSERT INTO events(complaint_id,status,note,at) VALUES(?,?,?,?)",
                        (cid, st, st, t.isoformat())); t += timedelta(hours=random.uniform(2, 18))

    conn.commit()
    counts = {t: conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
              for t in ["cities", "zones", "wards", "departments", "roles", "permissions",
                        "role_permissions", "users", "complaints", "events"]}
    conn.close()
    print("Built civiceye_v2.db:", counts)


if __name__ == "__main__":
    run()
