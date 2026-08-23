"""Domain model + constants derived from real Indian ULB (Urban Local Body)
structure. See docs/PRD.md for research sources.

Three role classes (research): ELECTED (oversight), ADMIN (route/escalate),
FIELD_TECH (resolve). We model the operational chain used for civic complaints.
"""
from pydantic import BaseModel
from typing import Optional

# ---------------------------------------------------------------------------
# Status lifecycle (feedback-gated closure + reopen, per Swachhata/BBMP 2.0)
# ---------------------------------------------------------------------------
STATUS_FLOW = ["Registered", "Verified", "Assigned", "In-Progress", "Resolved", "Closed"]

# ---------------------------------------------------------------------------
# Departments + category routing (research §2). Water is a parastatal in real
# life; we keep the three demo categories that the AI detects.
# ---------------------------------------------------------------------------
CATEGORIES = ["pothole", "garbage", "streetlight"]

DEPARTMENT = {
    "pothole": "Public Works (Roads)",
    "garbage": "Solid Waste Management",
    "streetlight": "Electrical",
}

# Ground-level responsible officer role per category (research §1).
FIELD_ROLE = {
    "pothole": "Junior Engineer",
    "garbage": "Sanitary Inspector",
    "streetlight": "Electrical JE",
}

# ---------------------------------------------------------------------------
# Per-category SLA in hours (research §4 — configurable, city-charter driven).
# ---------------------------------------------------------------------------
SLA_HOURS = {
    "pothole": 120,     # 5 days
    "garbage": 24,      # 1 day
    "streetlight": 72,  # 3 days
}

# ---------------------------------------------------------------------------
# Escalation ladder (research §4): JE/SI -> AE -> EE -> Zonal DC -> Commissioner
# Index = escalation_level on the complaint.
# ---------------------------------------------------------------------------
ESCALATION_LADDER = [
    "Junior Engineer / Sanitary Inspector",
    "Assistant Engineer",
    "Executive Engineer",
    "Zonal Deputy Commissioner",
    "Municipal Commissioner",
]

# ---------------------------------------------------------------------------
# Geography: Zones -> Wards (research §3). A compact but realistic city grid.
# Each ward carries a rough centroid so the map/sim can scatter complaints.
# City model loosely on Bengaluru (BBMP) around the CBD.
# ---------------------------------------------------------------------------
CITY_NAME = "Bengaluru (demo)"
CITY_CENTER = (12.9716, 77.5946)

ZONES = ["East", "West", "South", "North"]

# City centroids for nearest-city mapping from a real GPS fix.
CITY_CENTERS = {
    "Bengaluru": (12.9716, 77.5946),
    "Delhi":     (28.6139, 77.2090),
    "Mumbai":    (19.0760, 72.8777),
    "Pune":      (18.5204, 73.8567),
    "Hyderabad": (17.3850, 78.4867),
}

