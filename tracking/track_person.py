"""Local person detection and nearest-subject association for Cutlane."""
import json
import math
import sys

try:
    import cv2
except (ImportError, OSError):
    sys.exit("Install the tracking requirements with python -m pip install -r tracking/requirements.txt")

def detector():
    namespace = getattr(cv2, "objdetect", cv2)
    hog_type = getattr(cv2, "HOGDescriptor", None) or getattr(namespace, "HOGDescriptor", None)
    if hog_type is None or not callable(getattr(cv2, "VideoCapture", None)):
        sys.exit(
            "This Python installation is missing the OpenCV person detector. "
            "Install opencv-python-headless==4.12.0.88 in Cutlane's tracking Python environment."
        )
    weights = getattr(hog_type, "getDefaultPeopleDetector", None)
    if weights is None:
        weights = getattr(cv2, "HOGDescriptor_getDefaultPeopleDetector", None)
    if weights is None:
        sys.exit("OpenCV could not load the person detector. Reinstall the Cutlane tracking requirements.")
    hog = hog_type()
    hog.setSVMDetector(weights())
    return hog


hog = detector()
path, start, duration, *seed = sys.argv[1:]
start, duration = float(start), float(duration)
cap = cv2.VideoCapture(path)
if not cap.isOpened():
    sys.exit("Could not decode the selected video for tracking.")

cv2.setNumThreads(1)
anchor = tuple(map(float, seed)) if seed else (0.5, 0.5)
tracked = []
decoded = False
for index in range(math.ceil(duration * 5)):
    offset = index / 5
    cap.set(cv2.CAP_PROP_POS_MSEC, (start + offset) * 1000)
    ok, frame = cap.read()
    if not ok:
        break
    decoded = True
    scale = min(1.0, 480 / frame.shape[1])
    if scale < 1:
        frame = cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    height, width = frame.shape[:2]
    if height < 128 or width < 64:
        continue
    boxes, scores = hog.detectMultiScale(frame, winStride=(8, 8), padding=(8, 8), scale=1.07)
    candidates = [((x + w / 2) / width, (y + h / 2) / height, float(score))
                  for (x, y, w, h), score in zip(boxes, scores) if score > 0.1]
    if not candidates:
        continue
    x, y, confidence = min(candidates, key=lambda p: math.hypot(p[0] - anchor[0], p[1] - anchor[1]))
    if tracked and math.hypot(x - anchor[0], y - anchor[1]) > 0.32:
        continue
    anchor = (x, y)
    tracked.append(dict(at=offset, x=x, y=y, confidence=confidence))
cap.release()
if not decoded:
    sys.exit("Could not read frames in the selected tracking range.")
print(json.dumps(tracked))
