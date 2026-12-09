from datetime import date, datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import (
    User, Organization, Batch, BatchEnrollment, FeeInvoice,
    DigitalSKU, InstituteExpense, UserRole, TxnStatus, SKUType
)
from app.workers.celery_tasks import send_bulk_fee_reminders_task, dispatch_task_resilient

router = APIRouter(prefix="/api/v1/owner", tags=["Owner POS & Command Center"])

# Pydantic schemas
class ExpenseCreate(BaseModel):
    category: str  # 'RENT', 'TEACHER_PAYOUT', 'UTILITIES'
    amount: float
    recipient_teacher_id: Optional[str] = None
    expense_date: Optional[date] = None
    notes: Optional[str] = None

class SKUCreate(BaseModel):
    title: str
    type: SKUType
    price: float
    s3_resource_key: Optional[str] = None

class BatchCreate(BaseModel):
    name: str
    teacher_id: Optional[str] = None
    schedule_cron: Optional[str] = "Mon-Fri 09:00 AM"
    monthly_fee: float

class TeacherCreate(BaseModel):
    full_name: str
    phone: str
    email: Optional[str] = None
    monthly_salary: float

class TeacherSalaryUpdate(BaseModel):
    monthly_salary: float

class SoloEducatorToggle(BaseModel):
    owner_is_teacher: bool

