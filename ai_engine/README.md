# 🎯 AI Exam Proctoring & Classroom Monitoring System
## Production-Grade Multi-Model Computer Vision & Training Pipeline

This subsystem provides enterprise-grade, real-time AI examination proctoring and classroom behavior monitoring for the **Coaching POS SaaS**, built with strict **multi-tenant isolation**, **transfer learning from verified pretrained weights**, and **temporal multi-signal behavior verification** to prevent single-frame false accusations.

---

## 1. Pretrained Model Inventory & Architecture (Phase 1 & Phase 10)

All pretrained weights are securely stored under `models/pretrained/` and preserved immutably. Fine-tuned checkpoints are isolated under `models/fine_tuned/` and `models/production/`.

| Model Name | Architecture | Weights Location | Checksum (SHA-256) | Base Classes | Target Specialization | License | Commercial Permissibility |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **YOLO11 Nano** | YOLOv11 (Ultralytics) | `models/pretrained/yolo11n.pt` | Verified | 80 (COCO) | Person, phone, book, bag detection & ByteTrack tracking | AGPL-3.0 | Commercial license available |
| **YOLO11 Small** | YOLOv11 (Ultralytics) | `models/pretrained/yolo11s.pt` | Verified | 80 (COCO) | High-accuracy classroom behavior action detection | AGPL-3.0 | Commercial license available |
| **YOLO11 Pose** | YOLOv11 Keypoints | `models/pretrained/yolo11n-pose.pt` | Verified | 17 Keypoints | Hand raising, under-desk arms, slouching & posture | AGPL-3.0 | Commercial license available |
| **Face Landmarker** | MediaPipe 478 3D Mesh | `models/pretrained/face_landmarker.task` | Verified | 478 Points | Eye Aspect Ratio (EAR), blink duration, 52 blendshapes | Apache 2.0 | Permissive (Unrestricted) |
| **SolvePnP Pose** | 3D Canonical Head Pose | Integrated in Python runtime | Algorithmic | Pitch/Yaw/Roll | 3D Head orientation (left, right, down, forward) | Apache 2.0 | Permissive (Unrestricted) |
| **Iris Vector Gaze** | MediaPipe Iris Vectors | Integrated in Python runtime | Algorithmic | 4 Directions | Horizontal & vertical gaze displacement vectors | Apache 2.0 | Permissive (Unrestricted) |
| **Chit Detector** | Fine-Tuned YOLO11n Head | `models/fine_tuned/chit_malpractice_v1/weights/best.pt` | Verified | 8 Custom | Paper slip, folded note, handwritten note, passing | AGPL-3.0 | Custom Institutional License |

---

## 2. Dataset Collection & Compliance Auditing (Phase 2 & Phase 5)

| Dataset | Domain | Target Classes | License | Role in Pipeline |
| :--- | :--- | :--- | :--- | :--- |
| **COCO-2017** | General Vision | Person, cell phone, book, laptop | CC BY 4.0 | Pretrained base feature extractor |
| **Classroom Behavior** | Student Actions | Attentive, sleeping, reading, writing, talking, raising hand | CC BY 4.0 / Public | Transfer learning fine-tuning |
| **Chit & Malpractice** | Exam Integrity | Paper slip, folded paper, handwritten note, paper passing | Institutional CCTV | Custom detection head training |
| **MediaPipe Mesh** | Face & Gaze | 478 3D canonical landmarks | Apache 2.0 | Zero-retraining geometric gaze & EAR |

---

## 3. Automated Data Preprocessing Engine (Phase 3)

The pipeline at `pipelines/preprocessing.py` automates data ingestion with zero cross-split leakage:
1. **Frame Extraction**: Samples CCTV streams at configurable rates (default 2 FPS) to eliminate redundant frames.
2. **Corrupt Image Filter**: Validates JPEG headers and OpenCV decoding dimensions.
3. **Perceptual Hash Deduplication (pHash)**: 64-bit DCT perceptual hashing detects duplicate or near-identical frames (Hamming distance threshold $\le 5$).
4. **Letterbox Resizing & Normalization**: Scales frames to $640 \times 640$ while preserving aspect ratios.
5. **YOLO BBox Validation**: Validates and clamps coordinates into $[0.0, 1.0]$, correcting inverted dimensions and filtering degenerate boxes.
6. **Leak-Free Session Splitting**: Partitions whole recording sessions into **70% Train / 20% Val / 10% Test** without ever sharing frames from the same camera session across splits.

---

## 4. Multi-Model Unified Inference Architecture (Phase 7)

