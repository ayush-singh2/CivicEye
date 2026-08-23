"""Database-backed auth + RBAC. Users live in the `users` table; permissions
resolve from role_permissions. JWT carries only identity (sub, role); authority
is always looked up server-side. Security notes: JWT is signed not encrypted;
localStorage tokens are XSS-readable (UI-only) — real authz is these checks.
"""
import os
import hmac
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, HTTPException, Header, Depends
from pydantic import BaseModel

from db import get_conn
from rbac import HOME_FOR

router = APIRouter(prefix="/api/auth")

SECRET = os.environ.get("CIVICEYE_SECRET", "civiceye-dev-secret-change-in-prod")
ALGO = "HS256"
TOKEN_DAYS = 7


# ---- password hashing (stdlib, matches seed_v2) ---------------------------
def hash_pw(pw: str):
    salt = secrets.token_hex(16)
    return salt, hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 100_000).hex()


def verify_pw(pw: str, salt: str, expected: str) -> bool:
    h = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 100_000).hex()
    return hmac.compare_digest(h, expected)


# ---- tokens ---------------------------------------------------------------
def create_token(email: str, role: str) -> str:
    payload = {"sub": email, "role": role,
               "exp": datetime.now(timezone.utc) + timedelta(days=TOKEN_DAYS)}
    return jwt.encode(payload, SECRET, algorithm=ALGO)


def decode_token(token: str):
    try:
        return jwt.decode(token, SECRET, algorithms=[ALGO])
    except Exception:
        return None


# ---- user + permission loading -------------------------------------------
def _load_user(conn, email: str):
    row = conn.execute(
        """SELECT u.id, u.email, u.name, u.password_hash, u.salt, u.city_id, u.ward_id,
                  u.department_id, r.key AS role, r.label AS role_label
           FROM users u JOIN roles r ON r.id = u.role_id WHERE u.email = ?""",
        (email,)).fetchone()
    if not row:
        return None
    u = {k: row[k] for k in row.keys()}
    perms = conn.execute(
        """SELECT p.key FROM role_permissions rp
           JOIN permissions p ON p.id = rp.permission_id
           JOIN roles r ON r.id = rp.role_id WHERE r.key = ?""", (u["role"],)).fetchall()
    u["permissions"] = [p[0] for p in perms]
    u["home"] = HOME_FOR.get(u["role"], "/")
    return u


def public_user(u):
    return {k: u[k] for k in ("id", "email", "name", "role", "role_label", "city_id",
                              "ward_id", "department_id", "permissions", "home")}


# ---- dependencies ---------------------------------------------------------
def get_current_user(authorization: str = Header(None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Not authenticated")
    payload = decode_token(authorization.split(" ", 1)[1])
    if not payload:
        raise HTTPException(401, "Invalid or expired token")
    conn = get_conn()
    u = _load_user(conn, payload.get("sub"))
    conn.close()
    if not u:
        raise HTTPException(401, "User not found")
    return u


def require(permission: str):
    def dep(user=Depends(get_current_user)):
        if permission not in user["permissions"]:
            raise HTTPException(403, f"Missing permission: {permission}")
        return user
    return dep


def optional_user(authorization: str = Header(None)):
    """For endpoints that behave differently for anon vs signed-in users."""
    if not authorization:
        return None
    try:
        return get_current_user(authorization)
    except HTTPException:
        return None


# ---- request models -------------------------------------------------------
class SignupIn(BaseModel):
    email: str
    password: str
    name: str = ""


class LoginIn(BaseModel):
    email: str
    password: str


# ---- endpoints ------------------------------------------------------------
@router.post("/signup")
def signup(body: SignupIn):
    if len(body.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    conn = get_conn()
    if _load_user(conn, body.email):
        conn.close()
        raise HTTPException(400, "Email already registered")
    salt, ph = hash_pw(body.password)
    cid = conn.execute("SELECT id FROM roles WHERE key='citizen'").fetchone()[0]  # role hard-locked
    conn.execute(
        "INSERT INTO users(email,name,password_hash,salt,role_id,created_at) VALUES(?,?,?,?,?,?)",
        (body.email, body.name or body.email.split("@")[0], ph, salt, cid,
         datetime.now(timezone.utc).isoformat()))
    conn.commit()
    u = _load_user(conn, body.email)
    conn.close()
    return {"token": create_token(u["email"], u["role"]), "user": public_user(u)}


@router.post("/login")
def login(body: LoginIn):
    conn = get_conn()
    u = _load_user(conn, body.email)
    # dummy verify for unknown emails to blunt enumeration/timing
    if not u:
        verify_pw(body.password, "x" * 32, "0" * 64)
        conn.close()
        raise HTTPException(401, "Invalid email or password")
    ok = verify_pw(body.password, u["salt"], u["password_hash"])
    conn.close()
    if not ok:
        raise HTTPException(401, "Invalid email or password")
    return {"token": create_token(u["email"], u["role"]), "user": public_user(u)}


@router.get("/me")
def me(user=Depends(get_current_user)):
    return public_user(user)


@router.get("/demo-accounts")
def demo_accounts():
    conn = get_conn()
    rows = conn.execute(
        """SELECT u.email, u.name, r.key AS role, r.label
           FROM users u JOIN roles r ON r.id = u.role_id
           WHERE r.key != 'citizen' ORDER BY r.rank DESC""").fetchall()
    conn.close()
    # one per role (friendly emails), password is the shared demo password
    seen, out = set(), []
    for r in rows:
        if r["role"] in seen:
            continue
        seen.add(r["role"])
        out.append({"email": r["email"], "name": r["name"], "role": r["role"],
                    "label": r["label"], "password": "demo1234"})
    return out
