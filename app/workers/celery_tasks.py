import os
import asyncio
from concurrent.futures import ThreadPoolExecutor
from celery import Celery
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.models import AttendanceLog, FeeInvoice, Organization, User, Batch, TxnStatus
from app.services.whatsapp_service import WhatsAppService
from app.services.pdf_generator import PDFReceiptGenerator
from app.services.payment_service import PaymentService

celery_app = Celery(
    "coaching_pos_tasks",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_track_started=True,
)

thread_pool = ThreadPoolExecutor(max_workers=4)

def safe_run_async(coro):
    """Executes an async coroutine inside sync celery/thread worker."""
    try:
        loop = asyncio.get_event_loop()
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
    return loop.run_until_complete(coro)

@celery_app.task(name="app.workers.celery_tasks.send_absent_whatsapp_task")
def send_absent_whatsapp_task(attendance_log_id: str):
    """Async task triggered when teacher marks a student ABSENT."""
    db = SessionLocal()
    try:
        log = db.query(AttendanceLog).filter(AttendanceLog.id == attendance_log_id).first()
        if not log:
            return {"status": "error", "message": "Attendance record not found"}

        student = db.query(User).filter(User.id == log.student_id).first()
        org = db.query(Organization).filter(Organization.id == log.org_id).first()
        batch = db.query(Batch).filter(Batch.id == log.batch_id).first()

        parent_phone = student.phone if not student.parent_id else None
        if student.parent_id:
            parent = db.query(User).filter(User.id == student.parent_id).first()
            if parent:
                parent_phone = parent.phone

        if not parent_phone:
            parent_phone = student.phone

        institute_name = org.name if org else "Apex Coaching Institute"
        student_name = student.full_name if student else "Student"
        batch_name = batch.name if batch else "Batch"
        class_date_str = str(log.class_date)
        marked_time_str = log.marked_at.strftime("%I:%M %p") if log.marked_at else "09:00 AM"

        # Fire WhatsApp Utility Template
        coro = WhatsAppService.send_absent_alert(
            institute_name=institute_name,
            student_name=student_name,
            parent_phone=parent_phone,
            batch_name=batch_name,
            class_date=class_date_str,
            marked_time=marked_time_str
        )
        result = safe_run_async(coro)

        log.whatsapp_alert_sent = True
        db.commit()
        return {"status": "success", "result": result}
    finally:
        db.close()

@celery_app.task(name="app.workers.celery_tasks.send_fee_reminder_task")
def send_fee_reminder_task(invoice_id: str):
    """Async task for single invoice fee reminder."""
    db = SessionLocal()
    try:
        invoice = db.query(FeeInvoice).filter(FeeInvoice.id == invoice_id).first()
        if not invoice:
            return {"status": "error", "message": "Invoice not found"}

        student = db.query(User).filter(User.id == invoice.student_id).first()
        org = db.query(Organization).filter(Organization.id == invoice.org_id).first()
        
        parent_phone = student.phone
        if student.parent_id:
            parent = db.query(User).filter(User.id == student.parent_id).first()
            if parent:
                parent_phone = parent.phone

        batch_name = "Academic Course"
        if student.enrollments:
            batch_name = student.enrollments[0].batch.name

        upi_url = invoice.upi_payment_url or PaymentService.generate_upi_url(
            vpa=f"{org.subdomain}@razorpay",
            payee_name=org.name,
            amount=float(invoice.amount_due),
            transaction_ref=invoice.id
        )

        coro = WhatsAppService.send_fee_reminder(
            institute_name=org.name,
            student_name=student.full_name,
            parent_phone=parent_phone,
            batch_name=batch_name,
            amount_due=float(invoice.amount_due),
            due_date=str(invoice.due_date),
            upi_url=upi_url
        )
        result = safe_run_async(coro)
        return {"status": "success", "result": result}
    finally:
        db.close()

@celery_app.task(name="app.workers.celery_tasks.send_bulk_fee_reminders_task")
def send_bulk_fee_reminders_task(org_id: str):
    """Async task triggered from Owner POS 1-click 'Send Bulk Reminders' button."""
    db = SessionLocal()
    try:
        overdue_invoices = db.query(FeeInvoice).filter(
            FeeInvoice.org_id == org_id,
            FeeInvoice.status.in_([TxnStatus.PENDING, TxnStatus.OVERDUE, TxnStatus.PARTIAL])
        ).all()

        count = 0
        for inv in overdue_invoices:
            send_fee_reminder_task(inv.id)
            count += 1

        return {"status": "success", "reminders_sent": count}
    finally:
        db.close()

def dispatch_task_resilient(task, *args, **kwargs):
    """
    Attempts to dispatch via Celery. If Redis broker is unreachable,
    gracefully executes task in a background worker thread.
    """
    try:
        task.delay(*args, **kwargs)
    except Exception:
        # Broker down or Celery not connected in dev; execute in background thread
        thread_pool.submit(task, *args, **kwargs)
