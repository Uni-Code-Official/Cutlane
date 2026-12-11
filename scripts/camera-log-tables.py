"""Generate Cutlane's camera-log samples using Colour Science 0.4.7.

Run with colour-science installed to regenerate the first-party data table.
The profile transfer functions and chromaticities are documented by Colour at
https://colour.readthedocs.io/en/v0.4.7/colour.models.html.
"""
import json
from pathlib import Path

import colour
import numpy as np

PROFILES = [
    ("sony-slog2", "Sony S-Log2", "S-Gamut", "SLog2"),
    ("sony-slog3-cine", "Sony S-Log3", "S-Gamut3.Cine", "SLog3"),
    ("sony-slog3", "Sony S-Log3", "S-Gamut3", "SLog3"),
    ("panasonic-vlog", "Panasonic V-Log", "V-Gamut", "VLog"),
    ("canon-clog", "Canon C-Log", "Cinema Gamut", "CanonLog"),
    ("canon-clog2", "Canon C-Log2", "Cinema Gamut", "CanonLog2"),
    ("canon-clog3", "Canon C-Log3", "Cinema Gamut", "CanonLog3"),
    ("arri-logc3", "ARRI LogC3", "ARRI Wide Gamut 3", "ARRILogC3"),
    ("arri-logc4", "ARRI LogC4", "ARRI Wide Gamut 4", "ARRILogC4"),
    ("dji-dlog", "DJI D-Log", "DJI D-Gamut", "DJIDLog"),
    ("apple-log", "Apple Log", "ITU-R BT.2020", "AppleLogProfile"),
]

size = 17
full = np.linspace(0, 1, size)
# RGB decoded from a limited-range video has already expanded 64–940 to 0–1.
limited = (64 + full * (940 - 64)) / 1023
profiles = {}
for key, name, gamut, curve in PROFILES:
    decode = getattr(colour.models, "log_decoding_" + curve)
    with np.errstate(invalid="ignore", divide="ignore"):
        full_values, limited_values = (decode(axis) for axis in (full, limited))
    assert np.isfinite(full_values).all() and np.isfinite(limited_values).all(), key
    profiles[key] = {
        "name": name, "gamut": gamut,
        "matrix": colour.matrix_RGB_to_RGB(gamut, "ITU-R BT.709").round(10).tolist(),
        "full": full_values.round(9).tolist(), "limited": limited_values.round(9).tolist(),
    }
root = Path(__file__).resolve().parents[1]
(root / "src" / "camera-log-tables.json").write_text(
    json.dumps(profiles, indent=2, allow_nan=False) + "\n", encoding="utf-8")
