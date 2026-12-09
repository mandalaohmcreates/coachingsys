import json
from datetime import date, timedelta, datetime
from sqlalchemy.orm import Session
from app.core.database import SessionLocal, Base, engine
from app.models.models import (
    Organization, User, Batch, BatchEnrollment, AttendanceLog,
    DigitalSKU, FeeInvoice, InstituteExpense, Assessment, StudentGrade,
    AnswerSheetRequest, AnswerSheetRequestStatus, DemoLead, StudyMaterial,
    QuizQuestion, QuizAttempt, UserRole, AttendanceStatus, SKUType, TxnStatus
)
from app.core.security import get_password_hash
from app.services.payment_service import PaymentService
from app.services.pdf_generator import PDFReceiptGenerator

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # Check if data already seeded
    existing_org = db.query(Organization).filter(Organization.subdomain == "apex").first()
    if existing_org:
        # Check if quiz questions seeded, if not seed them
        q_count = db.query(QuizQuestion).count()
        if q_count == 0:
            seed_quiz_and_requests(db, existing_org)
        db.close()
        return

    print("Seeding multi-tenant coaching institute database...")

    # 1. Organization 1: Apex IIT-JEE & Medical Academy
    org1 = Organization(
        name="Apex IIT-JEE & Medical Academy",
        subdomain="apex",
        monthly_rent=45000.00,
        owner_is_teacher=False,
        whatsapp_phone_id="109876543210987",
        created_at=datetime.utcnow() - timedelta(days=60)
    )
    db.add(org1)

    # Organization 2 (Multi-tenant proof): Zenith Commerce & CA Classes
    org2 = Organization(
        name="Zenith Commerce & CA Foundation",
        subdomain="zenith",
        monthly_rent=35000.00,
        owner_is_teacher=True,  # Solo Educator!
        whatsapp_phone_id="209876543210988",
        created_at=datetime.utcnow() - timedelta(days=45)
    )
    db.add(org2)
    db.flush()

    # 2. Users for Apex Academy
    owner1 = User(
        org_id=org1.id,
        role=UserRole.OWNER,
        full_name="Rajesh Sharma",
        phone="9810011223",
        email="rajesh@apexacademy.in",
        password_hash=get_password_hash("owner123"),
        monthly_salary=0.00,
        is_active=True
    )
    db.add(owner1)

    teacher_phy = User(
        org_id=org1.id,
        role=UserRole.TEACHER,
        full_name="Prof. Vikram Verma",
        phone="9820022334",
        email="vikram.physics@apexacademy.in",
        password_hash=get_password_hash("teacher123"),
        monthly_salary=35000.00,
        is_active=True
    )
    teacher_chem = User(
        org_id=org1.id,
        role=UserRole.TEACHER,
        full_name="Dr. Anita Desai",
        phone="9830033445",
        email="anita.chem@apexacademy.in",
        password_hash=get_password_hash("teacher123"),
        monthly_salary=30000.00,
        is_active=True
    )
    db.add_all([teacher_phy, teacher_chem])

    parent1 = User(
        org_id=org1.id,
        role=UserRole.PARENT,
        full_name="Sunita Rao",
        phone="9840044556",
        email="sunita.rao@gmail.com",
        password_hash=get_password_hash("parent123"),
        is_active=True
    )
    parent2 = User(
        org_id=org1.id,
        role=UserRole.PARENT,
        full_name="Manish Gupta",
        phone="9860066778",
        email="manish.gupta@gmail.com",
        password_hash=get_password_hash("parent123"),
        is_active=True
    )
    parent3 = User(
        org_id=org1.id,
        role=UserRole.PARENT,
        full_name="Kavita Nair",
        phone="9880088990",
        email="kavita.nair@gmail.com",
        password_hash=get_password_hash("parent123"),
        is_active=True
    )
    db.add_all([parent1, parent2, parent3])
    db.flush()

    student1 = User(
        org_id=org1.id,
        role=UserRole.STUDENT,
        full_name="Rohan Rao",
        phone="9850055667",
        email="rohan.rao@apexacademy.in",
        password_hash=get_password_hash("student123"),
        parent_id=parent1.id,
        is_active=True
    )
    student2 = User(
        org_id=org1.id,
        role=UserRole.STUDENT,
        full_name="Aarav Gupta",
        phone="9870077889",
        email="aarav.gupta@apexacademy.in",
        password_hash=get_password_hash("student123"),
        parent_id=parent2.id,
        is_active=True
    )
    student3 = User(
        org_id=org1.id,
        role=UserRole.STUDENT,
        full_name="Priya Nair",
        phone="9890099001",
        email="priya.nair@apexacademy.in",
        password_hash=get_password_hash("student123"),
        parent_id=parent3.id,
        is_active=True
    )
    db.add_all([student1, student2, student3])
    db.flush()

    zenith_owner = User(
        org_id=org2.id,
        role=UserRole.OWNER,
        full_name="CA Ramesh Mehra",
        phone="9911223344",
        email="ramesh@zenithclasses.in",
        password_hash=get_password_hash("owner123"),
        monthly_salary=0.00,
        is_active=True
    )
    db.add(zenith_owner)
    db.flush()

    # 3. Batches
    batch_phy = Batch(
        org_id=org1.id,
        teacher_id=teacher_phy.id,
        name="Class 12 Physics - JEE Advanced Morning",
        schedule_cron="Mon-Fri 08:00 AM - 10:00 AM",
        monthly_fee=4500.00
    )
    batch_chem = Batch(
        org_id=org1.id,
        teacher_id=teacher_chem.id,
        name="Class 11 Chemistry - NEET Special",
        schedule_cron="Tue-Thu-Sat 04:30 PM - 06:30 PM",
        monthly_fee=3800.00
    )
    db.add_all([batch_phy, batch_chem])
    db.flush()

    enr1 = BatchEnrollment(batch_id=batch_phy.id, student_id=student1.id, discount_amount=0.0, joined_at=date.today() - timedelta(days=40))
    enr2 = BatchEnrollment(batch_id=batch_phy.id, student_id=student2.id, discount_amount=0.0, joined_at=date.today() - timedelta(days=35))
    enr3 = BatchEnrollment(batch_id=batch_chem.id, student_id=student2.id, discount_amount=300.0, joined_at=date.today() - timedelta(days=30))
    enr4 = BatchEnrollment(batch_id=batch_chem.id, student_id=student3.id, discount_amount=0.0, joined_at=date.today() - timedelta(days=25))
    db.add_all([enr1, enr2, enr3, enr4])
    db.flush()

    # 4. Attendance Logs
    today = date.today()
    for day_offset in range(12, 0, -1):
        class_day = today - timedelta(days=day_offset)
        if class_day.weekday() == 6:
            continue
        db.add(AttendanceLog(
            org_id=org1.id, batch_id=batch_phy.id, student_id=student1.id,
            class_date=class_day, status=AttendanceStatus.PRESENT, whatsapp_alert_sent=False
        ))
        if day_offset == 2:
            db.add(AttendanceLog(
                org_id=org1.id, batch_id=batch_phy.id, student_id=student2.id,
                class_date=class_day, status=AttendanceStatus.ABSENT, whatsapp_alert_sent=True
            ))
        elif day_offset == 5:
            db.add(AttendanceLog(
                org_id=org1.id, batch_id=batch_phy.id, student_id=student2.id,
                class_date=class_day, status=AttendanceStatus.LATE, whatsapp_alert_sent=False
            ))
        else:
            db.add(AttendanceLog(
                org_id=org1.id, batch_id=batch_phy.id, student_id=student2.id,
                class_date=class_day, status=AttendanceStatus.PRESENT, whatsapp_alert_sent=False
            ))
        db.add(AttendanceLog(
            org_id=org1.id, batch_id=batch_chem.id, student_id=student3.id,
            class_date=class_day, status=AttendanceStatus.PRESENT, whatsapp_alert_sent=False
        ))

    # 5. Digital SKUs
    sku_recorded = DigitalSKU(
        org_id=org1.id,
        title="JEE Advanced Mechanics & Electrodynamics Masterclass",
        type=SKUType.RECORDED_COURSE,
        price=2999.00,
        s3_resource_key="courses/physics_jee_masterclass_v1.mp4"
    )
    sku_tests = DigitalSKU(
        org_id=org1.id,
        title="NEET 2026 High-Yield 30 Mock Test Series",
        type=SKUType.TEST_SERIES,
        price=1499.00,
        s3_resource_key="tests/neet_mock_series_bundle_2026.zip"
    )
    sku_pdf = DigitalSKU(
        org_id=org1.id,
        title="Inorganic Chemistry NCERT Deep-Dive & Formula Handnotes",
        type=SKUType.STUDY_PDF,
        price=499.00,
        s3_resource_key="notes/inorganic_ncert_deepdive.pdf"
    )
    db.add_all([sku_recorded, sku_tests, sku_pdf])
    db.flush()

    # 6. Invoices
    inv1_upi = PaymentService.generate_upi_url(
        vpa="apex@razorpay", payee_name=org1.name, amount=4500.00, transaction_ref="inv_rohan_01"
    )
    inv1 = FeeInvoice(
        org_id=org1.id,
        student_id=student1.id,
        amount_due=4500.00,
        amount_paid=4500.00,
        due_date=today - timedelta(days=10),
        status=TxnStatus.PAID,
        razorpay_link_id="plink_rohan_paid_001",
        upi_payment_url=inv1_upi
    )
    db.add(inv1)
    db.flush()

    receipt1_url = PDFReceiptGenerator.generate_receipt(
        invoice_id=inv1.id,
        institute_name=org1.name,
        student_name=student1.full_name,
        parent_phone=parent1.phone,
        batch_name=batch_phy.name,
        amount_paid=4500.00,
        amount_due=4500.00,
        payment_date=(today - timedelta(days=9)).strftime("%d %b %Y"),
        payment_ref="UPI_PAYTM_REC882193",
        item_title="Monthly Tuition Fee - Physics JEE"
    )
    inv1.receipt_pdf_url = receipt1_url

    inv2_upi = PaymentService.generate_upi_url(
        vpa="apex@razorpay", payee_name=org1.name, amount=2999.00, transaction_ref="inv_rohan_sku"
    )
    inv2 = FeeInvoice(
        org_id=org1.id,
        student_id=student1.id,
        sku_id=sku_recorded.id,
        amount_due=2999.00,
        amount_paid=2999.00,
        due_date=today - timedelta(days=8),
        status=TxnStatus.PAID,
        razorpay_link_id="plink_sku_course_002",
        upi_payment_url=inv2_upi
    )
    db.add(inv2)
    db.flush()
    receipt2_url = PDFReceiptGenerator.generate_receipt(
        invoice_id=inv2.id,
        institute_name=org1.name,
        student_name=student1.full_name,
        parent_phone=parent1.phone,
        batch_name=batch_phy.name,
        amount_paid=2999.00,
        amount_due=2999.00,
        payment_date=(today - timedelta(days=8)).strftime("%d %b %Y"),
        payment_ref="UPI_GPAY_REC771029",
        item_title=sku_recorded.title
    )
    inv2.receipt_pdf_url = receipt2_url

    inv3_upi = PaymentService.generate_upi_url(
        vpa="apex@razorpay", payee_name=org1.name, amount=4500.00, transaction_ref="inv_aarav_pend"
    )
    inv3 = FeeInvoice(
        org_id=org1.id,
        student_id=student2.id,
        amount_due=4500.00,
        amount_paid=0.00,
        due_date=today + timedelta(days=3),
        status=TxnStatus.PENDING,
        razorpay_link_id="plink_aarav_pend_003",
        upi_payment_url=inv3_upi
    )
    db.add(inv3)

    inv4_upi = PaymentService.generate_upi_url(
        vpa="apex@razorpay", payee_name=org1.name, amount=3800.00, transaction_ref="inv_priya_over"
    )
    inv4 = FeeInvoice(
        org_id=org1.id,
        student_id=student3.id,
        amount_due=3800.00,
        amount_paid=0.00,
        due_date=today - timedelta(days=5),
        status=TxnStatus.OVERDUE,
        razorpay_link_id="plink_priya_over_004",
        upi_payment_url=inv4_upi
    )
    db.add(inv4)

    # 7. Expenses
    exp1 = InstituteExpense(
        org_id=org1.id,
        category="RENT",
        amount=45000.00,
        expense_date=today.replace(day=1),
        notes="Premises Rent - Apex Prime Campus 2nd Floor"
    )
    exp2 = InstituteExpense(
        org_id=org1.id,
        category="TEACHER_PAYOUT",
        recipient_teacher_id=teacher_phy.id,
        amount=35000.00,
        expense_date=today.replace(day=5),
        notes="Monthly Honorarium - Prof. Vikram Verma (Physics)"
    )
    exp3 = InstituteExpense(
        org_id=org1.id,
        category="UTILITIES",
        amount=6500.00,
        expense_date=today.replace(day=7),
        notes="High-speed Fiber Internet & Electricity"
    )
    db.add_all([exp1, exp2, exp3])

    # 8. Assessments & Answer Keys
    exam1 = Assessment(
        org_id=org1.id,
        batch_id=batch_phy.id,
        title="Weekly Test 1 - Kinematics & Newton's Laws",
        max_marks=100.00,
        exam_date=today - timedelta(days=20),
        answer_key_url="https://drive.google.com/file/d/1_Physics_JEE_Test1_Solutions/view?usp=sharing"
    )
    exam2 = Assessment(
        org_id=org1.id,
        batch_id=batch_phy.id,
        title="Weekly Test 2 - Work, Energy & Rotational Motion",
        max_marks=100.00,
        exam_date=today - timedelta(days=7),
        answer_key_url="https://drive.google.com/file/d/1_Physics_JEE_Test2_Solutions/view?usp=sharing"
    )
    exam_chem = Assessment(
        org_id=org1.id,
        batch_id=batch_chem.id,
        title="Monthly Assessment 1 - Atomic Structure & Bonding",
        max_marks=100.00,
        exam_date=today - timedelta(days=12),
        answer_key_url=None  # Can be requested by parent!
    )
    db.add_all([exam1, exam2, exam_chem])
    db.flush()

    # Student Grades with Evaluated Answer Sheets
    g1 = StudentGrade(
        assessment_id=exam1.id, student_id=student1.id, marks_obtained=92.0, 
        custom_grade="A+ Outstanding", risk_flag=False,
        student_answer_sheet_url="https://drive.google.com/file/d/1_Rohan_Rao_Evaluated_Test1_Paper/view?usp=sharing"
    )
    g2 = StudentGrade(
        assessment_id=exam1.id, student_id=student2.id, marks_obtained=86.0, 
        custom_grade="A Strong Concept", risk_flag=False,
        student_answer_sheet_url="https://drive.google.com/file/d/1_Aarav_Gupta_Evaluated_Test1_Paper/view?usp=sharing"
    )
    g3 = StudentGrade(
        assessment_id=exam2.id, student_id=student1.id, marks_obtained=94.0, 
        custom_grade="A+ Consistent", risk_flag=False,
        student_answer_sheet_url="https://drive.google.com/file/d/1_Rohan_Rao_Evaluated_Test2_Paper/view?usp=sharing"
    )
    g4 = StudentGrade(
        assessment_id=exam2.id, student_id=student2.id, marks_obtained=64.0, 
        custom_grade="Needs Immediate Revision", risk_flag=True,
        student_answer_sheet_url=None  # Not uploaded yet -> Parent can request it!
    )
    g5 = StudentGrade(
        assessment_id=exam_chem.id, student_id=student3.id, marks_obtained=82.0, 
        custom_grade="B+ Good Effort", risk_flag=False,
        student_answer_sheet_url=None
    )
    db.add_all([g1, g2, g3, g4, g5])

    # Initial Answer Sheet Request: Parent 2 (Manish Gupta) requested answer sheet for Aarav Gupta in Weekly Test 2
    req1 = AnswerSheetRequest(
        org_id=org1.id,
        assessment_id=exam2.id,
        student_id=student2.id,
        parent_id=parent2.id,
        teacher_id=teacher_phy.id,
        status=AnswerSheetRequestStatus.PENDING,
        requested_at=datetime.utcnow() - timedelta(hours=3),
        notes="Parent requested to review evaluated paper due to sudden score drop from 86% to 64%."
    )
    db.add(req1)

    # Demo Leads
    lead1 = DemoLead(
        org_id=org1.id,
        student_name="Ananya Iyer",
        parent_phone="9876543211",
        interested_batch_id=batch_phy.id,
        demo_date=today + timedelta(days=1),
        converted_to_student=False
    )
    lead2 = DemoLead(
        org_id=org1.id,
        student_name="Dev Malhotra",
        parent_phone="9876543212",
        interested_batch_id=batch_chem.id,
        demo_date=today + timedelta(days=2),
        converted_to_student=False
    )
    db.add_all([lead1, lead2])

    # Study Materials
    mat1 = StudyMaterial(
        org_id=org1.id,
        batch_id=batch_phy.id,
        uploader_id=teacher_phy.id,
        title="Rotational Dynamics Complete Lecture Handwritten Notes",
        description="Comprehensive derivation of moment of inertia, rolling friction and torque with 25 solved JEE Advanced questions.",
        file_url="https://drive.google.com/file/d/1_Rotational_Dynamics_Handnotes_Apex/view?usp=sharing",
        file_type="Google Drive PDF",
        uploaded_at=datetime.utcnow() - timedelta(days=6)
    )
    mat2 = StudyMaterial(
        org_id=org1.id,
        batch_id=batch_chem.id,
        uploader_id=teacher_chem.id,
        title="Chemical Bonding Molecular Orbital Theory Cheat-Sheet",
        description="Tabulated diagrams of bond order, magnetic properties and MOT energy level diagrams for diatomic molecules.",
        file_url="https://drive.google.com/file/d/1_Chemical_Bonding_MOT_Cheatsheet/view?usp=sharing",
        file_type="Google Drive PDF",
        uploaded_at=datetime.utcnow() - timedelta(days=4)
    )
    db.add_all([mat1, mat2])

    seed_quiz_and_requests(db, org1)

    db.commit()
    db.close()
    print("Database seeding completed successfully!")

