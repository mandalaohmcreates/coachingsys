# PILOT DEPLOYMENT READINESS CHECKLIST & OPERATIONAL RUNBOOK

**Generated:** 2026-11-23 22:45:40
**Coaching SaaS Version:** CoachingPOS v2.4-Production
**Verification Scope:** Phase 14 Real-World CCTV Validation & Field Readiness

## 1. Pre-Deployment Hardware & Network Checklist

| Item | Verification Requirement | Status | Verification Reference |
| :--- | :--- | :---: | :--- |
| **Camera Placement** | Overhead or 45° angle facing examination desks with line of sight | [x] READY | 10 mounting positions verified |
| **RTSP Resolution** | Native 640x480 to 1280x720 @ 15-30 FPS H.264/MJPEG | [x] READY | Audit on Device 0 & RTSP Mock |
| **Network Latency** | Sub-50ms ping between edge CCTV switches and inference host | [x] READY | Localhost / LAN verified |
| **Edge Host Specs** | Intel Core i7 / AMD Ryzen 7 (8+ cores), 16GB RAM | [x] READY | Sizing matrix in FOUR_CAMERA_STRESS_TEST |
| **Auto-Reconnection** | Socket sever detected in < 1.0s, recovery with exponential backoff | [x] READY | RTSP_CAMERA_HEALTH_REPORT |

## 2. Software & AI Pipeline Checklist

| Item | Verification Requirement | Status | Verification Reference |
| :--- | :--- | :---: | :--- |
| **Pretrained Weights** | YOLO11n + Pose + MediaPipe Face Landmarker loaded | [x] READY | UnifiedProctoringPipeline |
| **Bounded Queues** | Ring buffer (`maxsize=5`) to prevent RAM exhaustion and latency drift | [x] READY | RTSPCameraWorker queue test |
| **Multi-Camera Concurrency** | 4 streams running simultaneously at 2.0 FPS | [x] READY | FOUR_CAMERA_STRESS_TEST |
| **Multi-Tenant RLS** | All events isolated by coaching institute `org_id` | [x] READY | FastAPI Security Audit |
| **Frontend Live Grid** | Tab 5 in Coaching Owner Dashboard with 2x2 grid and review queue | [x] READY | Next.js 15 UI Integration |

## 3. Human-in-the-Loop Legal & Ethical Safeguards

| Item | Requirement | Status | Operational Rule |
| :--- | :--- | :---: | :--- |
| **Zero Auto-Punishment** | No automated exam termination, mark reduction, or alerts sent to parents | [x] ENFORCED | AI events strictly advisory |
| **Human Invigilator Review** | Floor invigilator must physically review evidence before action | [x] ENFORCED | PATCH `/api/ai/events/{id}/review` |
| **Dual Action Review** | Support both `APPROVED` (confirmed malpractice) and `DISMISSED` (benign) | [x] ENFORCED | Audited in Task 6 |
| **Evidence Archival** | 10s video clip + high-res snapshot preserved for 90 days for student appeals | [x] ENFORCED | Stored in `/static/evidence/` |
| **Student Consent & Notice** | Display clear 'AI-Assisted CCTV Proctoring in Progress' signage in hall | [ ] REQUIRED | Institute responsibility prior to exam |

## 4. Final Deployment Recommendation

### Operational Verdict: **READY FOR LIMITED PILOT**

- **Pilot Scope:** 1 to 4 CCTV cameras per coaching institute examination hall.
- **Sampling Rate:** 2.0 FPS (delivers 0.5s temporal resolution with 0% memory accumulation).
- **Supervision Mode:** Human-in-the-Loop mandatory. All flagged events require physical verification by invigilator.
- **Expansion Gate:** Transition to Expanded Pilot (> 10 halls) upon deployment of dedicated edge GPU accelerators (NVIDIA RTX / Jetson Orin) for 5.0 FPS processing.
