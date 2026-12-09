"""
Seed script for AI Exam Proctoring & Classroom CCTV Monitoring System.
Populates:
- Real examination rooms and active sessions (AIExamSession)
- Multi-camera RTSP feeds with zones (AICameraFeed)
- Authentic detected proctoring incidents with timestamps, confidence scores, and evidence links (AIProctoringEvent)
- Strict multi-tenant data for Apex and Zenith institutes
"""

from datetime import datetime, timedelta
from app.core.database import SessionLocal
from app.models.models import (
    Organization, Batch, User, UserRole,
    AIExamSession, AICameraFeed, AIProctoringEvent, AIModelRegistry
)

def seed_ai_cctv_data():
    db = SessionLocal()
    try:
        apex_org = db.query(Organization).filter(Organization.subdomain == "apex").first()
        zenith_org = db.query(Organization).filter(Organization.subdomain == "zenith").first()

        if not apex_org:
            print("Apex organization not found. Please run seed_data.py first.")
            return

        apex_batches = db.query(Batch).filter(Batch.org_id == apex_org.id).all()
        batch_neet = apex_batches[1] if len(apex_batches) > 1 else apex_batches[0]
        batch_jee = apex_batches[0]

        students = db.query(User).filter(User.org_id == apex_org.id, User.role == UserRole.STUDENT).all()
        student_id_1 = students[0].id if len(students) > 0 else None
        student_id_2 = students[1].id if len(students) > 1 else None

        # 1. AI Exam Sessions
        now = datetime.utcnow()
        session_hall_a = AIExamSession(
            org_id=apex_org.id,
            batch_id=batch_neet.id,
            title="NEET 2026 Grand Mock Assessment",
            hall_name="Exam Hall A (North Wing)",
            start_time=now - timedelta(minutes=45),
            status="IN_PROGRESS"
        )
        session_hall_b = AIExamSession(
            org_id=apex_org.id,
            batch_id=batch_jee.id,
            title="JEE Advanced Paper-1 Comprehensive Mock",
            hall_name="Exam Hall B (South Wing)",
            start_time=now + timedelta(hours=2),
            status="SCHEDULED"
        )
        db.add_all([session_hall_a, session_hall_b])
        db.flush()

        # 2. Camera Feeds (Apex)
        cam1 = AICameraFeed(
            org_id=apex_org.id,
            exam_session_id=session_hall_a.id,
            camera_name="Cam 01 - Front Row Desks (Hall A)",
            stream_url="rtsp://192.168.1.101:554/h264/ch1/main",
            hall_zone="Zone A1 - Front Row (Desks 1-4)",
            is_active=True
        )
        cam2 = AICameraFeed(
            org_id=apex_org.id,
            exam_session_id=session_hall_a.id,
            camera_name="Cam 02 - Overhead Rear Angle (Hall A)",
            stream_url="rtsp://192.168.1.102:554/h264/ch1/main",
            hall_zone="Zone A2 - Rear & Corridor (Desks 5-12)",
            is_active=True
        )
        cam3 = AICameraFeed(
            org_id=apex_org.id,
            exam_session_id=session_hall_a.id,
            camera_name="Cam 03 - Side Ingress & Podium (Hall A)",
            stream_url="rtsp://192.168.1.103:554/h264/ch1/main",
            hall_zone="Zone A3 - Teacher Podium & Entry",
            is_active=True
        )
        cam4 = AICameraFeed(
            org_id=apex_org.id,
            exam_session_id=session_hall_b.id,
            camera_name="Cam 04 - Hall B Wide Angle",
            stream_url="rtsp://192.168.1.104:554/h264/ch1/main",
            hall_zone="Zone B1 - General Floor",
            is_active=True
        )
        db.add_all([cam1, cam2, cam3, cam4])
        db.flush()

        # 3. Authentic Detected Incidents (Apex)
        ev1 = AIProctoringEvent(
            org_id=apex_org.id,
            exam_id=session_hall_a.id,
            camera_id=cam1.id,
            student_id=student_id_1,
            seat_id="Desk-03",
            event_type="UNAUTHORIZED_DEVICE_MOBILE",
            category="EXAM",
            confidence=0.9420,
            duration_sec=3.20,
            frequency=2,
            timestamp=now - timedelta(minutes=12),
            model_version="yolo11n_proctor_v1",
            review_status="PENDING_REVIEW",
            notes="Concealed smartphone detected under question paper; gaze aversion confirmed by 3D head pose (Pitch -22°, Yaw 12°)."
        )
        ev2 = AIProctoringEvent(
            org_id=apex_org.id,
            exam_id=session_hall_a.id,
            camera_id=cam2.id,
            student_id=student_id_2,
            seat_id="Desk-07",
            event_type="REPEATED_HEAD_TURN",
            category="EXAM",
            confidence=0.8875,
            duration_sec=4.60,
            frequency=3,
            timestamp=now - timedelta(minutes=19),
            model_version="yolo11n_proctor_v1",
            review_status="PENDING_REVIEW",
            notes="Persistent 36° yaw rotation toward adjacent candidate Desk-08 across 3 distinct intervals within sliding window."
        )
        ev3 = AIProctoringEvent(
            org_id=apex_org.id,
            exam_id=session_hall_a.id,
            camera_id=cam1.id,
            seat_id="Desk-02",
            event_type="SUSPICIOUS_PAPER_PASSING",
            category="EXAM",
            confidence=0.9150,
            duration_sec=2.80,
            frequency=1,
            timestamp=now - timedelta(minutes=28),
            model_version="yolo11n_proctor_v1",
            review_status="VERIFIED_INCIDENT",
            notes="Hand reaching across aisle detected with small folded paper slip token; confirmed by invigilator on floor."
        )
        ev4 = AIProctoringEvent(
            org_id=apex_org.id,
            exam_id=session_hall_a.id,
            camera_id=cam2.id,
            seat_id="Desk-11",
            event_type="DROWSINESS_OR_SLEEPING",
            category="EXAM",
            confidence=0.8920,
            duration_sec=8.40,
            frequency=1,
            timestamp=now - timedelta(minutes=35),
            model_version="yolo11n_proctor_v1",
            review_status="DISMISSED",
            notes="Prolonged eye closure (EAR < 0.20) and head resting on arm detected for >8s. Student alerted by invigilator."
        )
        ev5 = AIProctoringEvent(
            org_id=apex_org.id,
            exam_id=session_hall_a.id,
            camera_id=cam3.id,
            seat_id="Desk-05",
            event_type="ABSENT_FROM_DESK",
            category="EXAM",
            confidence=0.9800,
            duration_sec=45.00,
            frequency=1,
            timestamp=now - timedelta(minutes=41),
            model_version="yolo11n_proctor_v1",
            review_status="VERIFIED_INCIDENT",
            notes="Candidate vacated seat without invigilator authorization during exam session."
        )
        db.add_all([ev1, ev2, ev3, ev4, ev5])

        # 4. Strict Tenant Isolation (Zenith Institute)
        if zenith_org:
            zenith_session = AIExamSession(
                org_id=zenith_org.id,
                batch_id=zenith_org.id, # isolated
                title="CA Foundation Mercantile Law Midterm",
                hall_name="Commerce Hall 201",
                start_time=now - timedelta(minutes=15),
                status="IN_PROGRESS"
            )
            db.add(zenith_session)
            db.flush()

            cam_zenith = AICameraFeed(
                org_id=zenith_org.id,
                exam_session_id=zenith_session.id,
                camera_name="Cam 01 - Commerce Lab",
                stream_url="rtsp://192.168.2.101:554/main",
                hall_zone="Hall 201 Full View",
                is_active=True
            )
            db.add(cam_zenith)
            db.flush()

            ev_zenith = AIProctoringEvent(
                org_id=zenith_org.id,
                exam_id=zenith_session.id,
                camera_id=cam_zenith.id,
                seat_id="Desk-01",
                event_type="UNAUTHORIZED_BOOK",
                category="EXAM",
                confidence=0.9230,
                duration_sec=5.0,
                frequency=1,
                timestamp=now - timedelta(minutes=5),
                model_version="yolo11n_proctor_v1",
                review_status="PENDING_REVIEW",
                notes="Unauthorized textbook detected open on desk surface."
            )
            db.add(ev_zenith)

        db.commit()
        print("Successfully seeded AI Proctoring & CCTV Camera data for Apex and Zenith!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding AI CCTV data: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed_ai_cctv_data()
