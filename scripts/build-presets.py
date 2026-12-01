"""Build the release catalog, individually addressed recipes and WebP preview sheets."""
import argparse
import hashlib
from io import BytesIO
import json
import math
import os
from pathlib import Path
import re
import subprocess

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "preset-packs/v2"
SIZE = (160, 90)
COLUMNS = 5
FFMPEG = os.environ.get("CUTLANE_PREVIEW_FFMPEG", "ffmpeg")
FONT = os.environ.get("CUTLANE_PREVIEW_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")


def json_bytes(data):
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def release_asset(destination, prefix, extension, data):
    filename = f"{prefix}-{hashlib.sha256(data).hexdigest()}.{extension}"
    (destination / filename).write_bytes(data)
    return filename


def read_plan(pattern, kind, prefix, count):
    category = ""
    entries = []
    for line in next(SOURCE.glob(pattern)).read_text(encoding="utf-8").splitlines():
        if line.startswith("## ") and re.search(r" — \d+", line):
            category = re.sub(r"^\w+\.\s+| — \d+.*$", "", line[3:])
        if re.match(rf"^\| {prefix}\d{{3}} \|", line):
            fields = [field.strip() for field in line.split("|")]
            entries.append(dict(id=fields[1].lower(), kind=kind, name=fields[2],
                                category=category, description=fields[3]))
    expected = [f"{prefix.lower()}{n:03}" for n in range(1, count + 1)]
    if [entry["id"] for entry in entries] != expected or not all(e["category"] for e in entries):
        raise ValueError(f"Incomplete {kind} plan")
    return entries


def art(name):
    return ImageOps.fit(Image.open(ROOT / f"public/art/{name}.webp").convert("RGB"), SIZE)


def filtered(name, filters):
    output = subprocess.run(
        [FFMPEG, "-v", "error", "-threads", "1", "-i", str(ROOT / f"public/art/{name}.webp"),
         "-filter_threads", "1", "-vf", f"scale={SIZE[0]}:{SIZE[1]}:force_original_aspect_ratio=increase,"
         f"crop={SIZE[0]}:{SIZE[1]},{filters}", "-frames:v", "1", "-pix_fmt", "rgb24",
         "-f", "rawvideo", "pipe:1"], capture_output=True, check=True,
    )
    return Image.frombytes("RGB", SIZE, output.stdout)


def transition_frame(a, b, operation, progress):
    if operation == "dissolve":
        return Image.blend(a, b, progress)
    if operation == "remove":
        return b if progress >= .5 else a
    mask = Image.new("L", SIZE)
    width, height = SIZE
    values = []
    for y in range(height):
        for x in range(width):
            u, v = x / width, y / height
            position = {
                "wipe": u, "wipe-left": 1-u, "wipe-down": v, "wipe-up": 1-v,
                "diagonal": (u+v)/2, "iris": math.hypot(2*u-1, 2*v-1)/math.sqrt(2),
                "box": max(abs(2*u-1), abs(2*v-1)), "barn": abs(2*u-1),
            }[operation]
            values.append(255 if progress > 0 and position <= progress else 0)
    mask.putdata(values)
    return Image.composite(b, a, mask)


def text_frame(base, recipe, progress):
    x, y = .5 + recipe.get("x", 0)/100, .5 + recipe["y"]/100
    size = recipe["size"] * SIZE[1] / 100
    alpha = 1
    motion = recipe.get("motion")
    if motion == "scale":
        size *= max(.1, progress)
    if motion == "slide":
        x -= (1-progress) * .7
    if motion in ("rise", "drop"):
        y += (1-progress) * (.18 if motion == "rise" else -.18)
        alpha = progress
    if motion == "roll":
        y += (.5-progress)*1.5
    plate = Image.blend(base, Image.new("RGB", SIZE, "#05141c"), .62)
    layer = Image.new("RGBA", SIZE)
    draw = ImageDraw.Draw(layer)
    font = ImageFont.truetype(FONT, max(1, round(size)))
    center = (SIZE[0]*x, SIZE[1]*y)
    sample = recipe["sample"]
    if recipe.get("box"):
        l, t, r, b = draw.multiline_textbbox(center, sample, font=font, anchor="mm", align="center")
        draw.rectangle((l-4, t-3, r+4, b+3), fill=(0, 0, 0, 184))
    draw.multiline_text(center, sample, font=font, fill=recipe["color"], anchor="mm", align="center",
                        stroke_width=1 if recipe.get("outline") else 0, stroke_fill="#000000")
    if alpha < 1:
        layer.putalpha(layer.getchannel("A").point(lambda p: round(p*alpha)))
    return Image.alpha_composite(plate.convert("RGBA"), layer).convert("RGB")


