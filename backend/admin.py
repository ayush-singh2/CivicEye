"""Corporation Admin endpoints — user & role management. Guarded by RBAC
permissions (user:manage / role:assign) so only an admin token can reach them."""
import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from db import get_conn
from auth import require
from rbac import ROLES, ROLE_PERMISSIONS

router = APIRouter(prefix="/api/admin")


@router.get("/users")
def list_users(user=Depends(require("user:manage"))):
    conn = get_conn()
    rows = conn.execute(
        """SELECT u.id, u.email, u.name, r.key AS role, r.label AS role_label,
                  ci.name AS city, w.name AS ward, d.name AS department, u.created_at
           FROM users u
           JOIN roles r ON r.id = u.role_id
           LEFT JOIN cities ci ON ci.id = u.city_id
           LEFT JOIN wards w ON w.id = u.ward_id
           LEFT JOIN departments d ON d.id = u.department_id
           ORDER BY r.rank DESC, u.name""").fetchall()
    conn.close()
    return [{k: r[k] for k in r.keys()} for r in rows]


@router.get("/roles")
def list_roles(user=Depends(require("user:manage"))):
    return [{"key": k, "label": lbl, "rank": rank, "permissions": ROLE_PERMISSIONS.get(k, [])}
            for k, (lbl, rank) in ROLES.items()]


class RoleChange(BaseModel):
    role: str


class CityIn(BaseModel):
    name: str
    lat: float
    lng: float


class ZoneIn(BaseModel):
    city_id: int
    name: str


class ZoneUpdate(BaseModel):
    name: str


class WardIn(BaseModel):
    city_id: int
    zone_id: int
    name: str
    lat: float
    lng: float
    population: int = 0


class WardUpdate(BaseModel):
    name: str
    lat: float
    lng: float
    population: int = 0


class DepartmentIn(BaseModel):
    name: str
    category: str


class DepartmentUpdate(BaseModel):
    name: str


class ContractorIn(BaseModel):
    name: str


def _rows(conn, query, params=()):
    return [{k: row[k] for k in row.keys()} for row in conn.execute(query, params).fetchall()]


def _exists(conn, table, record_id, label):
    row = conn.execute(f"SELECT 1 FROM {table} WHERE id=?", (record_id,)).fetchone()
    if not row:
        raise HTTPException(404, f"{label} not found")


