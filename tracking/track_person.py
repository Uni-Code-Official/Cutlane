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


path, start, duration, *seed = sys.argv[1:]
object_mode = "--object" in seed
if object_mode:
    seed.remove("--object")
hog = None if object_mode else detector()
template = None
start, duration = float(start), float(duration)
cap = cv2.VideoCapture(path)
if not cap.isOpened():
    sys.exit("Could not decode the selected video for tracking.")

cv2.setNumThreads(1)
anchor = tuple(map(float, seed)) if seed else (0.5, 0.5)
tracked = []
decoded = False
frequency = 12 if object_mode else 5
for index in range(math.ceil(duration * frequency)):
    offset = index / frequency
    cap.set(cv2.CAP_PROP_POS_MSEC, (start + offset) * 1000)
    ok, frame = cap.read()
    if not ok:
        break
    decoded = True
    scale = min(1.0, 480 / frame.shape[1])
    if scale < 1:
        frame = cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    height, width = frame.shape[:2]
    if object_mode:
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        x, y = int(anchor[0] * width), int(anchor[1] * height)
        if template is None:
            radius = max(6, round(min(width, height) * 0.055))
            x = min(width - radius, max(radius, x))
            y = min(height - radius, max(radius, y))
            template = gray[y-radius:y+radius, x-radius:x+radius].copy()
            if template.size == 0 or template.std() < 5:
                sys.exit("The selected object has too little detail to track. Pick a textured point.")
            anchor = x/width, y/height
            tracked.append(dict(at=offset, x=anchor[0], y=anchor[1], confidence=1.0))
            continue
        th, tw = template.shape
        pad = max(tw, int(min(width, height) * 0.18))
        left, top = max(0, x-pad), max(0, y-pad)
        region = gray[top:min(height, y+pad), left:min(width, x+pad)]
        if region.shape[0] < th or region.shape[1] < tw:
            break
        _, confidence, _, location = cv2.minMaxLoc(cv2.matchTemplate(region, template, cv2.TM_CCOEFF_NORMED))
        if confidence < 0.55:
            break
        anchor = (left + location[0] + tw/2) / width, (top + location[1] + th/2) / height
        tracked.append(dict(at=offset, x=anchor[0], y=anchor[1], confidence=confidence))
        continue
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
if object_mode and len(tracked) < 2:
    sys.exit("The object could not be followed. Choose a clearer point or a shorter clip.")
print(json.dumps(tracked))
