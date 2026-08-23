"""SQLite connection for the unified relational DB (civiceye_v2.db).
Schema lives in schema.sql; data is built by seed_v2.run()."""
import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "civiceye_v2.db")
SCHEMA = os.path.join(os.path.dirname(__file__), "schema.sql")


def get_conn():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _has_data():
    if not os.path.exists(DB_PATH):
        return False
    try:
        conn = sqlite3.connect(DB_PATH)
        n = conn.execute("SELECT COUNT(*) FROM complaints").fetchone()[0]
        conn.close()
        return n > 0
    except Exception:
        return False


def init_db():
    """Ensure the relational DB exists and is seeded."""
    if _has_data():
        return
    import seed_v2
    seed_v2.run()
