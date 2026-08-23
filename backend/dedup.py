"""Crowd-confirm dedup: two reports of the same category within ~15m are the
same civic issue. We use the haversine formula (great-circle distance) instead
of PostGIS to stay dependency-free for the demo."""
import math

MERGE_RADIUS_M = 15.0  # metres


def haversine_m(lat1, lng1, lat2, lng2):
    """Distance between two lat/lng points in metres."""
    r = 6371000.0  # Earth radius (m)
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def find_duplicate(rows, category, lat, lng):
    """Return an existing complaint row within MERGE_RADIUS_M of the same
    category, or None. Resolved issues are ignored (a new one is a new issue)."""
    for row in rows:
        if row["category"] != category or row["status"] in {"Resolved", "Closed"}:
            continue
        if haversine_m(row["lat"], row["lng"], lat, lng) <= MERGE_RADIUS_M:
            return row
    return None
