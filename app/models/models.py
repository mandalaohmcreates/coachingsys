import uuid
from datetime import datetime, date
import enum
from sqlalchemy import (
    Column, String, Text, Numeric, Boolean, Date, DateTime, Integer,
    ForeignKey, Enum, UniqueConstraint
)
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class UserRole(str, enum.Enum):
    OWNER = "OWNER"
    TEACHER = "TEACHER"
    PARENT = "PARENT"
    STUDENT = "STUDENT"

class AttendanceStatus(str, enum.Enum):
    PRESENT = "PRESENT"
    ABSENT = "ABSENT"
    LATE = "LATE"

class SKUType(str, enum.Enum):
    TUITION_FEE = "TUITION_FEE"
    RECORDED_COURSE = "RECORDED_COURSE"
    TEST_SERIES = "TEST_SERIES"
    STUDY_PDF = "STUDY_PDF"

class TxnStatus(str, enum.Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    PARTIAL = "PARTIAL"
    OVERDUE = "OVERDUE"

class AnswerSheetRequestStatus(str, enum.Enum):
    PENDING = "PENDING"
    FULFILLED = "FULFILLED"

class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(150), nullable=False)
    subdomain = Column(String(80), unique=True, nullable=False, index=True)
    monthly_rent = Column(Numeric(10, 2), default=0.00)
    owner_is_teacher = Column(Boolean, default=False)
    whatsapp_phone_id = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    users = relationship("User", back_populates="organization", cascade="all, delete-orphan", foreign_keys="User.org_id")
    batches = relationship("Batch", back_populates="organization", cascade="all, delete-orphan")
    digital_skus = relationship("DigitalSKU", back_populates="organization", cascade="all, delete-orphan")
    fee_invoices = relationship("FeeInvoice", back_populates="organization", cascade="all, delete-orphan")
    expenses = relationship("InstituteExpense", back_populates="organization", cascade="all, delete-orphan")
    demo_leads = relationship("DemoLead", back_populates="organization", cascade="all, delete-orphan")

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(Enum(UserRole), nullable=False)
    full_name = Column(String(120), nullable=False)
    phone = Column(String(20), nullable=False, index=True)
    email = Column(String(150), nullable=True)
    password_hash = Column(Text, nullable=False)
    parent_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    monthly_salary = Column(Numeric(10, 2), default=0.00)
    is_active = Column(Boolean, default=True)

    __table_args__ = (
        UniqueConstraint("org_id", "phone", "role", name="uq_org_phone_role"),
    )

    # Relationships
    organization = relationship("Organization", back_populates="users", foreign_keys=[org_id])
    parent = relationship("User", remote_side=[id], backref="children")
    batches_taught = relationship("Batch", back_populates="teacher", foreign_keys="Batch.teacher_id")
    enrollments = relationship("BatchEnrollment", back_populates="student", cascade="all, delete-orphan")
    attendance_records = relationship("AttendanceLog", back_populates="student", cascade="all, delete-orphan")
    invoices = relationship("FeeInvoice", back_populates="student", cascade="all, delete-orphan")
    grades = relationship("StudentGrade", back_populates="student", cascade="all, delete-orphan")

class Batch(Base):
    __tablename__ = "batches"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    teacher_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(100), nullable=False)
    schedule_cron = Column(String(100), nullable=True)
    monthly_fee = Column(Numeric(10, 2), nullable=False)

    # Relationships
    organization = relationship("Organization", back_populates="batches")
    teacher = relationship("User", back_populates="batches_taught", foreign_keys=[teacher_id])
    enrollments = relationship("BatchEnrollment", back_populates="batch", cascade="all, delete-orphan")
    attendance_logs = relationship("AttendanceLog", back_populates="batch", cascade="all, delete-orphan")
    assessments = relationship("Assessment", back_populates="batch", cascade="all, delete-orphan")
    materials = relationship("StudyMaterial", back_populates="batch", cascade="all, delete-orphan")

class BatchEnrollment(Base):
    __tablename__ = "batch_enrollments"

    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="CASCADE"), primary_key=True)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    discount_amount = Column(Numeric(10, 2), default=0.00)
    joined_at = Column(Date, default=date.today)

    # Relationships
    batch = relationship("Batch", back_populates="enrollments")
    student = relationship("User", back_populates="enrollments")

