"""
AI Exam Proctoring & Classroom Monitoring
Phase 2: Dataset Collection & License Auditor
Manages dataset acquisition, manifest recording, and license compliance audits.
"""

import json
from pathlib import Path
from loguru import logger

BASE_DIR = Path(__file__).resolve().parent.parent
DATASETS_DIR = BASE_DIR / "datasets"
RAW_DIR = DATASETS_DIR / "raw"
PROCESSED_DIR = DATASETS_DIR / "processed"
CONFIGS_DIR = DATASETS_DIR / "configs"
MANIFESTS_DIR = DATASETS_DIR / "manifests"

for d in [RAW_DIR, PROCESSED_DIR, CONFIGS_DIR, MANIFESTS_DIR]:
    d.mkdir(parents=True, exist_ok=True)

DATASET_INVENTORY = {
    "COCO-2017": {
        "domain": "General & Proctoring (Person, Mobile Phone, Book)",
        "source": "https://cocodataset.org/",
        "license": "CC BY 4.0",
        "commercial_use": "Permitted with attribution",
        "relevant_classes": ["person", "cell phone", "book", "backpack", "laptop"],
        "status": "integrated_via_pretrained_yolo11"
    },
    "WIDER-FACE": {
        "domain": "Face Detection in Crowded Examination Halls",
        "source": "http://shuoyang1213.me/WIDERFACE/",
        "license": "CC BY-NC 4.0",
        "commercial_use": "Non-commercial research only (replaced by MediaPipe Apache 2.0 in production)",
        "status": "audited_and_substituted"
    },
    "MPIIGaze": {
        "domain": "Gaze Estimation & Looking Away",
        "source": "https://www.mpi-inf.mpg.de/departments/computer-vision-and-machine-learning/research/gaze-based-human-computer-interaction/appearance-based-gaze-estimation-in-the-wild",
        "license": "CC BY-NC-SA 4.0",
        "commercial_use": "Non-commercial academic benchmark; Production uses geometric MediaPipe Iris Vectors under Apache 2.0",
        "status": "audited_and_benchmarked"
    },
    "NTHU-Drowsiness": {
        "domain": "Drowsiness & Head Nodding Detection",
        "source": "http://cv.cs.nthu.edu.tw/php/callforpaper/category.php?net=1",
        "license": "Academic Research Agreement",
        "commercial_use": "Research only; Production uses real-time EAR & SolvePnP Head Pose (Euler angle thresholds)",
        "status": "audited_and_benchmarked"
    },
    "Classroom-Behavior-CCTV": {
        "domain": "Student Classroom Actions (Raising Hand, Reading, Writing, Sleeping, Talking)",
        "source": "Roboflow Universe - Student Classroom Behavior Detection",
        "license": "CC BY 4.0 / Public Domain",
        "commercial_use": "Permitted",
        "target_classes": ["raising_hand", "reading", "writing", "sleeping", "talking", "phone_usage", "attentive"],
        "status": "compatible_for_transfer_learning"
    },
    "Exam-Chit-Malpractice": {
        "domain": "Custom Exam Malpractice (Paper Slips, Passing, Books, Concealed Notes)",
        "source": "Custom Coaching Institute CCTV Annotation + Roboflow Universe Cheating Detection",
        "license": "Proprietary / Authorized Institutional CCTV",
        "commercial_use": "Permitted for Coaching Institute SaaS",
        "target_classes": [
            "paper_slip", "folded_paper", "handwritten_note", "extra_book",
            "mobile_phone", "paper_passing", "normal_writing", "normal_hand_movement"
        ],
        "status": "active_custom_training"
    }
}

def export_dataset_manifest():
    """Exports full dataset manifest and compliance audit to JSON."""
    manifest_path = MANIFESTS_DIR / "dataset_manifest.json"
    with open(manifest_path, "w") as f:
        json.dump(DATASET_INVENTORY, f, indent=2)
    logger.success(f"Dataset manifest and license audit saved to {manifest_path}")
    return manifest_path

def generate_yaml_configs():
    """Generates YOLO dataset configuration YAMLs for both Exam and Classroom pipelines."""
    # 1. Custom Chit & Malpractice Detection Config
    chit_yaml = f"""# Coaching Institute AI Exam Proctoring: Chit & Malpractice Detection
# Phase 5: Custom YOLO Transfer Learning
path: {(PROCESSED_DIR / "exam_proctoring").as_posix()}
train: images/train
val: images/val
test: images/test

names:
  0: paper_slip
  1: folded_paper
  2: handwritten_note
  3: extra_book
  4: mobile_phone
  5: paper_passing
  6: normal_writing
  7: normal_hand_movement

nc: 8
"""
    chit_path = CONFIGS_DIR / "chit_malpractice.yaml"
    with open(chit_path, "w") as f:
        f.write(chit_yaml)
    logger.success(f"Generated YAML config: {chit_path.name}")

    # 2. Classroom Behavior Detection Config
    classroom_yaml = f"""# Coaching Institute Classroom Monitoring: Student Action Recognition
# Phase 4 & 7: Behavior Detection YOLO
path: {(PROCESSED_DIR / "classroom_monitoring").as_posix()}
train: images/train
val: images/val
test: images/test

names:
  0: attentive
  1: sleeping
  2: reading
  3: writing
  4: talking
  5: phone_usage
  6: head_down
  7: raising_hand
  8: unusual_movement

nc: 9
"""
    classroom_path = CONFIGS_DIR / "classroom_behavior.yaml"
    with open(classroom_path, "w") as f:
        f.write(classroom_yaml)
    logger.success(f"Generated YAML config: {classroom_path.name}")

def main():
    logger.info("=== PHASE 2: DATASET INVENTORY & LICENSE AUDITING ===")
    export_dataset_manifest()
    generate_yaml_configs()
    logger.success("=== PHASE 2 COMPLETE ===")

if __name__ == "__main__":
    main()