def _zone_in_city(conn, zone_id, city_id):
    row = conn.execute("SELECT city_id FROM zones WHERE id=?", (zone_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Zone not found")
    if row["city_id"] != city_id:
        raise HTTPException(400, "Zone does not belong to the specified city")


def _commit_or_409(conn):
    try:
        conn.commit()
    except sqlite3.IntegrityError as exc:
        conn.rollback()
        raise HTTPException(409, "A record with those unique values already exists") from exc


def _name_available(conn, table, name, record_id=None):
    sql = f"SELECT 1 FROM {table} WHERE name=?"
    params = (name,)
    if record_id is not None:
        sql += " AND id!=?"
        params += (record_id,)
    if conn.execute(sql, params).fetchone():
        raise HTTPException(409, "A record with this name already exists")


@router.post("/users/{uid}/role")
def change_role(uid: int, body: RoleChange, user=Depends(require("role:assign"))):
    if body.role not in ROLES:
        raise HTTPException(400, "Unknown role")
    # separation of duties: may only assign at/below own rank
    my_rank = ROLES.get(user["role"], ("", 0))[1]
    if ROLES[body.role][1] > my_rank:
        raise HTTPException(403, "Cannot assign a role above your authority")
    conn = get_conn()
    rid = conn.execute("SELECT id FROM roles WHERE key=?", (body.role,)).fetchone()
    if not rid:
        conn.close()
        raise HTTPException(404, "Role not found")
    conn.execute("UPDATE users SET role_id=? WHERE id=?", (rid[0], uid))
    conn.commit()
    conn.close()
    return {"ok": True, "user_id": uid, "role": body.role}


# ---- master data ----------------------------------------------------------
# These routes keep geographic and routing reference data manageable without
# exposing write access outside the existing corporation-admin permission.
@router.get("/cities")
def list_cities(user=Depends(require("user:manage"))):
    conn = get_conn()
    out = _rows(conn, "SELECT id,name,lat,lng FROM cities ORDER BY name")
    conn.close()
    return out


@router.post("/cities")
def create_city(body: CityIn, user=Depends(require("user:manage"))):
    conn = get_conn()
    _name_available(conn, "cities", body.name)
    cur = conn.execute("INSERT INTO cities(name,lat,lng) VALUES(?,?,?)", (body.name, body.lat, body.lng))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,name,lat,lng FROM cities WHERE id=?", (cur.lastrowid,))[0]
    conn.close()
    return out


@router.put("/cities/{city_id}")
def update_city(city_id: int, body: CityIn, user=Depends(require("user:manage"))):
    conn = get_conn()
    _exists(conn, "cities", city_id, "City")
    _name_available(conn, "cities", body.name, city_id)
    conn.execute("UPDATE cities SET name=?,lat=?,lng=? WHERE id=?", (body.name, body.lat, body.lng, city_id))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,name,lat,lng FROM cities WHERE id=?", (city_id,))[0]
    conn.close()
    return out


@router.get("/zones")
def list_zones(city_id: int = None, user=Depends(require("user:manage"))):
    conn = get_conn()
    sql = "SELECT z.id,z.city_id,c.name AS city,z.name FROM zones z JOIN cities c ON c.id=z.city_id"
    params = ()
    if city_id is not None:
        sql += " WHERE z.city_id=?"; params = (city_id,)
    out = _rows(conn, sql + " ORDER BY c.name,z.name", params)
    conn.close()
    return out


@router.post("/zones")
def create_zone(body: ZoneIn, user=Depends(require("user:manage"))):
    conn = get_conn()
    _exists(conn, "cities", body.city_id, "City")
    duplicate = conn.execute("SELECT 1 FROM zones WHERE city_id=? AND name=?", (body.city_id, body.name)).fetchone()
    if duplicate:
        conn.close(); raise HTTPException(409, "A zone with this name already exists in the city")
    cur = conn.execute("INSERT INTO zones(city_id,name) VALUES(?,?)", (body.city_id, body.name))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,city_id,name FROM zones WHERE id=?", (cur.lastrowid,))[0]
    conn.close()
    return out


@router.put("/zones/{zone_id}")
def update_zone(zone_id: int, body: ZoneUpdate, user=Depends(require("user:manage"))):
    conn = get_conn()
    _exists(conn, "zones", zone_id, "Zone")
    city_id = conn.execute("SELECT city_id FROM zones WHERE id=?", (zone_id,)).fetchone()["city_id"]
    duplicate = conn.execute("SELECT 1 FROM zones WHERE city_id=? AND name=? AND id!=?", (city_id, body.name, zone_id)).fetchone()
    if duplicate:
        conn.close(); raise HTTPException(409, "A zone with this name already exists in the city")
    conn.execute("UPDATE zones SET name=? WHERE id=?", (body.name, zone_id))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,city_id,name FROM zones WHERE id=?", (zone_id,))[0]
    conn.close()
    return out


@router.get("/wards")
def list_wards(city_id: int = None, user=Depends(require("user:manage"))):
    conn = get_conn()
    sql = """SELECT w.id,w.city_id,w.zone_id,c.name AS city,z.name AS zone,w.name,w.lat,w.lng,w.population
             FROM wards w JOIN cities c ON c.id=w.city_id JOIN zones z ON z.id=w.zone_id"""
    params = ()
    if city_id is not None:
        sql += " WHERE w.city_id=?"; params = (city_id,)
    out = _rows(conn, sql + " ORDER BY c.name,z.name,w.name", params)
    conn.close()
    return out


@router.post("/wards")
def create_ward(body: WardIn, user=Depends(require("user:manage"))):
    conn = get_conn()
    _exists(conn, "cities", body.city_id, "City")
    _zone_in_city(conn, body.zone_id, body.city_id)
    cur = conn.execute("INSERT INTO wards(city_id,zone_id,name,lat,lng,population) VALUES(?,?,?,?,?,?)",
                       (body.city_id, body.zone_id, body.name, body.lat, body.lng, body.population))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,city_id,zone_id,name,lat,lng,population FROM wards WHERE id=?", (cur.lastrowid,))[0]
    conn.close()
    return out


@router.put("/wards/{ward_id}")
def update_ward(ward_id: int, body: WardUpdate, user=Depends(require("user:manage"))):
    conn = get_conn()
    _exists(conn, "wards", ward_id, "Ward")
    # A ward's city/zone is immutable once records reference it; moving it
    # would make historical complaint geography internally inconsistent.
    conn.execute("UPDATE wards SET name=?,lat=?,lng=?,population=? WHERE id=?",
                 (body.name, body.lat, body.lng, body.population, ward_id))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,city_id,zone_id,name,lat,lng,population FROM wards WHERE id=?", (ward_id,))[0]
    conn.close()
    return out


@router.get("/departments")
def list_departments(user=Depends(require("user:manage"))):
    conn = get_conn()
    out = _rows(conn, "SELECT id,name,category FROM departments ORDER BY name")
    conn.close()
    return out


@router.post("/departments")
def create_department(body: DepartmentIn, user=Depends(require("user:manage"))):
    conn = get_conn()
    _name_available(conn, "departments", body.name)
    cur = conn.execute("INSERT INTO departments(name,category) VALUES(?,?)", (body.name, body.category))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,name,category FROM departments WHERE id=?", (cur.lastrowid,))[0]
    conn.close()
    return out


@router.put("/departments/{department_id}")
def update_department(department_id: int, body: DepartmentUpdate, user=Depends(require("user:manage"))):
    conn = get_conn()
    _exists(conn, "departments", department_id, "Department")
    _name_available(conn, "departments", body.name, department_id)
    # Category is immutable because existing complaints reference this routing
    # department and its SLA/category mapping.
    conn.execute("UPDATE departments SET name=? WHERE id=?", (body.name, department_id))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,name,category FROM departments WHERE id=?", (department_id,))[0]
    conn.close()
    return out


@router.get("/contractors")
def list_contractors(user=Depends(require("user:manage"))):
    conn = get_conn()
    out = _rows(conn, "SELECT id,name FROM contractors ORDER BY name")
    conn.close()
    return out


@router.post("/contractors")
def create_contractor(body: ContractorIn, user=Depends(require("user:manage"))):
    conn = get_conn()
    _name_available(conn, "contractors", body.name)
    cur = conn.execute("INSERT INTO contractors(name) VALUES(?)", (body.name,))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,name FROM contractors WHERE id=?", (cur.lastrowid,))[0]
    conn.close()
    return out


@router.put("/contractors/{contractor_id}")
def update_contractor(contractor_id: int, body: ContractorIn, user=Depends(require("user:manage"))):
    conn = get_conn()
    _exists(conn, "contractors", contractor_id, "Contractor")
    _name_available(conn, "contractors", body.name, contractor_id)
    conn.execute("UPDATE contractors SET name=? WHERE id=?", (body.name, contractor_id))
    _commit_or_409(conn)
    out = _rows(conn, "SELECT id,name FROM contractors WHERE id=?", (contractor_id,))[0]
    conn.close()
    return out