class AttendanceLog(Base):
    __tablename__ = "attendance_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    class_date = Column(Date, nullable=False, default=date.today)
    status = Column(Enum(AttendanceStatus), nullable=False)
    whatsapp_alert_sent = Column(Boolean, default=False)
    marked_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint("batch_id", "student_id", "class_date", name="uq_batch_student_date"),
    )

    batch = relationship("Batch", back_populates="attendance_logs")
    student = relationship("User", back_populates="attendance_records")

class DigitalSKU(Base):
    __tablename__ = "digital_skus"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(150), nullable=False)
    type = Column(Enum(SKUType), nullable=False)
    price = Column(Numeric(10, 2), nullable=False)
    s3_resource_key = Column(Text, nullable=True)

    organization = relationship("Organization", back_populates="digital_skus")
    invoices = relationship("FeeInvoice", back_populates="sku")

class FeeInvoice(Base):
    __tablename__ = "fee_invoices"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    sku_id = Column(String(36), ForeignKey("digital_skus.id", ondelete="SET NULL"), nullable=True)
    amount_due = Column(Numeric(10, 2), nullable=False)
    amount_paid = Column(Numeric(10, 2), default=0.00)
    due_date = Column(Date, nullable=False)
    status = Column(Enum(TxnStatus), default=TxnStatus.PENDING)
    razorpay_link_id = Column(String(100), nullable=True)
    upi_payment_url = Column(Text, nullable=True)
    receipt_pdf_url = Column(Text, nullable=True)

    organization = relationship("Organization", back_populates="fee_invoices")
    student = relationship("User", back_populates="invoices")
    sku = relationship("DigitalSKU", back_populates="invoices")

class InstituteExpense(Base):
    __tablename__ = "institute_expenses"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    category = Column(String(50), nullable=False)  # 'RENT', 'TEACHER_PAYOUT', 'UTILITIES'
    recipient_teacher_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    amount = Column(Numeric(10, 2), nullable=False)
    expense_date = Column(Date, default=date.today, nullable=False)
    notes = Column(Text, nullable=True)

    organization = relationship("Organization", back_populates="expenses")
    teacher = relationship("User", foreign_keys=[recipient_teacher_id])

class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(120), nullable=False)
    max_marks = Column(Numeric(6, 2), nullable=False)
    exam_date = Column(Date, nullable=False, default=date.today)
    answer_key_url = Column(Text, nullable=True)  # Teacher model solutions / Google Drive link

    batch = relationship("Batch", back_populates="assessments")
    grades = relationship("StudentGrade", back_populates="assessment", cascade="all, delete-orphan")
    requests = relationship("AnswerSheetRequest", back_populates="assessment", cascade="all, delete-orphan")

class StudentGrade(Base):
    __tablename__ = "student_grades"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    assessment_id = Column(String(36), ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    marks_obtained = Column(Numeric(6, 2), nullable=False)
    custom_grade = Column(String(20), nullable=True)  # Teacher's custom remark/grade e.g., "A+", "Needs Focus"
    risk_flag = Column(Boolean, default=False)
    student_answer_sheet_url = Column(Text, nullable=True)  # Student's evaluated copy (Drive/PDF link)

    assessment = relationship("Assessment", back_populates="grades")
    student = relationship("User", back_populates="grades")

class AnswerSheetRequest(Base):
    __tablename__ = "answer_sheet_requests"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    assessment_id = Column(String(36), ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    parent_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    teacher_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(Enum(AnswerSheetRequestStatus), default=AnswerSheetRequestStatus.PENDING)
    requested_at = Column(DateTime, default=datetime.utcnow)
    fulfilled_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)

    assessment = relationship("Assessment", back_populates="requests")
    student = relationship("User", foreign_keys=[student_id])
    parent = relationship("User", foreign_keys=[parent_id])
    teacher = relationship("User", foreign_keys=[teacher_id])

class DemoLead(Base):
    __tablename__ = "demo_leads"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    student_name = Column(String(120), nullable=False)
    parent_phone = Column(String(20), nullable=False)
    interested_batch_id = Column(String(36), ForeignKey("batches.id", ondelete="SET NULL"), nullable=True)
    demo_date = Column(Date, nullable=True)
    converted_to_student = Column(Boolean, default=False)

    organization = relationship("Organization", back_populates="demo_leads")
    batch = relationship("Batch")

class StudyMaterial(Base):
    __tablename__ = "study_materials"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="CASCADE"), nullable=False)
    uploader_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    file_url = Column(Text, nullable=False)
    file_type = Column(String(50), default="PDF")
    uploaded_at = Column(DateTime, default=datetime.utcnow)

    batch = relationship("Batch", back_populates="materials")
    uploader = relationship("User")

