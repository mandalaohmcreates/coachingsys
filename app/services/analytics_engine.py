from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.models.models import StudentGrade, Assessment, User, Batch, AttendanceLog, AttendanceStatus

class AnalyticsEngine:
    @staticmethod
    def evaluate_risk_flag(
        db: Session,
        student_id: str,
        current_assessment_id: str,
        current_marks: float,
        current_max_marks: float
    ) -> Tuple[bool, float, float]:
        """
        Calculates student moving average percentage and determines if score dropped >15% vs moving average.
        Returns: (risk_flag: bool, moving_average_pct: float, current_pct: float)
        """
        current_pct = (current_marks / current_max_marks) * 100.0 if current_max_marks > 0 else 0.0

        # Fetch prior assessments for this student
        prior_grades = (
            db.query(StudentGrade, Assessment)
            .join(Assessment, StudentGrade.assessment_id == Assessment.id)
            .filter(
                StudentGrade.student_id == student_id,
                StudentGrade.assessment_id != current_assessment_id
            )
            .order_by(Assessment.exam_date.desc())
            .limit(5)
            .all()
        )

        if not prior_grades:
            # First exam - no historical drop-off comparison possible yet
            return (False, current_pct, current_pct)

        prior_percentages = [
            (float(grade.marks_obtained) / float(assessment.max_marks) * 100.0)
            for grade, assessment in prior_grades
            if float(assessment.max_marks) > 0
        ]

        if not prior_percentages:
            return (False, current_pct, current_pct)

        moving_avg = sum(prior_percentages) / len(prior_percentages)

        # Drop > 15% vs moving average
        drop = moving_avg - current_pct
        risk_flag = drop > 15.0

        return (risk_flag, round(moving_avg, 2), round(current_pct, 2))

    @staticmethod
    def get_student_performance_summary(db: Session, student_id: str) -> Dict[str, Any]:
        """
        Returns complete performance trajectory for student portal.
        """
        grades_query = (
            db.query(StudentGrade, Assessment, Batch)
            .join(Assessment, StudentGrade.assessment_id == Assessment.id)
            .join(Batch, Assessment.batch_id == Batch.id)
            .filter(StudentGrade.student_id == student_id)
            .order_by(Assessment.exam_date.asc())
            .all()
        )

        exam_history = []
        percentages = []
        risk_count = 0

        for grade, assessment, batch in grades_query:
            pct = (float(grade.marks_obtained) / float(assessment.max_marks) * 100.0) if float(assessment.max_marks) > 0 else 0
            if grade.risk_flag:
                risk_count += 1
            percentages.append(pct)
            exam_history.append({
                "assessment_id": assessment.id,
                "assessment_title": assessment.title,
                "batch_name": batch.name,
                "exam_date": str(assessment.exam_date),
                "marks_obtained": float(grade.marks_obtained),
                "max_marks": float(assessment.max_marks),
                "percentage": round(pct, 1),
                "custom_grade": grade.custom_grade,
                "risk_flag": grade.risk_flag
            })

        overall_avg = round(sum(percentages) / len(percentages), 1) if percentages else 0.0

        # Attendance calculation
        total_classes = db.query(AttendanceLog).filter(AttendanceLog.student_id == student_id).count()
        present_classes = db.query(AttendanceLog).filter(
            AttendanceLog.student_id == student_id,
            AttendanceLog.status == AttendanceStatus.PRESENT
        ).count()
        attendance_pct = round((present_classes / total_classes * 100), 1) if total_classes > 0 else 100.0

        return {
            "overall_average_pct": overall_avg,
            "total_assessments": len(exam_history),
            "at_risk_tests_count": risk_count,
            "attendance_pct": attendance_pct,
            "total_classes": total_classes,
            "present_classes": present_classes,
            "exam_history": exam_history
        }
