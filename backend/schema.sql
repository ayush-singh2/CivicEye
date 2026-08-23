-- CivicEye — unified relational schema (SQLite). Real FKs + constraints.
PRAGMA foreign_keys = ON;

-- ---- geography -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS cities (
  id   INTEGER PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  lat  REAL NOT NULL,
  lng  REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS zones (
  id      INTEGER PRIMARY KEY,
  city_id INTEGER NOT NULL REFERENCES cities(id),
  name    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wards (
  id         INTEGER PRIMARY KEY,
  city_id    INTEGER NOT NULL REFERENCES cities(id),
  zone_id    INTEGER NOT NULL REFERENCES zones(id),
  name       TEXT NOT NULL,
  lat        REAL NOT NULL,
  lng        REAL NOT NULL,
  population INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS departments (
  id       INTEGER PRIMARY KEY,
  name     TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL              -- pothole | garbage | streetlight
);

CREATE TABLE IF NOT EXISTS contractors (
  id   INTEGER PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

-- ---- RBAC ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id    INTEGER PRIMARY KEY,
  key   TEXT UNIQUE NOT NULL,        -- citizen|field|ward|dept|commissioner|driver|admin
  label TEXT NOT NULL,
  rank  INTEGER NOT NULL DEFAULT 0   -- higher = more authority (for "assign at/below" checks)
);

CREATE TABLE IF NOT EXISTS permissions (
  id    INTEGER PRIMARY KEY,
  key   TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id       INTEGER NOT NULL REFERENCES roles(id),
  permission_id INTEGER NOT NULL REFERENCES permissions(id),
  PRIMARY KEY (role_id, permission_id)
);

-- ---- users ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL,
  role_id       INTEGER NOT NULL REFERENCES roles(id),
  city_id       INTEGER REFERENCES cities(id),
  ward_id       INTEGER REFERENCES wards(id),
  department_id INTEGER REFERENCES departments(id),
  created_at    TEXT NOT NULL
);

-- ---- complaints ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS complaints (
  id               INTEGER PRIMARY KEY,
  tracking_id      TEXT UNIQUE NOT NULL,
  category         TEXT NOT NULL,
  severity         TEXT NOT NULL DEFAULT 'med',
  lat              REAL NOT NULL,
  lng              REAL NOT NULL,
  city_id          INTEGER NOT NULL REFERENCES cities(id),
  zone_id          INTEGER NOT NULL REFERENCES zones(id),
  ward_id          INTEGER NOT NULL REFERENCES wards(id),
  department_id    INTEGER NOT NULL REFERENCES departments(id),
  locality         TEXT,
  status           TEXT NOT NULL DEFAULT 'Registered',
  escalation_level INTEGER NOT NULL DEFAULT 0,
  confirm_count    INTEGER NOT NULL DEFAULT 1,
  upvotes          INTEGER NOT NULL DEFAULT 0,
  reporter_score   INTEGER NOT NULL DEFAULT 10,
  sla_hours        INTEGER NOT NULL,
  sla_due          TEXT NOT NULL,
  resolution_image TEXT,
  citizen_rating   INTEGER,
  reopened         INTEGER NOT NULL DEFAULT 0,
  source           TEXT NOT NULL DEFAULT 'upload',
  image_path       TEXT,
  reporter_user_id INTEGER REFERENCES users(id),
  assigned_user_id INTEGER REFERENCES users(id),
  contractor_id    INTEGER REFERENCES contractors(id),
  created_at       TEXT NOT NULL,
  resolved_at      TEXT
);
CREATE INDEX IF NOT EXISTS ix_complaints_city ON complaints(city_id);
CREATE INDEX IF NOT EXISTS ix_complaints_ward ON complaints(ward_id);
CREATE INDEX IF NOT EXISTS ix_complaints_assignee ON complaints(assigned_user_id);

CREATE TABLE IF NOT EXISTS events (
  id             INTEGER PRIMARY KEY,
  complaint_id   INTEGER NOT NULL REFERENCES complaints(id),
  status         TEXT NOT NULL,
  note           TEXT,
  actor_user_id  INTEGER REFERENCES users(id),
  at             TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS upvotes (
  id           INTEGER PRIMARY KEY,
  complaint_id INTEGER NOT NULL REFERENCES complaints(id),
  user_id      INTEGER NOT NULL REFERENCES users(id),
  at           TEXT NOT NULL,
  UNIQUE (complaint_id, user_id)
);

-- Denormalized read view: exposes name fields so the API/frontend contract
-- stays identical while storage is fully normalized.
CREATE VIEW IF NOT EXISTS complaint_full AS
SELECT c.*,
       ci.name AS city,
       z.name  AS zone,
       w.name  AS ward,
       d.name  AS department,
       u.name  AS assigned_to,
       ct.name AS contractor
FROM complaints c
JOIN cities ci      ON ci.id = c.city_id
JOIN zones z        ON z.id  = c.zone_id
JOIN wards w        ON w.id  = c.ward_id
JOIN departments d  ON d.id  = c.department_id
LEFT JOIN users u       ON u.id  = c.assigned_user_id
LEFT JOIN contractors ct ON ct.id = c.contractor_id;
