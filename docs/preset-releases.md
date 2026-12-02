# Cutlane preset release

Cutlane 0.9.2 uses the public `presets-v3` release. The complete library uses `presets-v4` for the catalog and one release per preset type for its recipe bundles and WebP assets. Cutlane refreshes `catalog.json` on launch and when users click the refresh button. The library loads preview sheets as cards scroll into view. A preset’s download button requests the byte range for its JSON recipe.

The catalog includes the three source plans in [preset-packs/v2](../preset-packs/v2). Each library shows presets with downloadable recipes. The source plans track the complete scope separately. Fade In and Fade Out are in the Animations tab.

To generate development assets locally, install FFmpeg, Pillow and the DejaVu fonts, then run `python scripts/build-presets.py preset-release`. Run `python scripts/preset_sources.py` to check coverage of the exact IDs in the three plans. The Windows workflow starts the installer build after all 1,200 requested IDs have recipes. It publishes the installer after the complete catalog and its assets are available.

The builder groups recipes into small bundles and hashes each recipe and preview sheet. The workflow uploads the assets before updating the catalog so a previous catalog can keep using its original assets. Cutlane checks the hash before reading a new recipe or preview and uses cached downloads offline.
