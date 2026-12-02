"""Generate the downloadable thumbnails with Cutlane's canvas title renderer."""

import base64
from io import BytesIO
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image

from preset_sources import ROOT


def render(recipes, plate=None, next_plate=None):
    if not recipes:
        return {}
    chrome = os.environ.get("CUTLANE_CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
    if not chrome:
        raise RuntimeError("Install Chrome or set CUTLANE_CHROME to a Chromium executable for title previews.")
    esbuild = ROOT / "node_modules" / ".bin" / ("esbuild.cmd" if os.name == "nt" else "esbuild")
    if not esbuild.is_file():
        raise RuntimeError("Run npm ci before generating the canvas title previews.")
    with TemporaryDirectory(prefix="cutlane-previews-") as directory:
        work = Path(directory)
        bundle = work / "renderer.js"
        subprocess.run([str(esbuild), str(ROOT / "scripts/title-preview-entry.ts"),
                        "--bundle", "--format=iife", "--target=chrome110", f"--outfile={bundle}"],
                       cwd=ROOT, check=True, capture_output=True)
        payload = json.dumps(recipes, ensure_ascii=False).replace("<", "\\u003c")
        plate_tag = ""
        for name, picture in (("preset-plate", plate), ("preset-next", next_plate)):
            if picture is None:
                continue
            pixels = BytesIO()
            picture.save(pixels, "PNG")
            png = base64.b64encode(pixels.getvalue()).decode("ascii")
            plate_tag += f'<img id="{name}" src="data:image/png;base64,{png}" hidden>'
        page = work / "preview.html"
        page.write_text('<!doctype html><meta charset="UTF-8"><body>\n'
                        f'<script type="application/json" id="title-recipes">{payload}</script>'
                        f'{plate_tag}<script src="./renderer.js"></script></body>', encoding="utf-8")
        for attempt in range(2):
            result = subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu",
                                     "--disable-background-networking", "--no-first-run",
                                     f"--user-data-dir={work / f'chrome-{attempt}'}",
                                     "--virtual-time-budget=20000", "--dump-dom", page.as_uri()],
                                    capture_output=True, check=True, timeout=120)
            match = re.search(rb'<pre id="title-frames">(.*?)</pre>', result.stdout)
            if match:
                break
            failure = re.search(rb'<pre id="preset-preview-error">(.*?)</pre>', result.stdout)
            if failure:
                raise RuntimeError(failure[1].decode(errors="replace"))
        else:
            raise RuntimeError(f"Chrome did not return preset preview frames: "
                               f"{result.stderr[-1800:].decode(errors='replace')}")
    frames = json.loads(match[1])
    if frames.keys() != recipes.keys() or any(len(pictures) != 4 for pictures in frames.values()):
        raise ValueError("The preview renderer omitted a canvas animation.")
    output = {}
    for key, values in frames.items():
        images = [Image.open(BytesIO(base64.b64decode(frame))).convert("RGBA") for frame in values]
        visible = any(image.getchannel("A").getbbox() for image in images)
        animated = len({image.tobytes() for image in images}) >= 2
        if not visible or key.startswith("ta") and not animated:
            raise ValueError(f"Text preset {key} did not produce the expected preview.")
        output[key] = images
    return output
