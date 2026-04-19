# Python Face Verification Setup

This project supports a stricter face verification mode powered by Python (`opencv-contrib-python` SFace + YuNet).

## 1) Install Python dependencies

```bash
cd python
pip install -r requirements.txt
```

## 2) Add env vars

In your project `.env`:

```env
USE_PYTHON_FACE=true
PYTHON_BIN=python
PYTHON_FACE_SCRIPT=python/face_service.py
PYTHON_FACE_TIMEOUT_MS=20000
```

## 3) Restart backend

After changing `.env`, restart your Node server.

## Notes

- First run may download OpenCV model files automatically into `python/models`.
- Users registered with old hash-only flow should re-register to store Python face embedding.
- This is still not government-grade biometric auth, but it is significantly stricter than client-side hash matching.
