from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.models import (
    User, Batch, BatchEnrollment, Assessment, StudentGrade, UserRole
)
from app.services.analytics_engine import AnalyticsEngine

router = APIRouter(prefix="/api/v1/academics", tags=["Academics & Predictive Tracking"])

class AssessmentCreate(BaseModel):
    batch_id: str
    title: str
    max_marks: float
    exam_date: Optional[date] = None
    answer_key_url: Optional[str] = None

class AnswerKeyUpdate(BaseModel):
    answer_key_url: str

class GradeEntryItem(BaseModel):
    student_id: str
    marks_obtained: float
    custom_grade: Optional[str] = None  # e.g. "A+", "Needs Focus"
    student_answer_sheet_url: Optional[str] = None

class SubmitGradesRequest(BaseModel):
    grades: List[GradeEntryItem]

@router.get("/assessments")
def list_assessments(
    batch_id: Optional[str] = None,
    current_user: User = Depends(require_roles("TEACHER", "OWNER", "PARENT", "STUDENT")),
    db: Session = Depends(get_db)
):
    query = db.query(Assessment).filter(Assessment.org_id == current_user.org_id)
    if batch_id:
        query = query.filter(Assessment.batch_id == batch_id)
    assessments = query.order_by(Assessment.exam_date.desc()).all()

    result = []
    for a in assessments:
        graded_count = db.query(StudentGrade).filter(StudentGrade.assessment_id == a.id).count()
        risk_count = db.query(StudentGrade).filter(
            StudentGrade.assessment_id == a.id,
            StudentGrade.risk_flag == True
        ).count()
        batch = db.query(Batch).filter(Batch.id == a.batch_id).first()

        result.append({
            "id": a.id,
            "batch_id": a.batch_id,
            "batch_name": batch.name if batch else "Unknown Batch",
            "title": a.title,
            "max_marks": float(a.max_marks),
            "exam_date": str(a.exam_date),
            "answer_key_url": a.answer_key_url,
            "graded_count": graded_count,
            "at_risk_count": risk_count
        })
    return result

@router.post("/assessments")
def create_assessment(
    req: AssessmentCreate,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    batch = db.query(Batch).filter(
        Batch.id == req.batch_id,
        Batch.org_id == current_user.org_id
    ).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    assessment = Assessment(
        org_id=current_user.org_id,
        batch_id=req.batch_id,
        title=req.title,
        max_marks=req.max_marks,
        exam_date=req.exam_date or date.today(),
        answer_key_url=req.answer_key_url
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment

@router.patch("/assessments/{assessment_id}/answer-key")
def update_assessment_answer_key(
    assessment_id: str,
    req: AnswerKeyUpdate,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    assessment = db.query(Assessment).filter(
        Assessment.id == assessment_id,
        Assessment.org_id == current_user.org_id
    ).first()
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    assessment.answer_key_url = req.answer_key_url
    db.commit()
    return {"status": "success", "message": "Answer key URL updated", "answer_key_url": assessment.answer_key_url}

@router.get("/assessments/{assessment_id}/gradebook")
def get_assessment_gradebook(
    assessment_id: str,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    assessment = db.query(Assessment).filter(
        Assessment.id == assessment_id,
        Assessment.org_id == current_user.org_id
    ).first()
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    batch = db.query(Batch).filter(Batch.id == assessment.batch_id).first()
    enrollments = db.query(BatchEnrollment).filter(BatchEnrollment.batch_id == assessment.batch_id).all()

    gradebook_rows = []
    for enr in enrollments:
        student = db.query(User).filter(User.id == enr.student_id).first()
        if not student:
            continue

        existing_grade = db.query(StudentGrade).filter(
            StudentGrade.assessment_id == assessment.id,
            StudentGrade.student_id == student.id
        ).first()

        gradebook_rows.append({
            "student_id": student.id,
            "student_name": student.full_name,
            "phone": student.phone,
            "marks_obtained": float(existing_grade.marks_obtained) if existing_grade else None,
            "percentage": round(float(existing_grade.marks_obtained) / float(assessment.max_marks) * 100, 1) if (existing_grade and float(assessment.max_marks) > 0) else None,
            "custom_grade": existing_grade.custom_grade if existing_grade else "",
            "risk_flag": existing_grade.risk_flag if existing_grade else False,
            "student_answer_sheet_url": existing_grade.student_answer_sheet_url if existing_grade else None
        })

    return {
        "assessment_id": assessment.id,
        "assessment_title": assessment.title,
        "max_marks": float(assessment.max_marks),
        "exam_date": str(assessment.exam_date),
        "answer_key_url": assessment.answer_key_url,
        "batch_id": batch.id if batch else None,
        "batch_name": batch.name if batch else None,
        "students": gradebook_rows
    }

@router.post("/assessments/{assessment_id}/grades")
def submit_grades(
    assessment_id: str,
    req: SubmitGradesRequest,
    current_user: User = Depends(require_roles("TEACHER", "OWNER")),
    db: Session = Depends(get_db)
):
    """
    Submits score entry + custom remarks and executes the Predictive Tracking Engine.
    Auto-flags student risk_flag=True if marks drop >15% vs moving average.
    Also updates student_answer_sheet_url if provided.
    """
    assessment = db.query(Assessment).filter(
        Assessment.id == assessment_id,
        Assessment.org_id == current_user.org_id
    ).first()
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    saved_grades = []
    at_risk_students = []

    for item in req.grades:
        grade = db.query(StudentGrade).filter(
            StudentGrade.assessment_id == assessment.id,
            StudentGrade.student_id == item.student_id
        ).first()

        # Run Predictive Moving Average Risk Evaluation
        is_at_risk, moving_avg, current_pct = AnalyticsEngine.evaluate_risk_flag(
            db=db,
            student_id=item.student_id,
            current_assessment_id=assessment.id,
            current_marks=item.marks_obtained,
            current_max_marks=float(assessment.max_marks)
        )

        if grade:
            grade.marks_obtained = item.marks_obtained
            grade.custom_grade = item.custom_grade
            grade.risk_flag = is_at_risk
            if item.student_answer_sheet_url is not None:
                grade.student_answer_sheet_url = item.student_answer_sheet_url
        else:
            grade = StudentGrade(
                assessment_id=assessment.id,
                student_id=item.student_id,
                marks_obtained=item.marks_obtained,
                custom_grade=item.custom_grade,
                risk_flag=is_at_risk,
                student_answer_sheet_url=item.student_answer_sheet_url
            )
            db.add(grade)

        student = db.query(User).filter(User.id == item.student_id).first()
        student_name = student.full_name if student else "Student"

        if is_at_risk:
            at_risk_students.append({
                "student_name": student_name,
                "moving_avg": moving_avg,
                "current_score": current_pct,
                "drop_margin": round(moving_avg - current_pct, 1)
            })

        saved_grades.append({
            "student_id": item.student_id,
            "student_name": student_name,
            "marks_obtained": item.marks_obtained,
            "custom_grade": item.custom_grade,
            "risk_flag": is_at_risk,
            "moving_average_pct": moving_avg,
            "current_pct": current_pct,
            "student_answer_sheet_url": grade.student_answer_sheet_url
        })

    db.commit()

    return {
        "status": "success",
        "message": f"Successfully graded {len(saved_grades)} students. {len(at_risk_students)} flagged at academic risk.",
        "at_risk_count": len(at_risk_students),
        "at_risk_students": at_risk_students,
        "grades": saved_grades
    }
