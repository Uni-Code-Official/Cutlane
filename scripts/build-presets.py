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
         f"crop={SIZE[0]}:{SIZE[1]},{filters}", "-frames:v", "1", "-threads", "1", "-pix_fmt", "rgb24",
         "-f", "rawvideo", "pipe:1"], capture_output=True,
    )
    if output.returncode:
        raise ValueError(f"Cannot preview {filters}: {output.stderr.decode(errors='replace')}")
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


def ease(p):
    return p * p * (3 - 2 * p)


def mask_rank(shape, n, u, v):
    x, y = 2 * u - 1, 2 * v - 1
    r = math.hypot(x, y)
    if shape == "angle": return (u + v*n)/(1+n)
    if shape == "clock": return (math.atan2(x,-y)/(2*math.pi)) % 1
    if shape == "radial": return r/math.sqrt(2)
    if shape == "slats": return (v*n)%1
    if shape == "slats-vertical": return (u*n)%1
    if shape == "check": return ((math.floor(u*n)+math.floor(v*n))%2+(v*n)%1)/2
    if shape == "grid": return (math.floor(u*n)+math.floor(v*n)+(u*n)%1)/(2*n-1)
    if shape == "noise":
        i, j = math.floor(u*n), math.floor(v*n)
        return (i*73+j*151+i*j*61)%251/250
    if shape == "star": return r/(1.3+.36*math.cos(n*math.atan2(x,-y)))
    if shape == "heart":
        theta = math.atan2(-y,x)
        return r/(.98+.32*math.sin(theta)+.23*math.cos(2*theta))
    if shape == "torn": return (u+n*(1+.64*math.sin(v*57)+.36*math.sin(v*219)))/(1+2*n)
    if shape == "shred": return (v+.155*(math.floor(u*n)%3))/1.31
    if shape == "split": return abs(x)
    if shape == "center-y": return abs(y)
    if shape == "edge": return 1-min(abs(x),abs(y))
    if shape == "polygon":
        sector = 2*math.pi/n
        return r*math.cos((math.atan2(y,x)+sector/2)%sector-sector/2)/math.sqrt(2)
    if shape == "dots": return math.hypot(2*((u*n)%1)-1,2*((v*n)%1)-1)/math.sqrt(2)
    raise ValueError(f"Unknown cut shape {shape}")


def cut_preview(a, b, cut, p):
    if p <= 0: return a
    if p >= 1: return b
    mode = cut["mode"]
    if mode == "dip":
        field = Image.new("RGB", SIZE, "#" + cut["color"])
        midpoint = (1-cut["hold"])/2
        if p < midpoint: return Image.blend(a,field,p/midpoint)
        return Image.blend(field,b,max(0,(p+midpoint-1)/midpoint))
    if mode == "blend":
        return Image.blend(a,b,ease(p) if cut["curve"] == "smooth" else p)
    if mode == "slide":
        p = ease(p) if cut["smooth"] else p
        dx, dy = cut["x"] * SIZE[0], cut["y"] * SIZE[1]
        plate = Image.new("RGB", SIZE)
        plate.paste(a,(round(-dx*p),round(-dy*p)) if cut["push"] else (0,0))
        plate.paste(b,(round(dx*(1-p)),round(dy*(1-p))))
        return plate
    if mode != "mask":
        raise ValueError(f"Unknown cut mode {mode}")
    w,h = SIZE
    matte = Image.new("L", SIZE)
    soft = cut["soft"]
    values = [mask_rank(cut["shape"],cut["amount"],i/w,j/h) for j in range(h) for i in range(w)]
    matte.putdata([round(255*max(0,min(1,(p*(1+soft)-val)/soft))) if soft else 255*int(val<=p) for val in values])
    return Image.composite(b,a,matte)


def title_pose(recipe, progress):
    values = dict(x=recipe.get("x",0),y=recipe["y"],scale=100,rotation=0,opacity=100)
    keys = recipe.get("keys", [])
    if not keys: return values
    time = progress * (keys[-1]["at"] or .01)
    for field, initial in values.items():
        previous_time, previous = 0, initial
        for key in (key for key in keys if field in key):
            end, target = key["at"], key[field]
            if end > time:
                previous += (target-previous) * ease((time-previous_time)/(end-previous_time))
                break
            previous_time, previous = end, target
        values[field] = previous
    return values