@router.get("/pos/summary")
def get_pos_financial_summary(
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    """
    Owner True-Profit POS Calculation:
    Net Profit = (Collected Tuition Fees + Digital SKU Sales) - (Institute Rent + Disbursed Teacher Payouts)
    If owner_is_teacher = TRUE, teacher payout defaults to ₹0 and displays consolidated solo-educator earnings.
    """
    org = db.query(Organization).filter(Organization.id == current_user.org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    # 1. Tuition Fees Breakdown
    tuition_invoices = db.query(FeeInvoice).filter(FeeInvoice.org_id == org.id).all()
    
    collected_fees = 0.0
    pending_fees = 0.0
    overdue_fees = 0.0
    digital_sku_sales = 0.0

    today = date.today()

    for inv in tuition_invoices:
        paid = float(inv.amount_paid or 0)
        due = float(inv.amount_due or 0)
        
        # Check if this invoice is for a Digital SKU
        if inv.sku_id:
            if inv.status == TxnStatus.PAID:
                digital_sku_sales += paid
        else:
            collected_fees += paid
            if inv.status in [TxnStatus.PENDING, TxnStatus.PARTIAL]:
                unpaid = due - paid
                pending_fees += unpaid
                if inv.due_date < today:
                    overdue_fees += unpaid
            elif inv.status == TxnStatus.OVERDUE:
                overdue_fees += (due - paid)

    # 2. Expenses Breakdown
    expenses = db.query(InstituteExpense).filter(InstituteExpense.org_id == org.id).all()
    institute_rent_spent = 0.0
    teacher_payouts_disbursed = 0.0
    utilities_spent = 0.0

    for exp in expenses:
        amt = float(exp.amount)
        if exp.category == "RENT":
            institute_rent_spent += amt
        elif exp.category == "TEACHER_PAYOUT":
            teacher_payouts_disbursed += amt
        elif exp.category == "UTILITIES":
            utilities_spent += amt

    # If no manual rent expense is logged this month, take monthly_rent from institute setting
    active_rent = institute_rent_spent if institute_rent_spent > 0 else float(org.monthly_rent or 0)

    # Handle Solo-Educator mode
    effective_teacher_payouts = 0.0 if org.owner_is_teacher else teacher_payouts_disbursed

    # Net Profit Formula:
    # Net Profit = (Collected Tuition Fees + Digital SKU Sales) - (Institute Rent + Disbursed Teacher Payouts)
    total_revenue = collected_fees + digital_sku_sales
    total_costs = active_rent + effective_teacher_payouts + utilities_spent
    net_profit = total_revenue - total_costs

    # Key Institute Counts
    active_students = db.query(User).filter(User.org_id == org.id, User.role == UserRole.STUDENT, User.is_active == True).count()
    active_batches = db.query(Batch).filter(Batch.org_id == org.id).count()
    active_teachers = db.query(User).filter(User.org_id == org.id, User.role == UserRole.TEACHER, User.is_active == True).count()

    total_billable = collected_fees + pending_fees
    collection_rate = round((collected_fees / total_billable * 100), 1) if total_billable > 0 else 100.0

    return {
        "formula": "Net Profit = (Collected Tuition Fees + Digital SKU Sales) - (Institute Rent + Disbursed Teacher Payouts)",
        "net_profit": round(net_profit, 2),
        "total_revenue": round(total_revenue, 2),
        "total_costs": round(total_costs, 2),
        "breakdown": {
            "collected_tuition_fees": round(collected_fees, 2),
            "digital_sku_sales": round(digital_sku_sales, 2),
            "institute_rent": round(active_rent, 2),
            "teacher_payouts_disbursed": round(effective_teacher_payouts, 2),
            "utilities_spent": round(utilities_spent, 2),
            "pending_fees": round(pending_fees, 2),
            "overdue_fees": round(overdue_fees, 2),
            "collection_rate_pct": collection_rate
        },
        "owner_is_teacher": org.owner_is_teacher,
        "solo_educator_note": "Teacher payroll is set to ₹0 because Owner is Solo Educator" if org.owner_is_teacher else None,
        "stats": {
            "active_students": active_students,
            "active_batches": active_batches,
            "active_teachers": active_teachers
        }
    }

# --- Digital Storefront Manager ---
@router.get("/skus")
def get_digital_skus(
    current_user: User = Depends(require_roles("OWNER", "STUDENT", "PARENT")),
    db: Session = Depends(get_db)
):
    skus = db.query(DigitalSKU).filter(DigitalSKU.org_id == current_user.org_id).all()
    result = []
    for s in skus:
        # Sales count
        sales_count = db.query(FeeInvoice).filter(
            FeeInvoice.sku_id == s.id,
            FeeInvoice.status == TxnStatus.PAID
        ).count()
        result.append({
            "id": s.id,
            "title": s.title,
            "type": s.type.value,
            "price": float(s.price),
            "s3_resource_key": s.s3_resource_key,
            "sales_count": sales_count,
            "total_earned": sales_count * float(s.price)
        })
    return result

@router.post("/skus")
def create_digital_sku(
    req: SKUCreate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    sku = DigitalSKU(
        org_id=current_user.org_id,
        title=req.title,
        type=req.type,
        price=req.price,
        s3_resource_key=req.s3_resource_key or f"courses/{req.type.value.lower()}_{int(datetime.utcnow().timestamp())}.mp4"
    )
    db.add(sku)
    db.commit()
    db.refresh(sku)
    return sku

# --- Staff & Batch Manager ---
@router.get("/teachers")
def get_teachers(
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    teachers = db.query(User).filter(
        User.org_id == current_user.org_id,
        User.role == UserRole.TEACHER
    ).all()
    result = []
    for t in teachers:
        batches_count = db.query(Batch).filter(Batch.teacher_id == t.id).count()
        result.append({
            "id": t.id,
            "full_name": t.full_name,
            "phone": t.phone,
            "email": t.email,
            "monthly_salary": float(t.monthly_salary or 0),
            "batches_count": batches_count,
            "is_active": t.is_active
        })
    return result

@router.post("/teachers")
def add_teacher(
    req: TeacherCreate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    from app.core.security import get_password_hash
    teacher = User(
        org_id=current_user.org_id,
        role=UserRole.TEACHER,
        full_name=req.full_name,
        phone=req.phone,
        email=req.email,
        password_hash=get_password_hash("teacher123"),
        monthly_salary=req.monthly_salary,
        is_active=True
    )
    db.add(teacher)
    db.commit()
    db.refresh(teacher)
    return teacher

@router.patch("/teachers/{teacher_id}/salary")
def update_teacher_salary(
    teacher_id: str,
    req: TeacherSalaryUpdate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    teacher = db.query(User).filter(
        User.id == teacher_id,
        User.org_id == current_user.org_id,
        User.role == UserRole.TEACHER
    ).first()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found")
    teacher.monthly_salary = req.monthly_salary
    db.commit()
    return {"message": "Salary updated", "new_salary": float(teacher.monthly_salary)}

@router.patch("/settings/solo-educator")
def toggle_solo_educator(
    req: SoloEducatorToggle,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    org = db.query(Organization).filter(Organization.id == current_user.org_id).first()
    org.owner_is_teacher = req.owner_is_teacher
    db.commit()
    return {
        "message": "Solo educator mode updated",
        "owner_is_teacher": org.owner_is_teacher
    }

@router.get("/batches")
def get_batches(
    current_user: User = Depends(require_roles("OWNER", "TEACHER")),
    db: Session = Depends(get_db)
):
    batches = db.query(Batch).filter(Batch.org_id == current_user.org_id).all()
    result = []
    for b in batches:
        students_count = db.query(BatchEnrollment).filter(BatchEnrollment.batch_id == b.id).count()
        teacher = db.query(User).filter(User.id == b.teacher_id).first() if b.teacher_id else None
        result.append({
            "id": b.id,
            "name": b.name,
            "schedule_cron": b.schedule_cron,
            "monthly_fee": float(b.monthly_fee),
            "teacher_id": b.teacher_id,
            "teacher_name": teacher.full_name if teacher else "Unassigned",
            "enrolled_students_count": students_count
        })
    return result

@router.post("/batches")
def create_batch(
    req: BatchCreate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    batch = Batch(
        org_id=current_user.org_id,
        teacher_id=req.teacher_id,
        name=req.name,
        schedule_cron=req.schedule_cron,
        monthly_fee=req.monthly_fee
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)
    return batch

# --- Expenses Ledger ---
@router.get("/expenses")
def get_expenses(
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    expenses = db.query(InstituteExpense).filter(InstituteExpense.org_id == current_user.org_id).order_by(InstituteExpense.expense_date.desc()).all()
    result = []
    for exp in expenses:
        teacher = db.query(User).filter(User.id == exp.recipient_teacher_id).first() if exp.recipient_teacher_id else None
        result.append({
            "id": exp.id,
            "category": exp.category,
            "amount": float(exp.amount),
            "expense_date": str(exp.expense_date),
            "recipient_teacher_name": teacher.full_name if teacher else None,
            "notes": exp.notes
        })
    return result

@router.post("/expenses")
def add_expense(
    req: ExpenseCreate,
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    expense = InstituteExpense(
        org_id=current_user.org_id,
        category=req.category.upper(),
        recipient_teacher_id=req.recipient_teacher_id,
        amount=req.amount,
        expense_date=req.expense_date or date.today(),
        notes=req.notes
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)
    return expense

# --- 1-Click Bulk Reminders ---
@router.post("/reminders/bulk")
def send_bulk_fee_reminders(
    current_user: User = Depends(require_roles("OWNER")),
    db: Session = Depends(get_db)
):
    """
    1-Click Bulk Fee Recovery:
    Dispatches WhatsApp payment link reminders to all parents of students with pending/overdue invoices.
    """
    pending_invoices = db.query(FeeInvoice).filter(
        FeeInvoice.org_id == current_user.org_id,
        FeeInvoice.status.in_([TxnStatus.PENDING, TxnStatus.OVERDUE, TxnStatus.PARTIAL])
    ).all()

    count = len(pending_invoices)
    if count > 0:
        dispatch_task_resilient(send_bulk_fee_reminders_task, current_user.org_id)

    return {
        "status": "success",
        "message": f"Successfully queued WhatsApp fee reminder alerts with 1-click UPI links for {count} pending invoices.",
        "reminders_count": count
    }