# ward -> {city, zone, lat, lng, population}. Multi-city so real reverse-geocode
# always maps a user to the nearest seeded municipality with live data.
WARDS = {
    # --- Bengaluru (primary demo city) ---
    "Indiranagar":   {"city": "Bengaluru", "zone": "East",  "lat": 12.9784, "lng": 77.6408, "population": 42000},
    "Whitefield":    {"city": "Bengaluru", "zone": "East",  "lat": 12.9698, "lng": 77.7500, "population": 61000},
    "CV Raman Nagar":{"city": "Bengaluru", "zone": "East",  "lat": 12.9850, "lng": 77.6600, "population": 38000},
    "Rajajinagar":   {"city": "Bengaluru", "zone": "West",  "lat": 12.9910, "lng": 77.5550, "population": 47000},
    "Vijayanagar":   {"city": "Bengaluru", "zone": "West",  "lat": 12.9720, "lng": 77.5300, "population": 52000},
    "Malleshwaram":  {"city": "Bengaluru", "zone": "West",  "lat": 13.0030, "lng": 77.5700, "population": 40000},
    "Jayanagar":     {"city": "Bengaluru", "zone": "South", "lat": 12.9250, "lng": 77.5830, "population": 55000},
    "BTM Layout":    {"city": "Bengaluru", "zone": "South", "lat": 12.9160, "lng": 77.6100, "population": 68000},
    "Koramangala":   {"city": "Bengaluru", "zone": "South", "lat": 12.9350, "lng": 77.6240, "population": 59000},
    "Hebbal":        {"city": "Bengaluru", "zone": "North", "lat": 13.0350, "lng": 77.5970, "population": 44000},
    "Yelahanka":     {"city": "Bengaluru", "zone": "North", "lat": 13.1000, "lng": 77.5960, "population": 71000},
    "RT Nagar":      {"city": "Bengaluru", "zone": "North", "lat": 13.0210, "lng": 77.5940, "population": 36000},
    # --- Delhi ---
    "Karol Bagh":    {"city": "Delhi", "zone": "Central", "lat": 28.6510, "lng": 77.1900, "population": 72000},
    "Dwarka":        {"city": "Delhi", "zone": "West",    "lat": 28.5921, "lng": 77.0460, "population": 88000},
    "Rohini":        {"city": "Delhi", "zone": "North",   "lat": 28.7160, "lng": 77.1170, "population": 91000},
    "Saket":         {"city": "Delhi", "zone": "South",   "lat": 28.5245, "lng": 77.2100, "population": 64000},
    "Laxmi Nagar":   {"city": "Delhi", "zone": "East",    "lat": 28.6360, "lng": 77.2770, "population": 70000},
    # --- Mumbai ---
    "Andheri":       {"city": "Mumbai", "zone": "West Suburb", "lat": 19.1197, "lng": 72.8468, "population": 96000},
    "Bandra":        {"city": "Mumbai", "zone": "West Suburb", "lat": 19.0596, "lng": 72.8295, "population": 78000},
    "Dadar":         {"city": "Mumbai", "zone": "City",        "lat": 19.0180, "lng": 72.8440, "population": 66000},
    "Powai":         {"city": "Mumbai", "zone": "East Suburb", "lat": 19.1176, "lng": 72.9060, "population": 59000},
    "Colaba":        {"city": "Mumbai", "zone": "City",        "lat": 18.9067, "lng": 72.8147, "population": 41000},
    # --- Pune ---
    "Kothrud":       {"city": "Pune", "zone": "West",  "lat": 18.5074, "lng": 73.8077, "population": 73000},
    "Hadapsar":      {"city": "Pune", "zone": "East",  "lat": 18.5089, "lng": 73.9260, "population": 81000},
    "Shivajinagar":  {"city": "Pune", "zone": "Central","lat": 18.5308, "lng": 73.8475, "population": 52000},
    "Hinjewadi":     {"city": "Pune", "zone": "West",  "lat": 18.5983, "lng": 73.7378, "population": 69000},
}


def ward_zone(ward: str) -> str:
    return WARDS.get(ward, {}).get("zone", "East")


def ward_city(ward: str) -> str:
    return WARDS.get(ward, {}).get("city", "Bengaluru")


def nearest_city(lat: float, lng: float) -> str:
    best, bd = "Bengaluru", 1e18
    for name, (clat, clng) in CITY_CENTERS.items():
        d = (clat - lat) ** 2 + (clng - lng) ** 2
        if d < bd:
            best, bd = name, d
    return best


# ---------------------------------------------------------------------------
# Demo staff directory (research §1/§5). role in {field, ward, dept, commissioner}.
# ---------------------------------------------------------------------------
OFFICERS = [
    {"id": "je-e1", "name": "R. Kumar",      "role": "field", "designation": "Junior Engineer",       "department": "Public Works (Roads)",     "zone": "East"},
    {"id": "si-s1", "name": "L. Fernandes",  "role": "field", "designation": "Sanitary Inspector",     "department": "Solid Waste Management",    "zone": "South"},
    {"id": "eje-w1","name": "A. Sharma",     "role": "field", "designation": "Electrical JE",          "department": "Electrical",               "zone": "West"},
    {"id": "wo-e",  "name": "S. Reddy",      "role": "ward",  "designation": "Ward Officer",           "department": "Administration",           "zone": "East"},
    {"id": "dh-rd", "name": "Er. P. Nair",   "role": "dept",  "designation": "Executive Engineer (Roads)", "department": "Public Works (Roads)", "zone": "All"},
    {"id": "cmr",   "name": "V. Iyer, IAS",  "role": "commissioner", "designation": "Municipal Commissioner", "department": "Corporation",       "zone": "All"},
    {"id": "drv-1", "name": "M. Das",        "role": "driver", "designation": "Survey Vehicle Operator", "department": "Fleet / Survey",       "zone": "East"},
]

# Contractors/vendors who do the physical repair (research §5).
CONTRACTORS = ["UrbanFix Infra", "GreenCity Services", "BrightLite Electricals", "RoadCare Ltd"]

BASE_SCORE = 10


class ComplaintOut(BaseModel):
    id: int
    tracking_id: str
    category: str
    severity: str
    lat: float
    lng: float
    city: str
    zone: str
    ward: str
    locality: Optional[str] = None
    upvotes: int
    image_path: Optional[str] = None
    status: str
    department: str
    assigned_to: Optional[str] = None
    contractor: Optional[str] = None
    escalation_level: int
    confirm_count: int
    reporter_score: int
    sla_hours: int
    sla_due: str
    resolution_image: Optional[str] = None
    citizen_rating: Optional[int] = None
    reopened: int
    source: str
    created_at: str
    resolved_at: Optional[str] = None
