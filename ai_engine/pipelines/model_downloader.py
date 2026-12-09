"""
AI Exam Proctoring & Classroom Monitoring
Phase 1: Pretrained Model Acquisition & Verification Engine
Downloads, verifies, and registers official pretrained model weights.
"""

import os
import sys
import hashlib
import json
import urllib.request
from pathlib import Path
from loguru import logger

# Base directory for AI engine
BASE_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BASE_DIR / "models"
PRETRAINED_DIR = MODELS_DIR / "pretrained"
FINE_TUNED_DIR = MODELS_DIR / "fine_tuned"
PRODUCTION_DIR = MODELS_DIR / "production"
EXPERIMENTAL_DIR = MODELS_DIR / "experimental"

for d in [PRETRAINED_DIR, FINE_TUNED_DIR, PRODUCTION_DIR, EXPERIMENTAL_DIR]:
    d.mkdir(parents=True, exist_ok=True)

# Official URLs for pretrained assets
MEDIAPIPE_FACE_LANDMARKER_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)

def compute_sha256(file_path: Path) -> str:
    """Computes SHA-256 checksum of a file."""
    sha256 = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(8192 * 1024):
            sha256.update(chunk)
    return sha256.hexdigest()

def download_file(url: str, dest_path: Path) -> bool:
    """Downloads a file with progress and error handling."""
    if dest_path.exists() and dest_path.stat().st_size > 0:
        logger.info(f"Asset already present: {dest_path.name} ({dest_path.stat().st_size / (1024*1024):.2f} MB)")
        return True

    logger.info(f"Downloading {dest_path.name} from {url}...")
    try:
        urllib.request.urlretrieve(url, dest_path)
        logger.success(f"Successfully downloaded {dest_path.name} ({dest_path.stat().st_size / (1024*1024):.2f} MB)")
        return True
    except Exception as e:
        logger.error(f"Download failed for {dest_path.name}: {e}")
        if dest_path.exists():
            dest_path.unlink()
        return False

def acquire_yolo_models():
    """Acquires official Ultralytics YOLO11 pretrained models and verifies class dictionary."""
    from ultralytics import YOLO

    models_to_acquire = {
        "yolo11n": "yolo11n.pt",
        "yolo11s": "yolo11s.pt",
        "yolo11n-pose": "yolo11n-pose.pt",
    }

    verified_models = {}

    for model_key, model_filename in models_to_acquire.items():
        dest_path = PRETRAINED_DIR / model_filename
        logger.info(f"Loading/downloading YOLO11 model: {model_key}...")
        
        # YOLO auto-downloads official weights if not locally present
        model = YOLO(model_filename)
        
        # Save or copy to pretrained directory for immutable preservation
        saved_weights_path = Path(model.ckpt_path if hasattr(model, "ckpt_path") and model.ckpt_path else model_filename)
        if saved_weights_path.exists() and saved_weights_path != dest_path:
            import shutil
            shutil.copy2(saved_weights_path, dest_path)
        elif not dest_path.exists():
            # Trigger save
            model.save(dest_path)

        file_size_mb = dest_path.stat().st_size / (1024 * 1024)
        checksum = compute_sha256(dest_path)
        
        # Inspect original class names
        class_names = model.names if hasattr(model, "names") else {}
        logger.info(f"Model {model_key} loaded successfully: {len(class_names)} classes, {file_size_mb:.2f} MB")
        
        # Verify exam-relevant COCO classes in standard detection models
        relevant_classes = {}
        if model_key in ["yolo11n", "yolo11s"]:
            targets = ["person", "cell phone", "book", "laptop", "backpack"]
            for idx, name in class_names.items():
                if name in targets:
                    relevant_classes[idx] = name
            logger.info(f"Exam-critical pretrained COCO classes in {model_key}: {relevant_classes}")

        verified_models[model_key] = {
            "filename": model_filename,
            "path": str(dest_path),
            "size_mb": round(file_size_mb, 2),
            "sha256": checksum,
            "classes_count": len(class_names),
            "relevant_classes": relevant_classes,
            "license": "AGPL-3.0 (Commercial license available from Ultralytics)",
            "commercial_use_restrictions": "Requires Enterprise license for closed-source proprietary distribution or AGPL compliance"
        }

    return verified_models

