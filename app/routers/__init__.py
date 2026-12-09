from app.routers.auth import router as auth_router
from app.routers.owner_pos import router as owner_pos_router
from app.routers.attendance import router as attendance_router
from app.routers.academics import router as academics_router
from app.routers.webhooks import router as webhooks_router
from app.routers.public_leads import router as public_leads_router
from app.routers.portals import router as portals_router
from app.routers.ai_proctoring import router as ai_proctoring_router

__all__ = [
    "auth_router",
    "owner_pos_router",
    "attendance_router",
    "academics_router",
    "webhooks_router",
    "public_leads_router",
    "portals_router",
    "ai_proctoring_router"
]
