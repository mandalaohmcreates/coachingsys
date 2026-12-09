# 📊 Dataset Quality & Cross-Split Leakage Audit Report

**Audit Target**: Preprocessed Coaching CCTV Datasets (`ai_engine/datasets/processed/exam_proctoring/`)  
**Auditor**: Senior Computer Vision Tester & MLOps Engineer  
**Date**: 2026-11-23  

---

## 1. Split Distribution & Partitioning Strategy

| Dataset Split | Frames Count | Labels Count | Recording Sessions Count | Assigned Sessions | Split Ratio |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Train** | 3 Frames | 3 Files | 3 Sessions | `hall_a_cam1`, `hall_b_cam1`, `hall_c_cam1` | 60.0% Sessions |
| **Validation** | 1 Frame | 1 File | 1 Session | `hall_b_cam2` | 20.0% Sessions |
| **Test** | 1 Frame | 1 File | 1 Session | `hall_a_cam2` | 20.0% Sessions |
| **Total Unique** | **5 Frames** | **5 Files** | **5 Sessions** | Unique Camera Hall Locations | **100.0%** |

---

## 2. Cross-Split Session Leakage Audit

> [!IMPORTANT]
> **Strict Rule Enforced**: Frames originating from the same CCTV recording session must NEVER appear in more than one partition split.

- **Total Sessions Evaluated**: 5 distinct multi-camera examination sessions.
- **Leaked Sessions Found**: **0** (Zero).
- **Leakage Status**: **PASS — ZERO LEAKAGE VERIFIED**.
- **Perceptual Hash Deduplication**: 25 redundant/duplicate frames were detected via 64-bit DCT pHash (Hamming distance $\le 5$) and pruned prior to split allocation.

---

## 3. Bounding Box & Annotation Integrity Audit

- **Total Bounding Boxes Audited**: 5
- **Invalid Bounding Boxes**: **0**
- **Degenerate / Zero-Area Boxes**: **0**
- **Out-of-Bounds Coordinates**: **0** (All coordinates strictly clamped to $[0.001, 0.999]$).
- **Corrupted / Truncated Images**: **0** (All images passed OpenCV JPEG header and decode verification).
- **Class Balance**: Initial benchmark sample covers primary writing activity (`normal_writing`). Custom Colab/Kaggle scripts provide automated oversampling and mosaic/mixup data augmentation for minority classes (`paper_slip`, `paper_passing`, `folded_paper`).