def acquire_mediapipe_models():
    """Downloads official MediaPipe Face Landmarker bundle."""
    dest_path = PRETRAINED_DIR / "face_landmarker.task"
    download_file(MEDIAPIPE_FACE_LANDMARKER_URL, dest_path)

    if dest_path.exists():
        size_mb = dest_path.stat().st_size / (1024 * 1024)
        checksum = compute_sha256(dest_path)
        return {
            "face_landmarker": {
                "filename": "face_landmarker.task",
                "path": str(dest_path),
                "size_mb": round(size_mb, 2),
                "sha256": checksum,
                "landmarks_count": 478,
                "blendshapes_count": 52,
                "license": "Apache-2.0",
                "commercial_use_restrictions": "None (Permissive open source)"
            }
        }
    return {}

def generate_model_registry(yolo_models, mediapipe_models):
    """Builds and writes the model registry manifest (Phase 1 & 10 requirement)."""
    registry = {
        "version": "1.0.0",
        "last_updated": "2026-11-23",
        "models": {
            **yolo_models,
            **mediapipe_models,
            "gaze_estimation": {
                "architecture": "MediaPipe 478 Iris-Vector Geometry + SolvePnP 3D Head Pose",
                "license": "Apache-2.0",
                "commercial_use_restrictions": "None (Permissive)",
                "capabilities": ["looking_left", "looking_right", "looking_down", "looking_forward"],
                "status": "production_ready"
            },
            "drowsiness_detection": {
                "architecture": "Temporal Eye Aspect Ratio (EAR) + PERCLOS + Euler Pitch Nodding",
                "license": "Apache-2.0",
                "commercial_use_restrictions": "None (Permissive)",
                "capabilities": ["eyes_closed", "closure_duration_ms", "head_nodding"],
                "status": "production_ready"
            },
            "student_behavior_yolo": {
                "architecture": "YOLO11 Transfer Learning Head",
                "base_weights": "yolo11n.pt",
                "target_classes": ["sleeping", "reading", "writing", "looking_around", "raising_hand"],
                "license": "AGPL-3.0",
                "status": "ready_for_fine_tuning"
            },
            "classroom_behavior_yolo": {
                "architecture": "YOLO11 Transfer Learning Head",
                "base_weights": "yolo11s.pt",
                "target_classes": ["talking", "sleeping", "eating", "unusual_movement"],
                "license": "AGPL-3.0",
                "status": "ready_for_fine_tuning"
            },
            "chit_malpractice_yolo": {
                "architecture": "YOLO11 Transfer Learning Head (Phase 5 Custom Detection)",
                "base_weights": "yolo11s.pt",
                "target_classes": [
                    "paper_slip", "folded_paper", "handwritten_note", "extra_book",
                    "mobile_phone", "paper_passing", "normal_writing", "normal_hand_movement"
                ],
                "license": "AGPL-3.0",
                "status": "ready_for_fine_tuning"
            }
        }
    }

    registry_path = PRETRAINED_DIR / "registry.json"
    with open(registry_path, "w") as f:
        json.dump(registry, f, indent=2)

    logger.success(f"Model registry generated at {registry_path}")
    return registry

def main():
    logger.info("=== PHASE 1: PRETRAINED MODEL ACQUISITION & REGISTRY ===")
    yolo_models = acquire_yolo_models()
    mediapipe_models = acquire_mediapipe_models()
    registry = generate_model_registry(yolo_models, mediapipe_models)
    logger.success("=== PHASE 1 ACQUISITION COMPLETE ===")
    return registry

if __name__ == "__main__":
    main()
