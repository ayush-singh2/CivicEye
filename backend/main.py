"""CivicEye backend entrypoint. Run: uvicorn main:app --reload --port 8000"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from db import init_db
from routes import router, UPLOAD_DIR
from analytics import router as analytics_router
from auth import router as auth_router
from admin import router as admin_router
from detect import router as detect_router

app = FastAPI(title="CivicEye API", version="0.1.0")

# Wide-open CORS — this is a demo served from another origin (Vite :5173) and
# possibly a phone on the LAN.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    init_db()


app.include_router(router)
app.include_router(analytics_router)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(detect_router)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


@app.get("/")
def health():
    return {"ok": True, "service": "CivicEye API"}