# --- ADAPTIVE DIAGNOSTIC QUIZ SYSTEM ---
class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    subject = Column(String(50), nullable=False)  # "Physics", "Chemistry", "Mathematics"
    chapter = Column(String(100), nullable=False)  # e.g. "Rotational Dynamics"
    topic = Column(String(100), nullable=False)    # e.g. "Rolling Motion & Angular Momentum"
    subtopic_concept = Column(String(150), nullable=False)  # e.g. "Friction & Instantaneous Center of Zero Velocity"
    difficulty = Column(String(20), default="MEDIUM")  # "EASY", "MEDIUM", "HARD"
    question_text = Column(Text, nullable=False)
    options = Column(Text, nullable=False)  # JSON-encoded array of options
    correct_option_index = Column(Integer, nullable=False)
    explanation = Column(Text, nullable=True)

class QuizAttempt(Base):
    __tablename__ = "quiz_attempts"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    subject = Column(String(50), nullable=False)
    score_obtained = Column(Numeric(5, 2), nullable=False)
    total_score = Column(Numeric(5, 2), nullable=False)
    percentage = Column(Numeric(5, 2), nullable=False)
    detailed_analysis = Column(Text, nullable=False)  # JSON with 4-level deep hierarchy breakdown
    attempted_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("User")

# --- AI EXAM PROCTORING & CLASSROOM MONITORING SYSTEM ---
class AIExamSession(Base):
    __tablename__ = "ai_exam_sessions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    batch_id = Column(String(36), ForeignKey("batches.id", ondelete="CASCADE"), nullable=False)
    assessment_id = Column(String(36), ForeignKey("assessments.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(150), nullable=False)
    hall_name = Column(String(100), nullable=False)
    start_time = Column(DateTime, default=datetime.utcnow)
    end_time = Column(DateTime, nullable=True)
    status = Column(String(30), default="SCHEDULED") # SCHEDULED, IN_PROGRESS, COMPLETED

    organization = relationship("Organization")
    batch = relationship("Batch")
    assessment = relationship("Assessment")

class AICameraFeed(Base):
    __tablename__ = "ai_camera_feeds"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    exam_session_id = Column(String(36), ForeignKey("ai_exam_sessions.id", ondelete="SET NULL"), nullable=True)
    camera_name = Column(String(100), nullable=False)
    stream_url = Column(Text, nullable=False)
    hall_zone = Column(String(100), default="Zone 1 - Front Desks")
    is_active = Column(Boolean, default=True)

    organization = relationship("Organization")
    exam_session = relationship("AIExamSession")

class AIProctoringEvent(Base):
    __tablename__ = "ai_proctoring_events"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    org_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    exam_id = Column(String(36), ForeignKey("ai_exam_sessions.id", ondelete="CASCADE"), nullable=True)
    camera_id = Column(String(36), ForeignKey("ai_camera_feeds.id", ondelete="SET NULL"), nullable=True)
    student_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    seat_id = Column(String(50), nullable=True)
    event_type = Column(String(60), nullable=False)
    category = Column(String(30), default="EXAM") # EXAM or CLASSROOM
    confidence = Column(Numeric(5, 4), nullable=False)
    duration_sec = Column(Numeric(6, 2), default=1.0)
    frequency = Column(Integer, default=1)
    timestamp = Column(DateTime, default=datetime.utcnow)
    clip_url = Column(Text, nullable=True)
    model_version = Column(String(50), default="yolo11n_proctor_v1")
    review_status = Column(String(30), default="PENDING_REVIEW") # PENDING_REVIEW, VERIFIED_INCIDENT, DISMISSED
    notes = Column(Text, nullable=True)

    organization = relationship("Organization")
    exam_session = relationship("AIExamSession")
    camera = relationship("AICameraFeed")
    student = relationship("User")

class AIModelRegistry(Base):
    __tablename__ = "ai_model_registry"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    model_name = Column(String(100), nullable=False)
    version = Column(String(50), nullable=False)
    architecture = Column(String(100), nullable=False)
    training_dataset = Column(String(100), nullable=False)
    dataset_license = Column(String(80), default="AGPL-3.0")
    training_configuration = Column(Text, nullable=True) # JSON
    evaluation_metrics = Column(Text, nullable=True) # JSON
    checkpoint_path = Column(Text, nullable=False)
    deployment_status = Column(String(30), default="PRODUCTION") # PRETRAINED, FINE_TUNED, PRODUCTION, EXPERIMENTAL, DEPRECATED
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
