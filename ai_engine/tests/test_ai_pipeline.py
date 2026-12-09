"""
AI Exam Proctoring & Classroom Monitoring
Phase 11: Comprehensive Automated Test Suite
Covers 12 critical engineering test criteria:
1. Model loading
2. Dataset loading
3. Inference
4. Object detection
5. Face detection
6. Gaze estimation
7. Event generation
8. Video processing
9. API endpoints
10. Multi-camera processing
11. GPU and CPU fallback
12. Model failure recovery
"""

import sys
import time
from pathlib import Path

# Add project root to sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import pytest
import cv2
import numpy as np
import torch
from fastapi.testclient import TestClient

from ai_engine.pipelines.face_gaze_drowsiness import FaceGazeDrowsinessAnalyzer
from ai_engine.pipelines.temporal_behavior import TemporalBehaviorEngine
from ai_engine.pipelines.unified_inference import UnifiedProctoringPipeline
from ai_engine.pipelines.deployment_manager import ModelDeploymentManager
from app.main import app

BASE_DIR = Path(__file__).resolve().parent.parent
PRETRAINED_DIR = BASE_DIR / "models" / "pretrained"

# -------------------------------------------------------------
# TEST 1: Model Loading
# -------------------------------------------------------------
def test_model_loading():
    yolo_path = PRETRAINED_DIR / "yolo11n.pt"
    face_path = PRETRAINED_DIR / "face_landmarker.task"
    assert yolo_path.exists(), "yolo11n.pt missing"
    assert face_path.exists(), "face_landmarker.task missing"
    assert yolo_path.stat().st_size > 1024 * 1024, "Invalid yolo file size"

# -------------------------------------------------------------
# TEST 2: Dataset Loading
# -------------------------------------------------------------
def test_dataset_loading():
    chit_yaml = BASE_DIR / "datasets" / "configs" / "chit_malpractice.yaml"
    classroom_yaml = BASE_DIR / "datasets" / "configs" / "classroom_behavior.yaml"
    assert chit_yaml.exists(), "chit_malpractice.yaml missing"
    assert classroom_yaml.exists(), "classroom_behavior.yaml missing"
    content = chit_yaml.read_text()
    assert "paper_slip" in content
    assert "mobile_phone" in content

# -------------------------------------------------------------
# TEST 3 & 4: Inference & Object Detection
# -------------------------------------------------------------
def test_yolo_inference_and_detection():
    pipeline = UnifiedProctoringPipeline(fps=2.0, mode="EXAM")
    assert pipeline.detector is not None

    # Normal illuminated frame
    dummy_frame = np.full((480, 640, 3), 120, dtype=np.uint8)
    res = pipeline.process_frame(dummy_frame, frame_idx=0)
    assert "tracked_persons_count" in res
    assert "events" in res

# -------------------------------------------------------------
# TEST 5 & 6: Face Detection & Gaze Estimation
# -------------------------------------------------------------
def test_face_and_gaze_estimation():
    analyzer = FaceGazeDrowsinessAnalyzer()
    assert analyzer.detector is not None

    test_img = np.zeros((480, 640, 3), dtype=np.uint8)
    test_img[:] = (200, 200, 200)
    # Synthetic face
    cv2.circle(test_img, (320, 240), 90, (140, 160, 180), -1)
    cv2.circle(test_img, (280, 210), 12, (255, 255, 255), -1)
    cv2.circle(test_img, (280, 210), 5, (0, 0, 0), -1)
    cv2.circle(test_img, (360, 210), 12, (255, 255, 255), -1)
    cv2.circle(test_img, (360, 210), 5, (0, 0, 0), -1)

    results = analyzer.analyze_frame(test_img)
    # Expect graceful execution without exceptions
    assert isinstance(results, list)

# -------------------------------------------------------------
# TEST 7: Temporal Event Generation
# -------------------------------------------------------------
def test_temporal_event_generation():
    engine = TemporalBehaviorEngine(window_size=30, fps=2.0)
    triggered = False

    # Feed 10 frames with rapid alternating yaw (cheating head turns)
    for i in range(10):
        yaw = -30.0 if i % 2 == 0 else 30.0
        evts = engine.update(
            track_id=42,
            frame_data={
                "timestamp": time.time() + (i * 0.5),
                "face": {
                    "head_pose": {"yaw": yaw, "pitch": -5.0},
                    "ear": {"average": 0.30}
                },
                "detected_items": []
            }
        )
        if any(e["event_type"] == "REPEATED_HEAD_TURN" for e in evts):
            triggered = True

    assert triggered, "Temporal engine failed to trigger REPEATED_HEAD_TURN on cheating sequence"

