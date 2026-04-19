#!/usr/bin/env python3
import base64
import io
import json
import math
import os
import sys
import urllib.request
from typing import List, Tuple

import cv2
import numpy as np
from PIL import Image


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
YUNET_MODEL = os.path.join(MODELS_DIR, "face_detection_yunet_2023mar.onnx")
SFACE_MODEL = os.path.join(MODELS_DIR, "face_recognition_sface_2021dec.onnx")

YUNET_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"
SFACE_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx"

_DETECTOR = None
_RECOGNIZER = None


def _ensure_models():
    os.makedirs(MODELS_DIR, exist_ok=True)
    if not os.path.exists(YUNET_MODEL):
        urllib.request.urlretrieve(YUNET_URL, YUNET_MODEL)
    if not os.path.exists(SFACE_MODEL):
        urllib.request.urlretrieve(SFACE_URL, SFACE_MODEL)


def _get_models():
    global _DETECTOR, _RECOGNIZER
    if _DETECTOR is None or _RECOGNIZER is None:
        _ensure_models()
        _DETECTOR = cv2.FaceDetectorYN.create(YUNET_MODEL, "", (320, 320), 0.9, 0.3, 5000)
        _RECOGNIZER = cv2.FaceRecognizerSF.create(SFACE_MODEL, "")
    return _DETECTOR, _RECOGNIZER


def _decode_image(data_url: str) -> np.ndarray:
    if not data_url:
        raise ValueError("Empty image")
    if "," in data_url:
        _, b64 = data_url.split(",", 1)
    else:
        b64 = data_url
    raw = base64.b64decode(b64)
    pil_img = Image.open(io.BytesIO(raw)).convert("RGB")
    rgb = np.array(pil_img)
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)


def _extract_single_face_feature(img_bgr: np.ndarray):
    detector, recognizer = _get_models()
    h, w = img_bgr.shape[:2]
    detector.setInputSize((w, h))
    _, faces = detector.detect(img_bgr)
    if faces is None or len(faces) != 1:
        return None

    face = faces[0]
    aligned = recognizer.alignCrop(img_bgr, face)
    feat = recognizer.feature(aligned)
    x, y, bw, bh = face[:4]
    bbox = (float(x), float(y), float(x + bw), float(y + bh))
    return {
        "feature": feat,
        "bbox": bbox,
        "shape": (h, w),
    }


def _liveness_score(face_boxes: List[Tuple[float, float, float, float]]) -> float:
    if len(face_boxes) < 3:
        return 0.0
    centers = []
    for left, top, right, bottom in face_boxes:
        centers.append(((left + right) / 2.0, (top + bottom) / 2.0))
    dist = 0.0
    for i in range(1, len(centers)):
        dx = centers[i][0] - centers[i - 1][0]
        dy = centers[i][1] - centers[i - 1][1]
        dist += math.sqrt(dx * dx + dy * dy)
    return dist / max(1, len(centers) - 1)


def enroll(payload):
    image = payload.get("image")
    frame = _decode_image(image)
    face_data = _extract_single_face_feature(frame)
    if face_data is None:
        return {
            "success": False,
            "message": "Face enrollment needs exactly one clear face in frame."
        }

    left, top, right, bottom = face_data["bbox"]
    h, w = face_data["shape"]
    face_area = max(1.0, (right - left) * (bottom - top))
    frame_area = max(1.0, float(h * w))
    quality = face_area / frame_area
    if quality < 0.08:
        return {
            "success": False,
            "message": "Face is too small in frame. Move closer and retry."
        }

    embedding = np.asarray(face_data["feature"], dtype=np.float32).flatten().tolist()
    return {
        "success": True,
        "embedding": embedding,
        "quality": quality
    }


def verify(payload):
    enrolled = payload.get("enrolled_embedding") or []
    probe_images = payload.get("probe_images") or []
    if not enrolled or len(probe_images) < 3:
        return {"success": False, "message": "Invalid verification payload"}

    enrolled_vec = np.array(enrolled, dtype=np.float32).reshape(1, -1)
    if enrolled_vec.shape[1] < 128:
        return {"success": False, "message": "Stored face embedding is invalid"}

    _, recognizer = _get_models()
    sims = []
    boxes = []
    for img_b64 in probe_images:
        frame = _decode_image(img_b64)
        face_data = _extract_single_face_feature(frame)
        if face_data is None:
            return {
                "success": False,
                "message": "Exactly one face must be visible in every liveness step."
            }
        probe_vec = np.array(face_data["feature"], dtype=np.float32).reshape(1, -1)
        sim = float(recognizer.match(enrolled_vec, probe_vec, cv2.FaceRecognizerSF_FR_COSINE))
        sims.append(sim)
        boxes.append(face_data["bbox"])

    best_sim = max(sims)
    avg_sim = float(sum(sims) / len(sims))
    live_motion = _liveness_score(boxes)

    # OpenCV SFace cosine threshold reference ~0.363.
    is_match = best_sim >= 0.42 and avg_sim >= 0.38
    is_live = live_motion >= 8.0

    if not is_live:
        return {
            "success": False,
            "message": "Liveness check failed. Please turn your head as prompted."
        }

    if not is_match:
        return {
            "success": False,
            "message": "Face mismatch detected. Login blocked."
        }

    return {
        "success": True,
        "best_similarity": best_sim,
        "avg_similarity": avg_sim,
        "liveness_motion": live_motion
    }


def main():
    try:
        raw = sys.stdin.read()
        body = json.loads(raw or "{}")
        action = body.get("action")
        payload = body.get("payload") or {}

        if action == "enroll":
            out = enroll(payload)
        elif action == "verify":
            out = verify(payload)
        else:
            out = {"success": False, "message": "Unknown action"}
    except Exception as exc:  # pragma: no cover
        out = {"success": False, "message": "Python face service error", "error": str(exc)}

    print(json.dumps(out))


if __name__ == "__main__":
    main()