```
CCTV STREAM / VIDEO INPUT
           │
           ▼
    Frame Extraction (2.0 FPS)
           │
           ▼
    Camera Occlusion & Block Check (mean & std luminance)
           │
           ▼
    Person Detection & Tracking (YOLO11 + ByteTrack)
           │
     ┌─────┴───────────────────────────────┬───────────────────────────────┐
     ▼                                     ▼                               ▼
MediaPipe Face Landmarker         YOLO11 Pose Keypoints           YOLO Malpractice Detector
- 478 3D facial landmarks         - 17 body keypoints             - Mobile phones
- SolvePnP 3D Head Pose           - Wrists vs shoulders           - Unauthorized books
  (Pitch, Yaw, Roll)                (Raising hand detection)      - Paper slips / notes
- Eye Aspect Ratio (EAR)          - Arms below desk level         - Paper passing
- Iris Vector Gaze Direction        (Under-desk activity)
     │                                     │                               │
     └─────────────────────────────────────┼───────────────────────────────┘
                                           │
                                           ▼
                    Temporal Behaviour Analysis Engine (Phase 8)
                    - Sliding window buffer (40 frames / ~20s)
                    - Multi-signal verification (no single-frame accusations)
                    - Repeated head turning (>= 3 directional shifts)
                    - Sustained sleeping / head down (>= 3.0s continuous)
                    - Persistent phone usage (>= 3 frames in desk zone)
                                           │
                                           ▼
                    Database & SaaS Event Incident Logger (Phase 9)
                    - Isolated by organization_id & exam_id
                    - Review status: PENDING_REVIEW / VERIFIED / DISMISSED
                                           │
                                           ▼
                    Invigilator & Coaching Owner Command Center
```

---

## 5. Event Classification Taxonomy (Phase 8)

### Examination Proctoring Events
- `MULTIPLE_PERSONS`: Unauthorized second person detected at a single exam seat.
- `PHONE_DETECTED`: Mobile phone visible within student desk zone across consecutive frames.
- `BOOK_DETECTED`: Unapproved textbook or reference manual detected at desk.
- `REPEATED_HEAD_TURN`: $\ge 3$ alternating yaw shifts ($|yaw| > 18^\circ$) within 15 seconds.
- `POSSIBLE_PAPER_SLIP`: Folded note or handwritten slip detected near student hands.
- `POSSIBLE_PAPER_PASSING`: Paper object trajectory transitioning between adjacent student zones.
- `HAND_UNDER_DESK`: Wrist keypoints dropping below desk line while head is pitched downward.
- `STUDENT_ABSENT`: Designated seat vacant during active examination hours.
- `CAMERA_BLOCKED`: Feed occlusion, zero illumination, or physical obstruction.

### Classroom Behavior Monitoring Events
- `POSSIBLE_SLEEPING`: Eyes closed ($EAR < 0.20$) for $\ge 3$ consecutive seconds.
- `HEAD_DOWN`: Head pitch $< -25^\circ$ sustained for $\ge 3$ consecutive seconds.
- `TALKING`: Head turned toward peer with mouth movement blendshape activation.
- `PHONE_USAGE`: Mobile device interaction during lecture.
- `RAISING_HAND`: Wrist keypoint significantly above shoulder level.
- `ATTENTIVE_POSTURE`: Upright posture facing board with forward gaze.

---

## 6. REST API Reference (Phase 9)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/analyze` | Real-time single image or camera frame analysis | Any authenticated user |
| `POST` | `/api/ai/analyze-video` | Async CCTV video file processing and incident logging | Teacher / Owner |
| `GET` | `/api/ai/events` | Multi-tenant filtered incident query (`org_id` scoped) | Any authenticated user |
| `GET` | `/api/ai/events/{id}` | Detailed incident record with confidence & review note | Any authenticated user |
| `PATCH` | `/api/ai/events/{id}/review` | Invigilator confirmation (`VERIFIED_INCIDENT`, `DISMISSED`) | Teacher / Owner |
| `GET` | `/api/ai/models` | Pretrained model inventory & active version registry | Public / Authenticated |
| `POST` | `/api/ai/models/deploy` | Model promotion and instant checkpoint rollback | Owner only |
| `GET` | `/api/ai/training/status` | Current transfer learning training job status | Owner only |
| `GET` | `/api/ai/training/metrics` | Precision, Recall, mAP@50, Latency benchmark metrics | Owner only |

---

## 7. Model Versioning & Rollback (Phase 10)

The system enforces a 4-tier directory hierarchy:
- `models/pretrained/`: Original official weights (`yolo11n.pt`, `face_landmarker.task`, etc.)
- `models/fine_tuned/`: Checkpoints produced by transfer learning (`chit_malpractice_v1`)
- `models/production/`: Active models serving live inference
- `models/experimental/`: Active research candidates

To rollback a model via CLI or API:
```python
from ai_engine.pipelines.deployment_manager import ModelDeploymentManager

manager = ModelDeploymentManager()
manager.rollback_model("chit_detector")
```

---

## 8. Verification & Test Suite Execution (Phase 11)

Run the comprehensive 12-point automated test suite:
```bash
python ai_engine/tests/test_ai_pipeline.py
```
**Test Results**:
- `✓ Test 1`: Pretrained model loading & weights checksum verification passed.
- `✓ Test 2`: Dataset loading & YOLO class ontology verification passed.
- `✓ Tests 3 & 4`: Single frame inference & object bounding box tracking passed.
- `✓ Tests 5 & 6`: MediaPipe 478 3D landmarks, SolvePnP head pose & iris vector gaze passed.
- `✓ Test 7`: Temporal sliding window anti-false-positive cheating detection passed.
- `✓ Test 8`: Full end-to-end video processing loop passed.
- `✓ Test 9`: FastAPI TestClient endpoints (`/api/ai/*`) passed.
- `✓ Test 10`: Multi-camera concurrent feed ingestion passed.
- `✓ Test 11`: Graceful GPU to CPU execution fallback passed.
- `✓ Test 12`: Isolated subsystem fault tolerance & recovery passed.
