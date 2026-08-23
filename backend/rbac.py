"""RBAC definitions: roles, permissions, the role→permission matrix, and each
role's single scoped home. This is the source of truth seeded into the DB and
used for server-side permission checks."""

# role key -> (label, rank). Higher rank = more authority.
ROLES = {
    "citizen":      ("Resident", 0),
    "field":        ("Field Officer", 1),
    "driver":       ("Survey Driver", 1),
    "ward":         ("Ward Officer", 2),
    "dept":         ("Department Head", 3),
    "commissioner": ("Municipal Commissioner", 4),
    "admin":        ("Corporation Admin", 5),
}

# permission key -> label
PERMISSIONS = {
    "complaint:create":          "Create complaints",
    "complaint:read:own":        "Read own reports",
    "complaint:read:assigned":   "Read assigned tasks",
    "complaint:read:ward":       "Read ward complaints",
    "complaint:read:department": "Read department complaints",
    "complaint:read:city":       "Read city-wide complaints",
    "complaint:read:route":      "Read route captures",
    "complaint:assign":          "Assign complaints",
    "complaint:advance":         "Advance status",
    "complaint:resolve":         "Resolve with proof",
    "complaint:escalate":        "Escalate complaints",
    "complaint:upvote":          "Upvote complaints",
    "analytics:ward":            "Ward analytics",
    "analytics:department":      "Department analytics",
    "analytics:city":            "City analytics",
    "vehicle:operate":           "Operate survey vehicle",
    "user:manage":               "Manage users",
    "role:assign":               "Assign roles",
}

# role key -> [permission keys]
ROLE_PERMISSIONS = {
    "citizen":      ["complaint:create", "complaint:read:own", "complaint:read:city", "complaint:upvote"],
    "field":        ["complaint:read:assigned", "complaint:advance", "complaint:resolve"],
    "driver":       ["vehicle:operate", "complaint:create", "complaint:read:route"],
    "ward":         ["complaint:read:ward", "complaint:assign", "complaint:advance", "complaint:escalate", "analytics:ward"],
    "dept":         ["complaint:read:department", "complaint:escalate", "analytics:department"],
    "commissioner": ["complaint:read:city", "complaint:escalate", "analytics:city"],
    "admin":        ["user:manage", "role:assign", "complaint:read:city", "analytics:city"],
}

# role key -> its ONE scoped home route (strict; no cross-role navigation)
HOME_FOR = {
    "citizen":      "/app",
    "field":        "/portal/field",
    "driver":       "/portal/driver",
    "ward":         "/portal/ward",
    "dept":         "/portal/dept",
    "commissioner": "/portal/commissioner",
    "admin":        "/portal/admin",
}


def role_has(role_key: str, permission: str) -> bool:
    return permission in ROLE_PERMISSIONS.get(role_key, [])
