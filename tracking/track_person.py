"""Local person detection and nearest-subject association for Cutlane."""
import json
import math
import sys

try:
    import cv2
except ImportError:
    sys.exit("Install the tracking requirements with python -m pip install -r tracking/requirements.txt")

path, start, duration, *seed = sys.argv[1:]
start, duration = float(start), float(duration)
cap = cv2.VideoCapture(path)
if not cap.isOpened():
    sys.exit("Could not decode the selected video for tracking.")

cv2.setNumThreads(1)
hog = cv2.HOGDescriptor()
hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
anchor = tuple(map(float, seed)) if seed else (0.5, 0.5)
tracked = []
for index in range(math.ceil(duration * 5)):
    offset = index / 5
    cap.set(cv2.CAP_PROP_POS_MSEC, (start + offset) * 1000)
    ok, frame = cap.read()
    if not ok:
        break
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
print(json.dumps(tracked))
