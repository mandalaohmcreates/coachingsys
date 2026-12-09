import json
from datetime import date, datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import (
    User, Organization, Batch, BatchEnrollment, AttendanceLog, AttendanceStatus,
    StudentGrade, Assessment, FeeInvoice, DigitalSKU, StudyMaterial,
    AnswerSheetRequest, AnswerSheetRequestStatus, QuizQuestion, QuizAttempt,
    UserRole, TxnStatus, SKUType
)
from app.services.analytics_engine import AnalyticsEngine
from app.services.whatsapp_service import WhatsAppService
from app.services.payment_service import PaymentService
from app.services.pdf_generator import PDFReceiptGenerator

router = APIRouter(prefix="/api/v1/portals", tags=["Portals (Parent, Student, Teacher)"])

# Schemas
class MaterialUploadRequest(BaseModel):
    batch_id: str
    title: str
    description: Optional[str] = None
    file_url: str
    file_type: Optional[str] = "PDF Notes"

class SimulateUPIPayRequest(BaseModel):
    invoice_id: str
    payment_method: Optional[str] = "UPI_GPAY"

class RequestAnswerSheetBody(BaseModel):
    assessment_id: str
    student_id: str
    notes: Optional[str] = "Parent requested evaluated answer sheet"

class FulfillAnswerSheetBody(BaseModel):
    request_id: str
    student_answer_sheet_url: str

class QuizSubmitAnswerItem(BaseModel):
    question_id: str
    selected_option_index: int

class QuizSubmitRequest(BaseModel):
    subject: str
    answers: List[QuizSubmitAnswerItem]

# --- TEACHER PROFILE & BATCHES ---
@router.get("/teacher/profile")
def get_teacher_profile(
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    """
    Teacher Profile Screen & Assigned Batches.
    """
    batches = db.query(Batch).filter(
        Batch.org_id == current_user.org_id,
        Batch.teacher_id == current_user.id
    ).all()

    # If owner is acting or no batches explicitly mapped, fallback to org batches
    if not batches:
        batches = db.query(Batch).filter(Batch.org_id == current_user.org_id).all()

    batch_list = []
    total_students = 0
    for b in batches:
        st_count = db.query(BatchEnrollment).filter(BatchEnrollment.batch_id == b.id).count()
        total_students += st_count
        batch_list.append({
            "id": b.id,
            "name": b.name,
            "schedule": b.schedule_cron or "Mon-Fri 08:00 AM - 10:00 AM",
            "monthly_fee": float(b.monthly_fee),
            "enrolled_students_count": st_count
        })

    # Pending answer sheet requests for this teacher
    pending_requests_count = db.query(AnswerSheetRequest).filter(
        AnswerSheetRequest.org_id == current_user.org_id,
        AnswerSheetRequest.status == AnswerSheetRequestStatus.PENDING
    ).count()

    return {
        "teacher": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "phone": current_user.phone,
            "email": current_user.email or f"{current_user.full_name.lower().replace(' ', '.')}@apexacademy.in",
            "monthly_salary": float(current_user.monthly_salary or 0),
            "designation": "Senior Faculty & Subject Specialist",
            "qualification": "M.Tech IIT Delhi • 8+ Years Experience",
        },
        "batches": batch_list,
        "total_batches": len(batch_list),
        "total_students_mentored": total_students,
        "pending_requests_count": pending_requests_count
    }

