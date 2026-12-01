# Cutlane preset release

The public `presets-v2` GitHub release provides the live catalog. Cutlane refreshes `catalog.json` on launch and when users click the refresh button. Each category uses a WebP preview sheet generated for the release. A preset’s download button retrieves its individual JSON recipe. Runtime assets are published separately from the Windows installer.

The catalog includes the three source plans in [preset-packs/v2](../preset-packs/v2). Each library searches and displays its full catalog by default, with downloadable recipes above its planned entries. Turn on **Available only** to hide planned entries. Fade In and Fade Out are in the Animations tab.

To generate the release files locally, install FFmpeg, Pillow and the DejaVu fonts, then run `python scripts/build-presets.py preset-release`. Edit `preset-packs/v2/recipes.json` to add or update supported presets. The builder validates plan IDs and creates SHA-256-addressed recipe and preview filenames. The publish workflow uploads these files before updating the catalog, so a previous catalog can keep using its original assets. Cutlane checks the hash before reading a new recipe or preview and uses cached downloads offline.
