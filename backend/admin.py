"""Corporation Admin endpoints — user & role management. Guarded by RBAC
permissions (user:manage / role:assign) so only an admin token can reach them."""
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
