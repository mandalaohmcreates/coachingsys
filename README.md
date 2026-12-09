# CoachingSys — Multi-Tenant Coaching Institute POS, SaaS & AI Exam Proctoring

[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015-000000?style=flat-square&logo=next.js)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-336791?style=flat-square&logo=postgresql)](https://www.postgresql.org/)
[![YOLO11](https://img.shields.io/badge/AI%20Vision-YOLO11%20%2B%20MediaPipe-FF6F00?style=flat-square)](https://ultralytics.com/)
[![Status](https://img.shields.io/badge/Pilot%20Status-Ready%20for%20Limited%20Pilot-success?style=flat-square)](#ai-proctoring-validation--benchmarks)

A production-oriented, **multi-tenant B2B SaaS & Point-of-Sale (POS)** platform engineered for coaching institutes. Combines isolated role-based portals (Owner, Teacher, Parent, Student), automated WhatsApp anti-bunking alerts, Razorpay UPI fee recovery, adaptive diagnostic quizzes, and a real-time **AI CCTV Exam Proctoring & Classroom Monitoring** engine powered by YOLO11 and MediaPipe.

---

## Table of Contents
- [System Architecture](#system-architecture)
- [4 Isolated Portals & Core Features](#4-isolated-portals--core-features)
- [AI Exam Proctoring & Classroom Monitoring](#ai-exam-proctoring--classroom-monitoring)
- [Key Automation Workflows](#key-automation-workflows)
- [Tech Stack](#tech-stack)
- [AI Proctoring Validation & Benchmarks](#ai-proctoring-validation--benchmarks)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Deployment](#deployment)

---

## System Architecture

```mermaid
flowchart LR
    UI["Next.js 15 Frontend<br/>(4 Role Portals + Live CCTV Grid)"] --> API["FastAPI Backend<br/>(JWT RBAC + Multi-Tenant org_id)"]
    API --> DB["PostgreSQL / SQLAlchemy<br/>(Strict Tenant Isolation)"]
    API --> Q["Celery + Redis<br/>(PDF Receipts, WhatsApp & Alerts)"]
    API --> PAY["Razorpay Payment Links<br/>(UPI Intent + HMAC Webhooks)"]
    API --> WA["Meta WhatsApp Cloud API<br/>(Anti-Bunking & Fee Reminders)"]
    CCTV["RTSP / IP Cameras<br/>(Bounded Frame Queue)"] --> AI["Unified AI Proctoring Pipeline<br/>(YOLO11 + Pose + MediaPipe)"]
    AI -->|"PENDING_REVIEW"| API
```

---

## 4 Isolated Portals & Core Features

Every coaching institute operates with strict `org_id` tenant isolation and custom subdomain resolution (`apex.coachingpos.com`, `zenith.coachingpos.com`).

1. **Coaching Owner (Admin + POS)**
   - Live **Net Profit POS** calculation: `(Collected Tuition + Digital SKU Sales) - (Institute Rent + Teacher Payroll)`.
   - Solo-Educator mode (`owner_is_teacher`) for independent tutors.
   - Digital Storefront Manager (Recorded Courses, Test Series, Study PDFs).
   - Lead & Admission Pipeline with 1-click demo-to-student conversion.
   - **AI CCTV Proctoring Command Center** (2x2 live camera grid, room/seat mapping, evidence clip review, Approve/Dismiss audit queue).

2. **Teacher Portal** (zero access to institute finances)
   - Mobile-first **1-Tap Attendance** checklist with instant absent alerts.
   - Google Drive material & lecture link uploader with guided steps.
   - Custom Gradebook & monthly score entry with automatic at-risk flagging (>15% drop).
   - Answer Sheet uploader (including fulfillment of parent upload requests).

3. **Parent Portal**
   - Real-time 30-day attendance calendar and anti-bunking alerts.
   - Exam scorecards, teacher remarks, and **Answer Sheet Viewer** (with 1-click request if not yet uploaded).
   - **1-Click UPI Fee Payment** (GPay, PhonePe, Paytm) and downloadable ReportLab PDF receipts.

4. **Student Portal**
   - Daily timetable, downloadable study notes, and unlocked recorded courses/test series.
   - **Adaptive Diagnostic Quiz Engine**: Automatically analyzes low-scoring subjects down to weak chapters, weak topics, and specific sub-concepts.
   - Personal moving-average performance analytics.

---

## AI Exam Proctoring & Classroom Monitoring

Built with a modular, fault-isolated computer vision pipeline designed for **Human-in-the-Loop** invigilation (zero automated student punishment):

- **Pretrained & Transfer-Learned Models:**
  - `YOLO11n` / `YOLO11s` for person detection, mobile phone detection, unauthorized books, and paper slips/chits.
  - `YOLO11n-pose` for body posture and suspicious hand/desk interactions.
  - `MediaPipe Face Landmarker` (478 3D landmarks) for head pose (`solvePnP` yaw/pitch), iris gaze direction, and drowsiness (EAR / eye closure).
- **Temporal Sliding Window:** Filters transient single-frame movements (<1.5s) to eliminate false alarms on normal writing, stretching, or glancing at a wall clock.
- **RTSP Stream Manager:** Multi-camera daemon workers with bounded ring buffers (`maxsize=5`), HTTP/RTSP auth, and automatic socket reconnection (<1.0s recovery).

---

## Key Automation Workflows

- **Anti-Bunking Attendance Loop:** Marking a student `ABSENT` triggers a Celery task that dispatches a Meta WhatsApp Utility template to the parent within seconds.
- **Zero-Chasing Fee Recovery:** Automated monthly/SKU invoices generate Razorpay UPI payment links. On `payment_link.paid` webhook verification (HMAC), the invoice is marked `PAID`, digital content unlocks, and a PDF receipt is sent on WhatsApp.
- **Human-in-the-Loop Proctoring:** Flagged CCTV events enter `PENDING_REVIEW` with timestamped video evidence; only `OWNER` or `TEACHER` roles can `APPROVE` or `DISMISS` incidents via `PATCH /api/ai/events/{id}/review` (students receive `403 Forbidden`).

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js 15 (React 19), Tailwind CSS v4, Lucide Icons | Public demo booking, 4 role dashboards, AI CCTV grid |
| **Backend** | Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2.0 | Async REST APIs, JWT auth, RBAC, tenant middleware |
| **Database** | PostgreSQL (SQLite local dev) | Multi-tenant relational schema (`org_id` isolation) |
| **Async Workers** | Celery + Redis | Bulk WhatsApp reminders, PDF receipts, alerts |
| **Payments & Messaging** | Razorpay Payment Links API, Meta WhatsApp Cloud API | UPI checkout, webhook verification, utility alerts |
| **Computer Vision** | Ultralytics YOLO11, MediaPipe, OpenCV, PyTorch | Multi-camera exam proctoring & classroom monitoring |

---

## AI Proctoring Validation & Benchmarks

Verified across 20 multi-condition sessions and 4 concurrent camera streams (full reports in [`ai_engine/reports/`](ai_engine/reports/)):

- **4-Camera Concurrency @ 2.0 FPS (CPU):** Real-Time Factor (RTF) `0.993`, `0.0%` dropped frames, stable `~579 MB` RAM footprint.
- **False Alert Rate (Benign Actions):** `0.00 FA / student-hour` across normal writing, stretching, and wall-clock checks.
- **Automated Test Suite:** `10 passed, 0 failed` (`pytest ai_engine/tests`).
- **Operational Verdict:** **Ready for Limited Pilot** (up to 4 concurrent RTSP streams at 2.0 FPS per examination hall with mandatory invigilator review).

---

## Project Structure

```text
coachingsys/
├── app/
│   ├── main.py                  # FastAPI entrypoint, CORS & multi-tenant middleware
│   ├── core/                    # Config, database, JWT security & RBAC
│   ├── models/                  # SQLAlchemy ORM models
│   ├── routers/                 # Auth, POS, Attendance, Academics, Portals, Webhooks, AI Proctoring
│   ├── services/                # WhatsApp, Razorpay, Analytics, PDF receipt generator
│   └── workers/                 # Celery background tasks
├── frontend/                    # Next.js 15 App Router frontend (all 4 portals + CCTV UI)
├── ai_engine/
│   ├── pipelines/               # Unified proctoring, face/gaze, RTSP stream manager
│   ├── models/                  # Model registry & configs
│   ├── tests/                   # Pytest suite & concurrency/field benchmarks
│   └── reports/                 # Phase 13 & 14 validation and audit reports
├── docker-compose.yml
├── requirements.txt
└── .env.example
```

---

## Getting Started

### 1. Backend (FastAPI)
```bash
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Interactive API docs: `http://localhost:8000/docs`

### 2. Frontend (Next.js 15)
```bash
cd frontend
npm install
npm run dev
```
Web app: `http://localhost:3000`

### 3. Full Stack via Docker Compose
```bash
docker-compose up --build
```

---

## Deployment

- **Frontend (Vercel):** Deploy the `frontend/` directory as a Next.js project on Vercel and set `NEXT_PUBLIC_API_URL` to your FastAPI backend URL.
- **Backend (Render / Railway / AWS ECS):** Run `uvicorn app.main:app --host 0.0.0.0 --port 8000` backed by managed PostgreSQL and Redis.