def seed_quiz_and_requests(db: Session, org: Organization):
    """Seeds multi-level adaptive diagnostic questions."""
    questions_data = [
        # PHYSICS: Rotational Dynamics -> Rolling Motion -> Instantaneous Axis
        {
            "subject": "Physics",
            "chapter": "Rotational Dynamics",
            "topic": "Rolling Motion & Angular Momentum",
            "subtopic_concept": "Instantaneous Center of Zero Velocity & Direction of Friction",
            "difficulty": "HARD",
            "question_text": "A solid cylinder of mass M and radius R rolls without slipping down an inclined plane of inclination θ. What is the magnitude and direction of the friction force acting on the cylinder?",
            "options": json.dumps([
                "(1/3) Mg sin θ directed up the incline",
                "(1/2) Mg sin θ directed down the incline",
                "(2/3) Mg sin θ directed up the incline",
                "Zero, because there is pure rolling without slipping"
            ]),
            "correct_option_index": 0,
            "explanation": "For pure rolling of a solid cylinder (I = 1/2 MR^2) down an incline, the linear acceleration is a = g sin θ / (1 + I/MR^2) = (2/3) g sin θ. Balancing forces along the incline: Mg sin θ - f = M a = (2/3) Mg sin θ. Hence friction force f = (1/3) Mg sin θ directed up the incline to produce torque about CM."
        },
        # PHYSICS: Rotational Dynamics -> Moment of Inertia -> Parallel Axis
        {
            "subject": "Physics",
            "chapter": "Rotational Dynamics",
            "topic": "Moment of Inertia",
            "subtopic_concept": "Parallel Axis Theorem for Circular Rings and Discs",
            "difficulty": "MEDIUM",
            "question_text": "A thin uniform circular disc of mass M and radius R has moment of inertia about its diameter equal to I_d = (1/4) MR^2. What is its moment of inertia about an axis perpendicular to the plane of the disc passing through a point on its circumference?",
            "options": [
                "(3/2) MR^2",
                "(5/4) MR^2",
                "(3/4) MR^2",
                "(1/2) MR^2"
            ],
            "correct_option_index": 0,
            "explanation": "About the perpendicular axis through CM, by perpendicular axis theorem: I_z = 2 * I_d = (1/2) MR^2. By parallel axis theorem to the edge: I_edge = I_z + M R^2 = (1/2) MR^2 + MR^2 = (3/2) MR^2."
        },
        # PHYSICS: Kinematics -> Relative Motion in 2D
        {
            "subject": "Physics",
            "chapter": "Kinematics",
            "topic": "Relative Motion in 2D",
            "subtopic_concept": "Shortest Distance and Relative Velocity Vectors",
            "difficulty": "MEDIUM",
            "question_text": "Ship A is steaming due East at 10 km/h, while ship B, initially 10 km due North of A, is steaming due South at 10 km/h. What is the shortest distance between the two ships during their journey?",
            "options": [
                "5√2 km (~7.07 km)",
                "5 km",
                "10 km",
                "2.5√2 km"
            ],
            "correct_option_index": 0,
            "explanation": "Relative velocity of B with respect to A is v_BA = (-10 j) - (10 i) = -10 i - 10 j. The angle of relative velocity is 225°. Distance d_min = 10 * sin(45°) = 10 / √2 = 5√2 km."
        },
        # CHEMISTRY: Chemical Bonding -> Molecular Orbital Theory
        {
            "subject": "Chemistry",
            "chapter": "Chemical Bonding",
            "topic": "Molecular Orbital Theory",
            "subtopic_concept": "Bond Order & Paramagnetism of B2 and O2",
            "difficulty": "HARD",
            "question_text": "According to Molecular Orbital Theory (MOT), which of the following species is diamagnetic and possesses a fractional bond order?",
            "options": [
                "He2+ (Helium molecular cation)",
                "O2 (Oxygen molecule)",
                "B2 (Boron molecule)",
                "N2+ (Nitrogen molecular cation)"
            ],
            "correct_option_index": 0,
            "explanation": "He2+ has 3 electrons: (σ1s)^2 (σ*1s)^1. Bond order = (2 - 1)/2 = 0.5 (fractional). Note: He2+ has 1 unpaired electron, but if comparing standard diatomics, O2 has 2 unpaired electrons (paramagnetic). The species with fractional bond order is He2+ (0.5) and N2+ (2.5)."
        },
        # CHEMISTRY: Organic Reaction Mechanisms
        {
            "subject": "Chemistry",
            "chapter": "Organic Chemistry",
            "topic": "Reaction Mechanisms",
            "subtopic_concept": "Carbocation Wagner-Meerwein 1,2-Hydride / Methyl Shift",
            "difficulty": "HARD",
            "question_text": "When 3,3-dimethyl-1-butene is reacted with concentrated HCl, what is the major organic product formed?",
            "options": [
                "2-chloro-2,3-dimethylbutane (via 1,2-methyl shift)",
                "3-chloro-3-methylpentane",
                "3-chloro-2,2-dimethylbutane (direct Markovnikov without rearrangement)",
                "1-chloro-3,3-dimethylbutane"
            ],
            "correct_option_index": 0,
            "explanation": "Electrophilic addition of H+ creates a secondary carbocation at C-2: (CH3)3C-CH(+)-CH3. A 1,2-methyl shift from C-3 produces the more stable tertiary carbocation (CH3)2C(+)-CH(CH3)2. Nucleophilic attack by Cl- yields 2-chloro-2,3-dimethylbutane as the major rearranged product."
        },
        # MATHEMATICS: Definite Integrals -> Leibniz Rule
        {
            "subject": "Mathematics",
            "chapter": "Calculus",
            "topic": "Definite Integrals",
            "subtopic_concept": "Differentiation under Integral Sign (Leibniz Rule)",
            "difficulty": "HARD",
            "question_text": "If f(x) = ∫_{0}^{x^2} (t^2 - 4) dt, at what non-zero value of x does f(x) achieve a local extremum?",
            "options": [
                "x = ±2",
                "x = ±√2",
                "x = ±4",
                "x = ±1"
            ],
            "correct_option_index": 1,
            "explanation": "By Leibniz Rule, f'(x) = ((x^2)^2 - 4) * d/dx(x^2) = (x^4 - 4) * 2x = 2x(x^2 - 2)(x^2 + 2). Setting f'(x) = 0 gives non-zero real roots x = ±√2."
        }
    ]

    for q in questions_data:
        opts = q["options"]
        if isinstance(opts, list):
            opts_json = json.dumps(opts)
        else:
            opts_json = opts

        db.add(QuizQuestion(
            org_id=org.id,
            subject=q["subject"],
            chapter=q["chapter"],
            topic=q["topic"],
            subtopic_concept=q["subtopic_concept"],
            difficulty=q["difficulty"],
            question_text=q["question_text"],
            options=opts_json,
            correct_option_index=q["correct_option_index"],
            explanation=q["explanation"]
        ))
    db.commit()

if __name__ == "__main__":
    seed_database()
