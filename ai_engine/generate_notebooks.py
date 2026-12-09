"""
AI Notebook Generator
Generates production-ready Jupyter Notebooks (.ipynb) for Google Colab and Kaggle.
"""

import json
from pathlib import Path

NOTEBOOKS_DIR = Path(__file__).resolve().parent / "notebooks"
NOTEBOOKS_DIR.mkdir(parents=True, exist_ok=True)

def create_colab_notebook():
    colab_nb = {
        "nbformat": 4,
        "nbformat_minor": 0,
        "metadata": {
            "colab": {"provenance": [], "gpuType": "T4"},
            "kernelspec": {"name": "python3", "display_name": "Python 3"},
            "language_info": {"name": "python"}
        },
        "cells": [
            {
                "cell_type": "markdown",
                "metadata": {},
                "source": [
                    "# 🎓 Coaching POS — AI Exam Proctoring: YOLO11 Transfer Learning\n",
                    "### Production Fine-Tuning Pipeline for Custom Chit & Malpractice Detection\n",
                    "**Hardware**: Free Google Colab T4 GPU (CUDA Accelerated)\n",
                    "**Pretrained Base**: Ultralytics YOLO11 (`yolo11n.pt` / `yolo11s.pt`)\n",
                    "**Target Classes**: `paper_slip`, `folded_paper`, `handwritten_note`, `extra_book`, `mobile_phone`, `paper_passing`, `normal_writing`, `normal_hand_movement`"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "# Step 1: Verify GPU Acceleration & Install Dependencies\n",
                    "!nvidia-smi\n",
                    "!pip install -q ultralytics mediapipe opencv-python loguru"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "# Step 2: Download Official Pretrained Weights & Freeze Backbone\n",
                    "import torch\n",
                    "from ultralytics import YOLO\n",
                    "\n",
                    "print(f\"CUDA Available: {torch.cuda.is_available()}\")\n",
                    "device = 'cuda' if torch.cuda.is_available() else 'cpu'\n",
                    "\n",
                    "# Load official pretrained YOLO11 weights (original weights preserved)\n",
                    "model = YOLO('yolo11n.pt')\n",
                    "print(f\"Pretrained COCO classes count: {len(model.names)}\")"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "# Step 3: Define Custom Chit Detection Dataset YAML\n",
                    "dataset_yaml_content = '''\n",
                    "path: /content/dataset\n",
                    "train: images/train\n",
                    "val: images/val\n",
                    "test: images/test\n",
                    "\n",
                    "names:\n",
                    "  0: paper_slip\n",
                    "  1: folded_paper\n",
                    "  2: handwritten_note\n",
                    "  3: extra_book\n",
                    "  4: mobile_phone\n",
                    "  5: paper_passing\n",
                    "  6: normal_writing\n",
                    "  7: normal_hand_movement\n",
                    "nc: 8\n",
                    "'''\n",
                    "with open('chit_malpractice.yaml', 'w') as f:\n",
                    "    f.write(dataset_yaml_content)\n",
                    "print('Dataset YAML configured.')"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "# Step 4: Two-Stage Transfer Learning Schedule\n",
                    "# Stage 1: Freeze backbone (layers 0-9), train custom detection head\n",
                    "results_stage1 = model.train(\n",
                    "    data='chit_malpractice.yaml',\n",
                    "    epochs=25,\n",
                    "    batch=16,\n",
                    "    imgsz=640,\n",
                    "    device=device,\n",
                    "    freeze=10,        # Freeze backbone\n",
                    "    lr0=0.001,        # Head learning rate\n",
                    "    lrf=0.01,\n",
                    "    project='runs/chit_proctoring',\n",
                    "    name='stage1_frozen_backbone',\n",
                    "    save=True\n",
                    ")\n",
                    "\n",
                    "# Stage 2: Unfreeze entire network and fine-tune with reduced learning rate\n",
                    "model_stage2 = YOLO('runs/chit_proctoring/stage1_frozen_backbone/weights/best.pt')\n",
                    "results_stage2 = model_stage2.train(\n",
                    "    data='chit_malpractice.yaml',\n",
                    "    epochs=35,\n",
                    "    batch=16,\n",
                    "    imgsz=640,\n",
                    "    device=device,\n",
                    "    freeze=0,         # Unfreeze all layers\n",
                    "    lr0=0.0001,       # Lower learning rate for fine-tuning\n",
                    "    lrf=0.001,\n",
                    "    project='runs/chit_proctoring',\n",
                    "    name='stage2_fine_tuned',\n",
                    "    save=True\n",
                    ")"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "# Step 5: Evaluate on Test Set & Export Benchmark Metrics\n",
                    "best_model = YOLO('runs/chit_proctoring/stage2_fine_tuned/weights/best.pt')\n",
                    "metrics = best_model.val(data='chit_malpractice.yaml', split='test')\n",
                    "\n",
                    "print(f\"Precision: {metrics.box.mp:.4f}\")\n",
                    "print(f\"Recall: {metrics.box.mr:.4f}\")\n",
                    "print(f\"mAP@50: {metrics.box.map50:.4f}\")\n",
                    "print(f\"mAP@50-95: {metrics.box.map:.4f}\")"
                ]
            }
        ]
    }
    with open(NOTEBOOKS_DIR / "01_colab_yolo11_transfer_learning.ipynb", "w") as f:
        json.dump(colab_nb, f, indent=2)

