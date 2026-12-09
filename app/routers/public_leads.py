from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import (
    DemoLead, Organization, Batch, User, BatchEnrollment, FeeInvoice,
    UserRole, TxnStatus
)
from app.services.whatsapp_service import WhatsAppService
from app.services.payment_service import PaymentService
from app.core.security import get_password_hash

router = APIRouter(prefix="/api/v1/leads", tags=["Public Lead & Demo Funnel"])

class DemoBookingRequest(BaseModel):
    student_name: str
    parent_phone: str
    interested_batch_id: Optional[str] = None
    demo_date: Optional[date] = None
    subdomain: Optional[str] = "apex"

@router.post("/demo")
async def book_free_demo(req: DemoBookingRequest, db: Session = Depends(get_db)):
    """
    30-second Public Free Demo Booking Form
    Submits lead, reserves demo seat, and fires instant WhatsApp confirmation to parent!
    """
    org = db.query(Organization).filter(Organization.subdomain == req.subdomain).first()
    if not org:
        org = db.query(Organization).first()
        if not org:
            raise HTTPException(status_code=404, detail="Institute not found")

    batch = None
    if req.interested_batch_id:
        batch = db.query(Batch).filter(Batch.id == req.interested_batch_id).first()
    if not batch:
        batch = db.query(Batch).filter(Batch.org_id == org.id).first()

    booking_date = req.demo_date or (date.today() + timedelta(days=2))

    lead = DemoLead(
        org_id=org.id,
        student_name=req.student_name,
        parent_phone=req.parent_phone,
        interested_batch_id=batch.id if batch else None,
        demo_date=booking_date,
        converted_to_student=False
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)

    batch_name = batch.name if batch else "Special Demonstration Batch"

    # WhatsApp Instant Confirmation Trigger
    await WhatsAppService.send_demo_confirmation(
        institute_name=org.name,
        student_name=req.student_name,
        parent_phone=req.parent_phone,
        batch_name=batch_name,
        demo_date=str(booking_date)
    )

    return {
        "status": "success",
        "message": f"Demo class booked successfully! Instant WhatsApp confirmation sent to {req.parent_phone}.",
        "lead_id": lead.id,
        "student_name": lead.student_name,
        "batch_name": batch_name,
        "demo_date": str(booking_date)
    }

@router.get("/owner/list")
def get_leads_pipeline(
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    leads = db.query(DemoLead).filter(DemoLead.org_id == current_user.org_id).order_by(DemoLead.demo_date.desc()).all()
    result = []
    for l in leads:
        batch = db.query(Batch).filter(Batch.id == l.interested_batch_id).first() if l.interested_batch_id else None
        result.append({
            "id": l.id,
            "student_name": l.student_name,
            "parent_phone": l.parent_phone,
            "interested_batch_id": l.interested_batch_id,
            "batch_name": batch.name if batch else "General Enquiry",
            "demo_date": str(l.demo_date) if l.demo_date else None,
            "converted_to_student": l.converted_to_student
        })
    return result

@router.post("/owner/{lead_id}/convert")
def convert_lead_to_student(
    lead_id: str,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    """
    1-Click Admission Pipeline:
    Converts demo lead into active enrolled student, creates parent link, and issues initial fee invoice with UPI payment link.
    """
    lead = db.query(DemoLead).filter(
        DemoLead.id == lead_id,
        DemoLead.org_id == current_user.org_id
    ).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    if lead.converted_to_student:
        return {"status": "already_converted", "message": "Lead was already converted."}

    org = db.query(Organization).filter(Organization.id == current_user.org_id).first()

    # Check if parent user already exists with this phone
    parent = db.query(User).filter(
        User.org_id == org.id,
        User.phone == lead.parent_phone,
        User.role == UserRole.PARENT
    ).first()

    if not parent:
        parent = User(
            org_id=org.id,
            role=UserRole.PARENT,
            full_name=f"Parent of {lead.student_name}",
            phone=lead.parent_phone,
            email=f"parent_{lead.parent_phone[-4:]}@family.in",
            password_hash=get_password_hash("parent123"),
            is_active=True
        )
        db.add(parent)
        db.flush()

    # Create Student User
    import random
    student_phone = f"9{random.randint(100000000, 999999999)}"
    student = User(
        org_id=org.id,
        role=UserRole.STUDENT,
        full_name=lead.student_name,
        phone=student_phone,
        email=f"{lead.student_name.lower().replace(' ', '')}@student.in",
        password_hash=get_password_hash("student123"),
        parent_id=parent.id,
        is_active=True
    )
    db.add(student)
    db.flush()

    # Enroll in batch
    batch = None
    if lead.interested_batch_id:
        batch = db.query(Batch).filter(Batch.id == lead.interested_batch_id).first()
    if not batch:
        batch = db.query(Batch).filter(Batch.org_id == org.id).first()

    if batch:
        enrollment = BatchEnrollment(
            batch_id=batch.id,
            student_id=student.id,
            discount_amount=0.00,
            joined_at=date.today()
        )
        db.add(enrollment)

        # Issue 1st month tuition fee invoice
        monthly_fee = float(batch.monthly_fee)
        due_date = date.today() + timedelta(days=7)
        upi_url = PaymentService.generate_upi_url(
            vpa=f"{org.subdomain}@razorpay",
            payee_name=org.name,
            amount=monthly_fee,
            transaction_ref=f"inv_{student.id[:8]}",
            note=f"Tuition_{batch.name[:20]}"
        )
        invoice = FeeInvoice(
            org_id=org.id,
            student_id=student.id,
            amount_due=monthly_fee,
            amount_paid=0.00,
            due_date=due_date,
            status=TxnStatus.PENDING,
            upi_payment_url=upi_url
        )
        db.add(invoice)

    lead.converted_to_student = True
    db.commit()

    return {
        "status": "success",
        "message": f"Lead converted! Student account created for {student.full_name} and enrolled into {batch.name if batch else 'General'}.",
        "student_id": student.id,
        "student_phone": student.phone,
        "parent_id": parent.id
    }
