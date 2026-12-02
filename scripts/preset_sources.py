"""Read the preset source plans and find which requested recipes can be built."""
import argparse
import json
import os
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "preset-packs/v2"
ANIMATED_TRANSITIONS = {"t023", "t024"}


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



def load_sources():
    recipes = json.loads((SOURCE / "recipes.json").read_text(encoding="utf-8"))
    cut_specs = json.loads((ROOT / "src/preset-cuts.json").read_text(encoding="utf-8"))
    title_specs = json.loads((SOURCE / "text-recipes.json").read_text(encoding="utf-8"))
    for key, definition in cut_specs.items():
        if key in recipes["transition"]:
            raise ValueError(f"Duplicate compiled transition: {key}")
        recipes["transition"][key] = [key, definition["duration"]]
    visual_fields = ("style","layout","align","font","plate","boxColor","reveal","revealTime","count","scrollPeriod","mask","axis","blurIn")
    for key, definition in title_specs.items():
        if key in recipes["text"]:
            raise ValueError(f"Duplicate compiled title: {key}")
        visual = {field: definition.pop(field) for field in visual_fields if field in definition}
        recipes["text"][key] = {**definition, "visual": visual} if visual else definition
    effect_specs = json.loads((ROOT / "src/preset-effects.json").read_text(encoding="utf-8"))
    for key, definition in effect_specs.items():
        if key in recipes["effect"]:
            raise ValueError(f"Duplicate compiled effect: {key}")
        parts = [f"{filter_spec}{':' if '=' in filter_spec else '='}enable='gte(t,0)'"
                 for filter_spec in definition["filters"]]
        chain = ",".join(parts)
        for index, glow in enumerate(definition.get("glow", [])):
            name = f"glow{index}"
            branch = ",".join(glow["filters"])
            split = f"format=gbrap,split=2[{name}_base][{name}_copy]"
            pass_line = f"[{name}_copy]{branch},format=gbrap[{name}_light]"
            blend = (f"[{name}_base][{name}_light]blend=c0_mode=screen:c1_mode=screen:c2_mode=screen:"
                     f"c0_opacity={glow['opacity']}:c1_opacity={glow['opacity']}:"
                     f"c2_opacity={glow['opacity']}:c3_expr='A'")
            stage = ";".join([split, pass_line, blend])
            chain = f"{chain},{stage}" if chain else stage
        recipes["effect"][key] = [key, chain]
    plans = {
        "text": read_plan("200-*.md", "text", "X", 200),
        "effect": read_plan("500-EFFECTS-*.md", "effect", "E", 500),
        "transition": read_plan("500-TRANSITIONS-*.md", "transition", "T", 500),
        "animation": [], "filter": [],
    }
    return recipes, cut_specs, plans


def missing_presets(recipes, plans):
    return {
        kind: [
            entry["id"] for entry in plans[kind]
            if entry["id"] not in recipes[kind]
            and not (kind == "transition" and entry["id"] in ANIMATED_TRANSITIONS
                     and entry["id"] in recipes["animation"])
        ]
        for kind in ("text", "effect", "transition")
    }


def assert_complete(recipes, plans):
    missing = missing_presets(recipes, plans)
    total = sum(map(len, missing.values()))
    if total:
        detail = ", ".join(f"{kind}: {len(ids)}" for kind, ids in missing.items())
        raise ValueError(f"The complete preset release needs {total} more recipes ({detail}).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--github-output", action="store_true", help="Report readiness to GitHub Actions.")
    args = parser.parse_args()
    recipes, _, plans = load_sources()
    try:
        assert_complete(recipes, plans)
    except ValueError as error:
        print(error, file=sys.stderr)
        complete = False
    else:
        print("All 1,200 requested preset IDs have a recipe.")
        complete = True
    if args.github_output:
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print(f"complete={str(complete).lower()}", file=output)
    else:
        raise SystemExit(0 if complete else 1)
