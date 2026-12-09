from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import (
    User, Batch, BatchEnrollment, AttendanceLog,
    AttendanceStatus, UserRole
)
from app.workers.celery_tasks import send_absent_whatsapp_task, dispatch_task_resilient

router = APIRouter(prefix="/api/v1/attendance", tags=["Teacher 1-Tap Attendance"])

class StudentAttendanceItem(BaseModel):
    student_id: str
    status: AttendanceStatus

class MarkAttendanceRequest(BaseModel):
    batch_id: str
    class_date: Optional[date] = None
    records: List[StudentAttendanceItem]

@router.get("/batch/{batch_id}")
def get_batch_attendance_roster(
    batch_id: str,
    class_date: Optional[date] = None,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    target_date = class_date or date.today()
    batch = db.query(Batch).filter(
        Batch.id == batch_id,
        Batch.org_id == current_user.org_id
    ).first()

    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    enrollments = db.query(BatchEnrollment).filter(BatchEnrollment.batch_id == batch_id).all()
    
    roster = []
    for enr in enrollments:
        student = db.query(User).filter(User.id == enr.student_id).first()
        if not student:
            continue
        
        # Check existing attendance log for today
        log = db.query(AttendanceLog).filter(
            AttendanceLog.batch_id == batch_id,
            AttendanceLog.student_id == student.id,
            AttendanceLog.class_date == target_date
        ).first()

        parent_phone = student.phone
        if student.parent_id:
            parent = db.query(User).filter(User.id == student.parent_id).first()
            if parent:
                parent_phone = parent.phone

        roster.append({
            "student_id": student.id,
            "full_name": student.full_name,
            "phone": student.phone,
            "parent_phone": parent_phone,
            "current_status": log.status.value if log else None,
            "whatsapp_alert_sent": log.whatsapp_alert_sent if log else False,
            "marked_at": log.marked_at.strftime("%I:%M %p") if (log and log.marked_at) else None
        })

    return {
        "batch_id": batch.id,
        "batch_name": batch.name,
        "class_date": str(target_date),
        "total_enrolled": len(roster),
        "roster": roster
    }

@router.post("/mark")
def mark_batch_attendance(
    req: MarkAttendanceRequest,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    """
    Workflow A: Anti-Bunking Attendance Loop
    Teacher 1-tap fast attendance.
    Whenever status == ABSENT, automatically triggers Meta WhatsApp Alert loop to parent!
    """
    target_date = req.class_date or date.today()
    batch = db.query(Batch).filter(
        Batch.id == req.batch_id,
        Batch.org_id == current_user.org_id
    ).first()

    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    absent_alerts_queued = 0
    records_saved = []

    for item in req.records:
        # Check if record already exists for today
        log = db.query(AttendanceLog).filter(
            AttendanceLog.batch_id == req.batch_id,
            AttendanceLog.student_id == item.student_id,
            AttendanceLog.class_date == target_date
        ).first()

        was_absent_before = (log.status == AttendanceStatus.ABSENT) if log else False

        if log:
            log.status = item.status
            log.marked_at = datetime.utcnow()
        else:
            log = AttendanceLog(
                org_id=current_user.org_id,
                batch_id=req.batch_id,
                student_id=item.student_id,
                class_date=target_date,
                status=item.status,
                whatsapp_alert_sent=False,
                marked_at=datetime.utcnow()
            )
            db.add(log)

        db.flush()  # assign id if new

        # If marked ABSENT and alert wasn't already sent today, trigger Anti-Bunking WhatsApp Alert Loop!
        if item.status == AttendanceStatus.ABSENT and not log.whatsapp_alert_sent:
            dispatch_task_resilient(send_absent_whatsapp_task, log.id)
            absent_alerts_queued += 1

        records_saved.append({
            "student_id": item.student_id,
            "status": item.status.value,
            "alert_triggered": item.status == AttendanceStatus.ABSENT
        })

    db.commit()

    return {
        "status": "success",
        "message": f"Saved attendance for {len(records_saved)} students. {absent_alerts_queued} anti-bunking WhatsApp alert(s) dispatched to parents.",
        "absent_alerts_queued": absent_alerts_queued,
        "class_date": str(target_date),
        "records": records_saved
    }

@router.get("/stats/{batch_id}")
def get_batch_attendance_stats(
    batch_id: str,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    total_logs = db.query(AttendanceLog).filter(AttendanceLog.batch_id == batch_id).count()
    present_logs = db.query(AttendanceLog).filter(
        AttendanceLog.batch_id == batch_id,
        AttendanceLog.status == AttendanceStatus.PRESENT
    ).count()
    absent_logs = db.query(AttendanceLog).filter(
        AttendanceLog.batch_id == batch_id,
        AttendanceLog.status == AttendanceStatus.ABSENT
    ).count()
    late_logs = db.query(AttendanceLog).filter(
        AttendanceLog.batch_id == batch_id,
        AttendanceLog.status == AttendanceStatus.LATE
    ).count()

    attendance_pct = round((present_logs / total_logs * 100), 1) if total_logs > 0 else 100.0

    return {
        "batch_id": batch_id,
        "total_marked_records": total_logs,
        "present_count": present_logs,
        "absent_count": absent_logs,
        "late_count": late_logs,
        "overall_attendance_rate": attendance_pct
    }