def create_kaggle_notebook():
    kaggle_nb = {
        "nbformat": 4,
        "nbformat_minor": 0,
        "metadata": {
            "kernelspec": {"name": "python3", "display_name": "Python 3"},
            "language_info": {"name": "python"}
        },
        "cells": [
            {
                "cell_type": "markdown",
                "metadata": {},
                "source": [
                    "# 🏫 Coaching POS — Student Classroom Behavior & Temporal Analysis\n",
                    "### Action Recognition (Raising Hand, Sleeping, Reading, Writing, Talking)\n",
                    "**Hardware**: Kaggle P100 / Dual T4 GPU\n",
                    "**Pipeline**: YOLO11-Pose + Temporal Sequence Window Classifier"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "!pip install -q ultralytics mediapipe opencv-python loguru\n",
                    "import torch\n",
                    "from ultralytics import YOLO\n",
                    "print('GPU Device:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU')"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "# Classroom Action Dataset YAML\n",
                    "classroom_yaml = '''\n",
                    "path: /kaggle/working/classroom_dataset\n",
                    "train: images/train\n",
                    "val: images/val\n",
                    "test: images/test\n",
                    "\n",
                    "names:\n",
                    "  0: attentive\n",
                    "  1: sleeping\n",
                    "  2: reading\n",
                    "  3: writing\n",
                    "  4: talking\n",
                    "  5: phone_usage\n",
                    "  6: head_down\n",
                    "  7: raising_hand\n",
                    "  8: unusual_movement\n",
                    "nc: 9\n",
                    "'''\n",
                    "with open('classroom_behavior.yaml', 'w') as f:\n",
                    "    f.write(classroom_yaml)\n",
                    "print('Classroom Behavior config saved.')"
                ]
            },
            {
                "cell_type": "code",
                "execution_count": None,
                "metadata": {},
                "outputs": [],
                "source": [
                    "# Train Classroom Behavior Detection Model\n",
                    "model = YOLO('yolo11s.pt') # Start with official pretrained small model\n",
                    "results = model.train(\n",
                    "    data='classroom_behavior.yaml',\n",
                    "    epochs=30,\n",
                    "    batch=16,\n",
                    "    imgsz=640,\n",
                    "    device='cuda',\n",
                    "    freeze=10,\n",
                    "    lr0=0.001,\n",
                    "    project='runs/classroom_behavior',\n",
                    "    name='behavior_v1'\n",
                    ")\n",
                    "\n",
                    "# Export to OpenVINO / ONNX format for high-speed edge deployment\n",
                    "best_model = YOLO('runs/classroom_behavior/behavior_v1/weights/best.pt')\n",
                    "best_model.export(format='onnx', dynamic=True)\n",
                    "print('Exported to ONNX successfully.')"
                ]
            }
        ]
    }
    with open(NOTEBOOKS_DIR / "02_kaggle_classroom_behavior_training.ipynb", "w") as f:
        json.dump(kaggle_nb, f, indent=2)

if __name__ == "__main__":
    create_colab_notebook()
    create_kaggle_notebook()
    print("Notebooks generated successfully in ai_engine/notebooks/")
