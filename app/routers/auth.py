from datetime import timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_user
)
from app.models.models import User, Organization, UserRole

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])

class LoginRequest(BaseModel):
    phone: str
    password: str
    subdomain: Optional[str] = "apex"

class DemoSwitchRequest(BaseModel):
    role: UserRole
    subdomain: Optional[str] = "apex"

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict
    organization: dict

@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.subdomain == req.subdomain).first()
    if not org:
        raise HTTPException(status_code=404, detail=f"Coaching institute '{req.subdomain}' not found")

    user = db.query(User).filter(
        User.org_id == org.id,
        User.phone == req.phone
    ).first()

    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect phone number or password"
        )

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    access_token = create_access_token(
        data={"sub": user.id, "role": user.role.value, "org_id": org.id}
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "role": user.role.value,
            "phone": user.phone,
            "email": user.email,
            "monthly_salary": float(user.monthly_salary or 0)
        },
        "organization": {
            "id": org.id,
            "name": org.name,
            "subdomain": org.subdomain,
            "owner_is_teacher": org.owner_is_teacher,
            "monthly_rent": float(org.monthly_rent or 0)
        }
    }

@router.post("/demo-switch", response_model=TokenResponse)
def demo_switch(req: DemoSwitchRequest, db: Session = Depends(get_db)):
    """Instant 1-click role switcher for evaluating all 4 isolated portals."""
    org = db.query(Organization).filter(Organization.subdomain == req.subdomain).first()
    if not org:
        org = db.query(Organization).first()
        if not org:
            raise HTTPException(status_code=404, detail="No organization configured")

    user = db.query(User).filter(
        User.org_id == org.id,
        User.role == req.role,
        User.is_active == True
    ).first()

    if not user:
        raise HTTPException(status_code=404, detail=f"No active user found with role {req.role.value}")

    access_token = create_access_token(
        data={"sub": user.id, "role": user.role.value, "org_id": org.id}
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "role": user.role.value,
            "phone": user.phone,
            "email": user.email,
            "parent_id": user.parent_id,
            "monthly_salary": float(user.monthly_salary or 0)
        },
        "organization": {
            "id": org.id,
            "name": org.name,
            "subdomain": org.subdomain,
            "owner_is_teacher": org.owner_is_teacher,
            "monthly_rent": float(org.monthly_rent or 0)
        }
    }

@router.get("/me")
def get_current_user_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    org = db.query(Organization).filter(Organization.id == current_user.org_id).first()
    return {
        "user": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "role": current_user.role.value,
            "phone": current_user.phone,
            "email": current_user.email,
            "parent_id": current_user.parent_id,
            "monthly_salary": float(current_user.monthly_salary or 0)
        },
        "organization": {
            "id": org.id,
            "name": org.name,
            "subdomain": org.subdomain,
            "owner_is_teacher": org.owner_is_teacher,
            "monthly_rent": float(org.monthly_rent or 0)
        }
    }

@router.get("/tenants")
def get_all_tenants(db: Session = Depends(get_db)):
    """Lists institutes for multi-tenant switching."""
    tenants = db.query(Organization).all()
    return [
        {
            "id": t.id,
            "name": t.name,
            "subdomain": t.subdomain,
            "owner_is_teacher": t.owner_is_teacher,
            "monthly_rent": float(t.monthly_rent or 0)
        }
        for t in tenants
    ]
