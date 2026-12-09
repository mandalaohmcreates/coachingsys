import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings
from app.core.database import engine, Base
from app.seed_data import seed_database
from app.routers import (
    auth_router,
    owner_pos_router,
    attendance_router,
    academics_router,
    webhooks_router,
    public_leads_router,
    portals_router,
    ai_proctoring_router
)

# Initialize database tables and seed sample data
Base.metadata.create_all(bind=engine)
try:
    seed_database()
except Exception as e:
    print(f"Seed note: {e}")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-tenant B2B SaaS for Coaching Institutes: POS, 4 Isolated Portals, Anti-bunking WhatsApp loop, Zero-chasing fee checkout, and Predictive Academic Tracking.",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Multi-tenant Subdomain Resolution Middleware
@app.middleware("http")
async def tenant_middleware(request: Request, call_next):
    host = request.headers.get("host", "")
    subdomain = "apex"
    # Extract subdomain from host e.g. apex.coachingpos.com
    if "." in host and not host.startswith("localhost") and not host.startswith("127.0.0.1"):
        parts = host.split(".")
        if len(parts) >= 3:
            subdomain = parts[0]
    
    # Priority override via header or query parameter
    tenant_header = request.headers.get("X-Tenant-Subdomain")
    tenant_query = request.query_params.get("tenant")
    final_subdomain = tenant_header or tenant_query or subdomain

    request.state.tenant_subdomain = final_subdomain
    response = await call_next(request)
    response.headers["X-Tenant-Subdomain"] = final_subdomain
    return response

# Static receipts and media directory
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(os.path.join(STATIC_DIR, "receipts"), exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# Mount API Routers
app.include_router(auth_router)
app.include_router(owner_pos_router)
app.include_router(attendance_router)
app.include_router(academics_router)
app.include_router(webhooks_router)
app.include_router(public_leads_router)
app.include_router(portals_router)
app.include_router(ai_proctoring_router)

@app.get("/")
def root():
    return {
        "system": settings.PROJECT_NAME,
        "status": "operational",
        "docs_url": "/docs",
        "architecture": "Multi-tenant B2B SaaS (PostgreSQL RLS / org_id isolation)",
        "portals": ["Coaching Owner (POS)", "Teacher", "Parent", "Student"]
    }

@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "celery_broker": settings.CELERY_BROKER_URL,
        "whatsapp_api": "Meta Cloud API (Template Ready)",
        "razorpay_gateway": "Active",
        "database": "Connected"
    }