def animation_frame(base, recipe, progress):
    if recipe["enter"] and recipe["exit"]:
        amount = min(1, progress*4, (1-progress)*4)
    else:
        amount = progress if recipe["enter"] else 1-progress
    dark = Image.new("RGB", SIZE, "#070c11")
    if recipe["style"] == "fade":
        return Image.blend(dark, base, amount)
    size = tuple(round(d*(.6 + .4*amount)) for d in SIZE)
    dark.paste(base.resize(size, Image.Resampling.LANCZOS),
               tuple((d-s)//2 for d, s in zip(SIZE, size)))
    return dark


def build(destination):
    destination.mkdir(parents=True, exist_ok=True)
    recipes = json.loads((SOURCE / "recipes.json").read_text(encoding="utf-8"))
    plans = {
        "text": read_plan("200-*.md", "text", "X", 200),
        "effect": read_plan("500-EFFECTS-*.md", "effect", "E", 500),
        "transition": read_plan("500-TRANSITIONS-*.md", "transition", "T", 500),
        "animation": [], "filter": [],
    }
    names = {
        "chapter-card": "Chapter Card · Simple", "iris-open": "Iris Open", "center-wipe": "Center Wipe",
        "glow": "Soft Glow", "blur": "Lens Blur", "detail": "Detail", "warmth": "Heat",
        "cold": "Cold Shift", "wash": "Color Wash", "dark": "Low Light", "half-tone": "Soft Monochrome",
    }
    a, b, motion, photo = (art(name) for name in ("color", "photo", "motion", "coast"))
    atlases = {}
    for kind, definitions in recipes.items():
        index = {entry["id"]: entry for entry in plans[kind]}
        cols = min(COLUMNS, len(definitions))
        rows = math.ceil(len(definitions)/cols)
        frames = 4 if kind in ("animation", "transition", "text") else 1
        atlas = Image.new("RGB", (cols * frames * SIZE[0], rows * SIZE[1]), "#10171b")
        for tile, (key, record) in enumerate(definitions.items()):
            name, category = names.get(key), "Cutlane"
            if kind == "animation":
                name, category, style, enter, exit_ = record
                recipe = dict(duration=.65, style=style, enter=enter, exit=exit_)
                sample = [animation_frame(motion, recipe, progress) for progress in (0, .35, .75, 1)]
            elif kind == "transition":
                operation, duration = record
                recipe = dict(operation=operation, duration=duration)
                sample = [transition_frame(a, b, operation, progress) for progress in (0, .3, .6, 1)]
            elif kind == "text":
                recipe = record
                sample = [text_frame(photo, recipe, progress) for progress in (0, .42, .72, 1)]
            else:
                if kind == "filter":
                    name, category, filters = record
                    operation = key
                else:
                    operation, filters = record
                recipe = dict(operation=operation, duration=4)
                sample = [filtered("color", filters)]
            if key not in index:
                if not name:
                    raise ValueError(f"Unknown preset {kind}/{key}")
                index[key] = dict(id=key, kind=kind, name=name, category=category)
                plans[kind].append(index[key])
            index[key]["tile"] = tile
            index[key]["package"] = release_asset(destination, "recipe", "json", json_bytes(recipe))
            # Fade In and Fade Out are clip animations in the source transition plan.
            if kind == "animation" and key in ("t023", "t024"):
                entry = next(entry for entry in plans["transition"] if entry["id"] == key)
                index[key]["description"] = entry["description"]
                plans["transition"].remove(entry)
            for frame, image in enumerate(sample):
                atlas.paste(image, (((tile % cols) * frames + frame)*SIZE[0], (tile//cols)*SIZE[1]))
        data = BytesIO()
        atlas.save(data, format="WEBP", quality=83, method=6)
        atlases[kind] = dict(file=release_asset(destination, "atlas", "webp", data.getvalue()),
                             columns=cols, rows=rows, frames=frames)
    entries = [item for group in plans.values() for item in group]
    (destination / "catalog.json").write_bytes(json_bytes(dict(version=2, entries=entries, atlases=atlases)))
    print(f"{sum('package' in e for e in entries)} downloadable presets, {len(entries)} catalog entries")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    build(parser.parse_args().destination)