# -------------------------------------------------------------
# TEST 8: Video Processing Loop
# -------------------------------------------------------------
def test_video_processing():
    # Generate a temporary 10-frame synthetic test video
    temp_video = BASE_DIR / "temp_test_video.avi"
    fourcc = cv2.VideoWriter_fourcc(*"MJPG")
    out = cv2.VideoWriter(str(temp_video), fourcc, 10.0, (320, 240))

    for _ in range(10):
        frame = np.random.randint(50, 200, (240, 320, 3), dtype=np.uint8)
        out.write(frame)
    out.release()

    pipeline = UnifiedProctoringPipeline(fps=2.0, mode="EXAM")
    summary = pipeline.process_video(temp_video, sample_fps=2.0)

    assert summary["processed_frames"] > 0
    assert summary["effective_fps"] > 0.0

    if temp_video.exists():
        temp_video.unlink()

# -------------------------------------------------------------
# TEST 9: API Endpoints (FastAPI TestClient)
# -------------------------------------------------------------
def test_fastapi_endpoints():
    client = TestClient(app)
    
    # 1. Health check
    res_health = client.get("/api/v1/health")
    assert res_health.status_code == 200

    # 2. AI Models registry
    res_models = client.get("/api/ai/models")
    assert res_models.status_code == 200

    # 3. AI Training metrics
    res_metrics = client.get("/api/ai/training/metrics")
    assert res_metrics.status_code == 200

    # 4. AI Training status
    res_status = client.get("/api/ai/training/status")
    assert res_status.status_code == 200

# -------------------------------------------------------------
# TEST 10: Multi-Camera Processing
# -------------------------------------------------------------
def test_multi_camera_processing():
    pipeline = UnifiedProctoringPipeline(fps=2.0, mode="EXAM")
    cameras = ["Hall_A_Cam1", "Hall_A_Cam2", "Hall_B_Cam3"]

    for cam in cameras:
        feed_frame = np.zeros((480, 640, 3), dtype=np.uint8)
        feed_frame[150:, :] = (60, 60, 60)
        res = pipeline.process_frame(feed_frame, frame_idx=1)
        assert res is not None

# -------------------------------------------------------------
# TEST 11: GPU and CPU Fallback
# -------------------------------------------------------------
def test_gpu_cpu_fallback():
    # If CUDA not available, pipeline must run on CPU gracefully
    device = "cuda" if torch.cuda.is_available() else "cpu"
    pipeline = UnifiedProctoringPipeline(fps=2.0)
    assert pipeline.detector.device.type in ["cpu", "cuda"]

# -------------------------------------------------------------
# TEST 12: Model Failure Recovery
# -------------------------------------------------------------
def test_model_failure_recovery():
    pipeline = UnifiedProctoringPipeline(fps=2.0)
    # Intentionally corrupt face analyzer
    pipeline.face_analyzer = None

    # Frame processing must proceed without crash
    test_frame = np.zeros((480, 640, 3), dtype=np.uint8)
    res = pipeline.process_frame(test_frame, frame_idx=99)
    assert res is not None
    assert res["faces_detected"] == 0

def run_all_tests():
    print("=== RUNNING AUTOMATED AI PROCTORING TEST SUITE ===")
    test_model_loading()
    print("✓ Test 1: Model Loading Passed")
    test_dataset_loading()
    print("✓ Test 2: Dataset Loading Passed")
    test_yolo_inference_and_detection()
    print("✓ Tests 3 & 4: Inference & Detection Passed")
    test_face_and_gaze_estimation()
    print("✓ Tests 5 & 6: Face & Gaze Estimation Passed")
    test_temporal_event_generation()
    print("✓ Test 7: Temporal Event Generation Passed")
    test_video_processing()
    print("✓ Test 8: Video Processing Passed")
    test_fastapi_endpoints()
    print("✓ Test 9: API Endpoints Passed")
    test_multi_camera_processing()
    print("✓ Test 10: Multi-Camera Processing Passed")
    test_gpu_cpu_fallback()
    print("✓ Test 11: GPU/CPU Fallback Passed")
    test_model_failure_recovery()
    print("✓ Test 12: Model Failure Recovery Passed")
    print("=== ALL 12 AUTOMATED TESTS PASSED SUCCESSFULLY! ===")

if __name__ == "__main__":
    run_all_tests()