# --- ANSWER SHEET REQUESTS (TEACHER VIEW & FULFILLMENT) ---
@router.get("/teacher/answer-sheet-requests")
def get_teacher_answer_sheet_requests(
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    """
    Lists answer sheet requests from parents so teachers can upload Drive links.
    """
    requests = (
        db.query(AnswerSheetRequest, Assessment, User)
        .join(Assessment, AnswerSheetRequest.assessment_id == Assessment.id)
        .join(User, AnswerSheetRequest.student_id == User.id)
        .filter(AnswerSheetRequest.org_id == current_user.org_id)
        .order_by(AnswerSheetRequest.requested_at.desc())
        .all()
    )

    result = []
    for req, assessment, student in requests:
        parent = db.query(User).filter(User.id == req.parent_id).first()
        batch = db.query(Batch).filter(Batch.id == assessment.batch_id).first()
        grade = db.query(StudentGrade).filter(
            StudentGrade.assessment_id == assessment.id,
            StudentGrade.student_id == student.id
        ).first()

        result.append({
            "request_id": req.id,
            "assessment_id": assessment.id,
            "assessment_title": assessment.title,
            "batch_name": batch.name if batch else "Batch",
            "student_id": student.id,
            "student_name": student.full_name,
            "student_marks": float(grade.marks_obtained) if grade else None,
            "max_marks": float(assessment.max_marks),
            "parent_name": parent.full_name if parent else "Parent",
            "parent_phone": parent.phone if parent else student.phone,
            "status": req.status.value,
            "requested_at": req.requested_at.strftime("%d %b %Y, %I:%M %p"),
            "notes": req.notes,
            "current_sheet_url": grade.student_answer_sheet_url if grade else None
        })

    return result

@router.post("/teacher/fulfill-answer-sheet")
async def fulfill_answer_sheet_request(
    body: FulfillAnswerSheetBody,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    """
    Teacher uploads evaluated answer sheet (e.g. Google Drive link) fulfilling parent request.
    Dispatches WhatsApp delivery alert to parent.
    """
    req = db.query(AnswerSheetRequest).filter(AnswerSheetRequest.id == body.request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")

    req.status = AnswerSheetRequestStatus.FULFILLED
    req.fulfilled_at = datetime.utcnow()

    # Update grade record
    grade = db.query(StudentGrade).filter(
        StudentGrade.assessment_id == req.assessment_id,
        StudentGrade.student_id == req.student_id
    ).first()
    if grade:
        grade.student_answer_sheet_url = body.student_answer_sheet_url

    assessment = db.query(Assessment).filter(Assessment.id == req.assessment_id).first()
    student = db.query(User).filter(User.id == req.student_id).first()
    parent = db.query(User).filter(User.id == req.parent_id).first()
    org = db.query(Organization).filter(Organization.id == req.org_id).first()

    db.commit()

    # Dispatch WhatsApp alert to parent
    if parent:
        msg_text = (
            f"📄 *Answer Sheet Uploaded - {org.name if org else 'Coaching Institute'}*\n"
            f"Dear {parent.full_name}, the evaluated answer sheet for *{student.full_name if student else 'your child'}* "
            f"in *{assessment.title if assessment else 'Exam'}* has been uploaded by the teacher.\n\n"
            f"🔗 View Answer Sheet: {body.student_answer_sheet_url}\n"
            f"Log in to your Parent Portal to view detailed questions & step markings."
        )
        WhatsAppService._record_log("answer_sheet_uploaded_alert", parent.phone, msg_text, {}, "DELIVERED")

    return {
        "status": "success",
        "message": "Answer sheet uploaded and marked fulfilled! Parent has been notified on WhatsApp.",
        "student_answer_sheet_url": body.student_answer_sheet_url
    }

# --- PARENT PORTAL OVERVIEW & ANSWER SHEET REQUEST ---
@router.get("/parent/overview")
def get_parent_child_overview(
    current_user: User = Depends(require_roles("PARENT")),
    db: Session = Depends(get_db)
):
    """
    Parent Portal Screen 9: Child Overview Dashboard
    Live attendance calendar, recent test scores with answer sheet links, and request status.
    """
    children = db.query(User).filter(
        User.parent_id == current_user.id,
        User.org_id == current_user.org_id
    ).all()

    if not children:
        children = db.query(User).filter(
            User.org_id == current_user.org_id,
            User.role == UserRole.STUDENT
        ).limit(1).all()

    child = children[0] if children else None
    if not child:
        return {"child": None, "attendance_logs": [], "grades": [], "summary": {}}

    # Attendance logs (last 30 days)
    attendance_logs = db.query(AttendanceLog).filter(
        AttendanceLog.student_id == child.id
    ).order_by(AttendanceLog.class_date.desc()).limit(30).all()

    attendance_data = [
        {
            "id": a.id,
            "class_date": str(a.class_date),
            "status": a.status.value,
            "marked_at": a.marked_at.strftime("%I:%M %p") if a.marked_at else "09:00 AM",
            "whatsapp_alert_sent": a.whatsapp_alert_sent
        }
        for a in attendance_logs
    ]

    # Grades & remarks with Answer Sheet tracking
    grades = (
        db.query(StudentGrade, Assessment, Batch)
        .join(Assessment, StudentGrade.assessment_id == Assessment.id)
        .join(Batch, Assessment.batch_id == Batch.id)
        .filter(StudentGrade.student_id == child.id)
        .order_by(Assessment.exam_date.desc())
        .limit(10)
        .all()
    )

    grades_data = []
    for g, a, b in grades:
        # Check if parent requested answer sheet
        req = db.query(AnswerSheetRequest).filter(
            AnswerSheetRequest.assessment_id == a.id,
            AnswerSheetRequest.student_id == child.id
        ).order_by(AnswerSheetRequest.requested_at.desc()).first()

        grades_data.append({
            "grade_id": g.id,
            "assessment_id": a.id,
            "title": a.title,
            "batch_name": b.name,
            "exam_date": str(a.exam_date),
            "marks_obtained": float(g.marks_obtained),
            "max_marks": float(a.max_marks),
            "percentage": round(float(g.marks_obtained) / float(a.max_marks) * 100, 1) if float(a.max_marks) > 0 else 0,
            "custom_grade": g.custom_grade,
            "risk_flag": g.risk_flag,
            "answer_key_url": a.answer_key_url,
            "student_answer_sheet_url": g.student_answer_sheet_url,
            "request_status": req.status.value if req else None,
            "requested_at": req.requested_at.strftime("%d %b %Y") if req else None
        })

    # Enrolled Batches
    enrollments = db.query(BatchEnrollment).filter(BatchEnrollment.student_id == child.id).all()
    batch_names = [e.batch.name for e in enrollments if e.batch]

    perf_summary = AnalyticsEngine.get_student_performance_summary(db, child.id)

    return {
        "child": {
            "id": child.id,
            "full_name": child.full_name,
            "phone": child.phone,
            "batches": batch_names
        },
        "attendance_records": attendance_data,
        "recent_grades": grades_data,
        "analytics": perf_summary
    }

@router.post("/parent/request-answer-sheet")
async def parent_request_answer_sheet(
    body: RequestAnswerSheetBody,
    current_user: User = Depends(require_roles("PARENT")),
    db: Session = Depends(get_db)
):
    """
    Parent requests evaluated answer sheet if teacher has not uploaded it yet.
    Notifies teacher.
    """
    assessment = db.query(Assessment).filter(Assessment.id == body.assessment_id).first()
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    batch = db.query(Batch).filter(Batch.id == assessment.batch_id).first()
    teacher_id = batch.teacher_id if batch else None

    # Check if request already exists
    existing = db.query(AnswerSheetRequest).filter(
        AnswerSheetRequest.assessment_id == body.assessment_id,
        AnswerSheetRequest.student_id == body.student_id,
        AnswerSheetRequest.status == AnswerSheetRequestStatus.PENDING
    ).first()

    if existing:
        return {"status": "already_requested", "message": "Request already submitted. Teacher has been notified."}

    req = AnswerSheetRequest(
        org_id=current_user.org_id,
        assessment_id=body.assessment_id,
        student_id=body.student_id,
        parent_id=current_user.id,
        teacher_id=teacher_id,
        status=AnswerSheetRequestStatus.PENDING,
        requested_at=datetime.utcnow(),
        notes=body.notes
    )
    db.add(req)
    db.commit()

    student = db.query(User).filter(User.id == body.student_id).first()
    teacher = db.query(User).filter(User.id == teacher_id).first() if teacher_id else None

    # Record simulated notification to teacher
    if teacher:
        msg = f"🔔 *Answer Sheet Request*: {current_user.full_name} has requested the evaluated answer sheet for {student.full_name if student else 'Student'} in {assessment.title}."
        WhatsAppService._record_log("teacher_answer_sheet_request_alert", teacher.phone, msg, {}, "DELIVERED")

    return {
        "status": "success",
        "message": f"Answer sheet request sent to teacher for {assessment.title}! You will be alerted on WhatsApp once uploaded.",
        "request_id": req.id
    }

@router.get("/parent/invoices")
def get_parent_invoices(
    current_user: User = Depends(require_roles("PARENT")),
    db: Session = Depends(get_db)
):
    children = db.query(User).filter(
        User.parent_id == current_user.id,
        User.org_id == current_user.org_id
    ).all()

    child_ids = [c.id for c in children]
    if not child_ids:
        child = db.query(User).filter(User.org_id == current_user.org_id, User.role == UserRole.STUDENT).first()
        if child:
            child_ids = [child.id]

    invoices = db.query(FeeInvoice).filter(FeeInvoice.student_id.in_(child_ids)).order_by(FeeInvoice.due_date.desc()).all()
    
    result = []
    for inv in invoices:
        student = db.query(User).filter(User.id == inv.student_id).first()
        sku_title = "Monthly Tuition Fee"
        if inv.sku_id:
            sku = db.query(DigitalSKU).filter(DigitalSKU.id == inv.sku_id).first()
            if sku:
                sku_title = sku.title

        result.append({
            "id": inv.id,
            "student_id": inv.student_id,
            "student_name": student.full_name if student else "Student",
            "title": sku_title,
            "amount_due": float(inv.amount_due),
            "amount_paid": float(inv.amount_paid or 0),
            "due_date": str(inv.due_date),
            "status": inv.status.value,
            "upi_payment_url": inv.upi_payment_url,
            "receipt_pdf_url": inv.receipt_pdf_url
        })
    return result

@router.post("/parent/pay-upi-simulate")
async def simulate_parent_upi_payment(
    req: SimulateUPIPayRequest,
    current_user: User = Depends(require_roles("PARENT", "STUDENT", "OWNER")),
    db: Session = Depends(get_db)
):
    invoice = db.query(FeeInvoice).filter(FeeInvoice.id == req.invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    invoice.status = TxnStatus.PAID
    invoice.amount_paid = float(invoice.amount_due)

    student = db.query(User).filter(User.id == invoice.student_id).first()
    org = db.query(Organization).filter(Organization.id == invoice.org_id).first()

    parent_phone = current_user.phone
    if student and student.parent_id:
        parent = db.query(User).filter(User.id == student.parent_id).first()
        if parent:
            parent_phone = parent.phone

    batch_name = "Academic Course"
    if student and student.enrollments:
        batch_name = student.enrollments[0].batch.name

    sku_title = "Monthly Tuition Fee"
    if invoice.sku_id:
        sku = db.query(DigitalSKU).filter(DigitalSKU.id == invoice.sku_id).first()
        if sku:
            sku_title = sku.title

    receipt_url = PDFReceiptGenerator.generate_receipt(
        invoice_id=invoice.id,
        institute_name=org.name if org else "Apex Academy",
        student_name=student.full_name if student else "Student",
        parent_phone=parent_phone,
        batch_name=batch_name,
        amount_paid=float(invoice.amount_due),
        amount_due=float(invoice.amount_due),
        payment_date=datetime.now().strftime("%d %b %Y"),
        payment_ref=f"UPI_{req.payment_method}_{int(datetime.utcnow().timestamp())}",
        item_title=sku_title
    )
    invoice.receipt_pdf_url = receipt_url
    db.commit()

    await WhatsAppService.send_payment_receipt(
        institute_name=org.name if org else "Apex Academy",
        student_name=student.full_name if student else "Student",
        parent_phone=parent_phone,
        amount_paid=float(invoice.amount_due),
        receipt_url=receipt_url
    )

    return {
        "status": "success",
        "message": f"Payment of ₹{float(invoice.amount_due):,.2f} completed via {req.payment_method}. Receipt generated and WhatsApp alert dispatched.",
        "invoice_id": invoice.id,
        "receipt_pdf_url": receipt_url
    }

# --- STUDENT PORTAL CLASSROOM & PERFORMANCE ---
@router.get("/student/classroom")
def get_student_classroom(
    current_user: User = Depends(require_roles("STUDENT")),
    db: Session = Depends(get_db)
):
    enrollments = db.query(BatchEnrollment).filter(BatchEnrollment.student_id == current_user.id).all()
    batch_ids = [e.batch_id for e in enrollments]

    batches = db.query(Batch).filter(Batch.id.in_(batch_ids)).all() if batch_ids else []
    
    timetable = []
    for b in batches:
        teacher = db.query(User).filter(User.id == b.teacher_id).first() if b.teacher_id else None
        timetable.append({
            "batch_id": b.id,
            "batch_name": b.name,
            "schedule": b.schedule_cron or "Mon-Fri 09:00 AM",
            "teacher_name": teacher.full_name if teacher else "Faculty"
        })

    materials = db.query(StudyMaterial).filter(StudyMaterial.batch_id.in_(batch_ids)).order_by(StudyMaterial.uploaded_at.desc()).all() if batch_ids else []
    study_materials = [
        {
            "id": m.id,
            "title": m.title,
            "description": m.description,
            "file_url": m.file_url,
            "file_type": m.file_type,
            "uploaded_at": m.uploaded_at.strftime("%d %b %Y")
        }
        for m in materials
    ]

    paid_invoices = db.query(FeeInvoice).filter(
        FeeInvoice.student_id == current_user.id,
        FeeInvoice.status == TxnStatus.PAID,
        FeeInvoice.sku_id.isnot(None)
    ).all()

    purchased_skus = []
    for inv in paid_invoices:
        sku = db.query(DigitalSKU).filter(DigitalSKU.id == inv.sku_id).first()
        if sku:
            purchased_skus.append({
                "id": sku.id,
                "title": sku.title,
                "type": sku.type.value,
                "resource_key": sku.s3_resource_key,
                "access_url": f"https://cdn.coachingpos.com/{sku.s3_resource_key}?token=unlocked_signed_jwt"
            })

    available_skus = db.query(DigitalSKU).filter(DigitalSKU.org_id == current_user.org_id).all()
    storefront = [
        {
            "id": s.id,
            "title": s.title,
            "type": s.type.value,
            "price": float(s.price),
            "is_purchased": any(p["id"] == s.id for p in purchased_skus)
        }
        for s in available_skus
    ]

    return {
        "student": {
            "id": current_user.id,
            "name": current_user.full_name
        },
        "timetable": timetable,
        "study_materials": study_materials,
        "purchased_courses": purchased_skus,
        "storefront": storefront
    }

@router.get("/student/analytics")
def get_student_analytics(
    current_user: User = Depends(require_roles("STUDENT")),
    db: Session = Depends(get_db)
):
    return AnalyticsEngine.get_student_performance_summary(db, current_user.id)

# --- ADAPTIVE DIAGNOSTIC QUIZ SYSTEM ---
@router.get("/student/quiz/questions")
def get_adaptive_quiz_questions(
    subject: str = Query("Physics"),
    current_user: User = Depends(require_roles("STUDENT", "TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    """
    Returns adaptive questions for the requested subject across chapters & topics.
    """
    questions = db.query(QuizQuestion).filter(
        QuizQuestion.subject.ilike(f"%{subject}%")
    ).all()

    result = []
    for q in questions:
        try:
            options_list = json.loads(q.options) if isinstance(q.options, str) else q.options
        except Exception:
            options_list = ["Option A", "Option B", "Option C", "Option D"]

        result.append({
            "id": q.id,
            "subject": q.subject,
            "chapter": q.chapter,
            "topic": q.topic,
            "subtopic_concept": q.subtopic_concept,
            "difficulty": q.difficulty,
            "question_text": q.question_text,
            "options": options_list
        })
    return result

@router.post("/student/quiz/submit")
def submit_adaptive_quiz(
    body: QuizSubmitRequest,
    current_user: User = Depends(require_roles("STUDENT", "TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    """
    Evaluates quiz and executes the Deep Hierarchical Weakness Decomposition Engine:
    Level 1: Subject mastery %
    Level 2: Weakest chapter
    Level 3: Weakest topic within chapter
    Level 4: Root-cause conceptual gap diagnosis
    Prescriptive Remedial Action Plan
    """
    question_ids = [a.question_id for a in body.answers]
    questions = db.query(QuizQuestion).filter(QuizQuestion.id.in_(question_ids)).all()
    q_map = {q.id: q for q in questions}

    total_questions = len(body.answers)
    correct_count = 0

    # Hierarchical breakdown accumulators
    chapter_stats: Dict[str, Dict[str, int]] = {}
    topic_stats: Dict[str, Dict[str, int]] = {}
    concept_misses: List[Dict[str, str]] = []

    for item in body.answers:
        q = q_map.get(item.question_id)
        if not q:
            continue

        is_correct = (item.selected_option_index == q.correct_option_index)
        if is_correct:
            correct_count += 1

        # Chapter level
        if q.chapter not in chapter_stats:
            chapter_stats[q.chapter] = {"total": 0, "correct": 0}
        chapter_stats[q.chapter]["total"] += 1
        if is_correct:
            chapter_stats[q.chapter]["correct"] += 1

        # Topic level
        if q.topic not in topic_stats:
            topic_stats[q.topic] = {"total": 0, "correct": 0, "chapter": q.chapter}
        topic_stats[q.topic]["total"] += 1
        if is_correct:
            topic_stats[q.topic]["correct"] += 1
        else:
            concept_misses.append({
                "chapter": q.chapter,
                "topic": q.topic,
                "subtopic_concept": q.subtopic_concept,
                "question": q.question_text[:80] + "...",
                "explanation": q.explanation or "Fundamental concept review required."
            })

    score_pct = round((correct_count / total_questions * 100), 1) if total_questions > 0 else 0.0

    # 1. Level 1: Subject status
    subject_status = "STRUGGLING" if score_pct < 50 else ("MODERATE" if score_pct < 75 else "STRONG")

    # 2. Level 2: Find weakest chapter
    chapter_breakdown = []
    weakest_chapter = None
    min_chapter_pct = 101.0

    for ch_name, stats in chapter_stats.items():
        ch_pct = round((stats["correct"] / stats["total"] * 100), 1)
        chapter_breakdown.append({
            "chapter": ch_name,
            "accuracy_pct": ch_pct,
            "total_questions": stats["total"],
            "correct_questions": stats["correct"]
        })
        if ch_pct < min_chapter_pct:
            min_chapter_pct = ch_pct
            weakest_chapter = ch_name

    # 3. Level 3: Find weakest topic within the weakest chapter
    topic_breakdown = []
    weakest_topic = None
    min_topic_pct = 101.0

    for top_name, stats in topic_stats.items():
        top_pct = round((stats["correct"] / stats["total"] * 100), 1)
        topic_breakdown.append({
            "topic": top_name,
            "chapter": stats["chapter"],
            "accuracy_pct": top_pct,
            "total": stats["total"],
            "correct": stats["correct"]
        })
        if stats["chapter"] == weakest_chapter:
            if top_pct < min_topic_pct:
                min_topic_pct = top_pct
                weakest_topic = top_name

    # 4. Level 4: Root-Cause Conceptual Gap Diagnosis
    root_cause_diagnosis = "Solid conceptual foundation across evaluated topics."
    primary_misconception = None
    if concept_misses:
        # Find miss in the weakest topic
        weakest_miss = next((m for m in concept_misses if m["topic"] == weakest_topic), concept_misses[0])
        primary_misconception = weakest_miss["subtopic_concept"]
        root_cause_diagnosis = (
            f"Conceptual Bottleneck Detected: Student struggles with '{weakest_miss['subtopic_concept']}'. "
            f"Specifically: {weakest_miss['explanation']}"
        )

    # Remediation Action Plan
    remedial_plan = {
        "step_1_video": f"Watch 12-min Micro-Concept: Master '{primary_misconception or 'Core Derivations'}'",
        "step_2_formula_sheet": f"Review {weakest_chapter or 'Subject'} Formula Cheat-Sheet in Student Classroom",
        "step_3_booster_drill": f"Take 3-Question Targeted Booster Drill on {weakest_topic or 'Fundamentals'}"
    }

    detailed_analysis = {
        "subject": body.subject,
        "overall_score_pct": score_pct,
        "subject_status": subject_status,
        "weakest_chapter": weakest_chapter or "General",
        "weakest_chapter_accuracy": min_chapter_pct if weakest_chapter else 100.0,
        "chapter_breakdown": chapter_breakdown,
        "weakest_topic": weakest_topic or "General",
        "weakest_topic_accuracy": min_topic_pct if weakest_topic else 100.0,
        "topic_breakdown": topic_breakdown,
        "root_cause_diagnosis": root_cause_diagnosis,
        "primary_misconception": primary_misconception or "None",
        "remedial_plan": remedial_plan
    }

    # Save attempt
    attempt = QuizAttempt(
        org_id=current_user.org_id,
        student_id=current_user.id,
        subject=body.subject,
        score_obtained=correct_count,
        total_score=total_questions,
        percentage=score_pct,
        detailed_analysis=json.dumps(detailed_analysis)
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    return {
        "attempt_id": attempt.id,
        "score_obtained": correct_count,
        "total_questions": total_questions,
        "percentage": score_pct,
        "analysis": detailed_analysis
    }

@router.get("/student/quiz/history")
def get_quiz_history(
    current_user: User = Depends(require_roles("STUDENT", "TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    attempts = db.query(QuizAttempt).filter(
        QuizAttempt.student_id == current_user.id
    ).order_by(QuizAttempt.attempted_at.desc()).limit(10).all()

    result = []
    for att in attempts:
        try:
            analysis_data = json.loads(att.detailed_analysis)
        except Exception:
            analysis_data = {}

        result.append({
            "id": att.id,
            "subject": att.subject,
            "score": float(att.score_obtained),
            "total": float(att.total_score),
            "percentage": float(att.percentage),
            "attempted_at": att.attempted_at.strftime("%d %b %Y, %I:%M %p"),
            "analysis": analysis_data
        })
    return result

# --- TEACHER MATERIALS UPLOADER ---
@router.post("/teacher/materials")
def upload_study_material(
    req: MaterialUploadRequest,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    material = StudyMaterial(
        org_id=current_user.org_id,
        batch_id=req.batch_id,
        uploader_id=current_user.id,
        title=req.title,
        description=req.description,
        file_url=req.file_url,
        file_type=req.file_type or "Google Drive PDF"
    )
    db.add(material)
    db.commit()
    db.refresh(material)
    return material

@router.get("/teacher/materials/{batch_id}")
def get_batch_materials(
    batch_id: str,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    materials = db.query(StudyMaterial).filter(
        StudyMaterial.batch_id == batch_id,
        StudyMaterial.org_id == current_user.org_id
    ).order_by(StudyMaterial.uploaded_at.desc()).all()

    return [
        {
            "id": m.id,
            "title": m.title,
            "description": m.description,
            "file_url": m.file_url,
            "file_type": m.file_type,
            "uploaded_at": m.uploaded_at.strftime("%d %b %Y")
        }
        for m in materials
    ]

# --- WHATSAPP LIVE MONITOR ---
@router.get("/whatsapp/logs")
def get_live_whatsapp_logs():
    return WhatsAppService.get_logs(limit=50)