def text_frame(base, recipe, progress):
    pose = title_pose(recipe, progress)
    visual = recipe.get("visual", {})
    x, y = .5 + pose["x"]/100, .5 + pose["y"]/100
    size = recipe["size"] * SIZE[1] * pose["scale"] / 10000
    alpha = pose["opacity"]/100
    motion = recipe.get("motion")
    if motion == "scale":
        size *= max(.1, progress)
    if motion == "slide":
        x -= (1-progress) * .7
    if motion in ("rise", "drop"):
        y += (1-progress) * (.18 if motion == "rise" else -.18)
        alpha = progress
    if visual.get("scrollPeriod"):
        x += 1.1 - 2.2 * progress
    if motion == "roll":
        y += (.5-progress)*1.5
    plate = Image.new("RGB", SIZE, visual["plate"]) if visual.get("plate") else Image.blend(base, Image.new("RGB", SIZE, "#05141c"), .62)
    layer = Image.new("RGBA", SIZE)
    draw = ImageDraw.Draw(layer)
    font_path = str(Path(FONT).with_name("DejaVuSansMono-Bold.ttf")) if visual.get("font") == "mono" else FONT
    font = ImageFont.truetype(font_path, max(1, round(size)))
    center = (SIZE[0]*x, SIZE[1]*y)
    sample = recipe["sample"]
    counter = visual.get("count")
    if counter == "timestamp":
        sample = f"00:00:{int(progress * recipe['duration']):02}"
    elif counter == "countdown":
        sample = str(max(0, int(sample)-int(progress * recipe["duration"])))
    elif counter == "counter":
        sample = str(round(int(sample) * min(1, progress*recipe["duration"]/1.2)))
    reveal = visual.get("reveal")
    if reveal:
        parts = sample.splitlines(keepends=True) if reveal == "lines" else re.findall(r"\S+\s*|\s+",sample) if reveal == "words" else list(sample)
        count = int(len(parts)*progress)
        sample = "".join(parts[:len(parts)-count if reveal == "erase" else count])
        center = (SIZE[0]*(x-.3), center[1])
    anchor = "lm" if reveal else "mm"
    if recipe.get("box") and sample:
        l,t,r,b = draw.multiline_textbbox(center,sample,font=font,anchor=anchor,align="center")
        draw.rectangle((l-4,t-3,r+4,b+3),fill=visual.get("boxColor",(0,0,0,184)))
    style = visual.get("style")
    fill = recipe["color"]
    if style in ("shadow", "extrude", "sticker"):
        depth = 4 if style == "extrude" else 2
        for step in range(depth,0,-1):
            draw.multiline_text((center[0]+step,center[1]+step),sample,font=font,fill="#352831",anchor=anchor)
    elif style == "rgb":
        for dx,color in [(-2,"#ff3355"),(2,"#16ecec")]:
            draw.multiline_text((center[0]+dx,center[1]),sample,font=font,fill=color,anchor=anchor)
    stroke = int(bool(recipe.get("outline") or style in ("stroke","sticker","neon","glow")))
    outline = "#ffffff" if style == "sticker" else fill if style in ("stroke", "neon", "glow") else "#000000"
    if style == "stroke":
        rgb = Image.new("RGB",(1,1),fill).getpixel((0,0))
        fill = (*rgb,0)
    if visual.get("layout") == "headline" and "\n" in sample:
        headline, detail = sample.split("\n",1)
        draw.multiline_text((center[0],center[1]-.29*size), headline, font=font, fill=fill, anchor=anchor, align="center", stroke_width=stroke, stroke_fill=outline)
        smaller=ImageFont.truetype(font_path,max(1,round(size*.55)))
        draw.multiline_text((center[0],center[1]+.49*size),detail,font=smaller,fill=fill,anchor=anchor,align="center")
    else:
        draw.multiline_text(center,sample,font=font,fill=fill,anchor=anchor,align="center",stroke_width=stroke,stroke_fill=outline)
    if pose["rotation"]:
        layer=layer.rotate(-pose["rotation"],resample=Image.Resampling.BICUBIC,center=center)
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
    cut_specs=json.loads((ROOT / "src/preset-cuts.json").read_text(encoding="utf-8"))
    title_specs=json.loads((SOURCE / "text-recipes.json").read_text(encoding="utf-8"))
    for key, definition in cut_specs.items():
        if key in recipes["transition"]:
            raise ValueError(f"Duplicate compiled transition: {key}")
        recipes["transition"][key] = [key, definition["duration"]]
    visual_fields = ("style","layout","align","font","plate","boxColor","reveal","revealTime","count","scrollPeriod")
    for key, definition in title_specs.items():
        if key in recipes["text"]:
            raise ValueError(f"Duplicate compiled title: {key}")
        visual = {field: definition.pop(field) for field in visual_fields if field in definition}
        recipes["text"][key] = {**definition, "visual": visual} if visual else definition
    effect_specs = json.loads((ROOT / "src/preset-effects.json").read_text(encoding="utf-8"))
    for key, definition in effect_specs.items():
        if key in recipes["effect"]:
            raise ValueError(f"Duplicate compiled effect: {key}")
        recipes["effect"][key] = [key, ",".join(
            f"{filter_spec}{':' if '=' in filter_spec else '='}enable='gte(t,0)'"
            for filter_spec in definition["filters"]
        )]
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
                spec = cut_specs.get(operation)
                sample = [
                    cut_preview(a, b, spec, progress) if spec else transition_frame(a, b, operation, progress)
                    for progress in (0, .3, .6, 1)
                ]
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
