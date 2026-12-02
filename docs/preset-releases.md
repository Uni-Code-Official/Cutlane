# Cutlane preset release

Cutlane 0.9.2 uses the public `presets-v3` release. The complete library uses `presets-v4` for the catalog and one release per preset type for its recipe bundles and WebP assets. Cutlane refreshes `catalog.json` on launch and when users click the refresh button. The library loads preview sheets as cards scroll into view. A preset’s download button requests the byte range for its JSON recipe.

The catalog source is in [preset-packs/v2](../preset-packs/v2). The 100-style document uses `ta001` through `ta100` in the catalog so its `T001` through `T100` IDs remain distinct from transition IDs. Search by document ID in the Text tab. Click a downloaded text animation with a text clip selected to apply it to that clip. The Motion inspector has its controls. Each library shows presets with downloadable recipes.

To generate development assets locally, install FFmpeg, Pillow, Chrome or Chromium, and the DejaVu fonts. Run `npm ci` and then `python scripts/build-presets.py preset-release`. Set `CUTLANE_CHROME` if your browser executable is outside PATH.

Run `python scripts/preset_sources.py` to check the original 1,200 IDs and the 100 document styles. The Windows workflow builds the installer once both sets have recipes. It publishes the installer after the complete catalog and its assets are available.

Caption animations use word timings from Auto Captions. Captions without those timings use evenly spaced words. Beat-based animations use detected audio peaks, with a tempo control for projects without beat data. Canvas animations use the same renderer in preview, export, and the downloadable preset cards.

The builder groups recipes into small bundles and hashes each recipe and preview sheet. The workflow uploads the assets before updating the catalog so a previous catalog can keep using its original assets. Cutlane checks the hash before reading a new recipe or preview and uses cached downloads offline.
