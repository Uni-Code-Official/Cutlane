# Cutlane

Cutlane is a local Windows video editor for smaller PCs. The workspace includes a media library, layered preview, Inspector and multitrack timeline.

## Windows builds

Open the latest successful [Build Windows editor run](https://github.com/motionedits246-max/Cutlane/actions/workflows/build-windows.yml). Download **Cutlane-Windows-x64-Setup** to install, or **Cutlane-Windows-x64-EXE** for the portable package. Extract all files and keep the `media-tools` folder beside the portable executable.

## Home and workspaces

Cutlane opens Home with shortcuts for creating and opening projects, tools, and a searchable Recent Projects grid. Select the recovery draft card in Recent Projects to restore it. The photo editor uses the active timeline for framing, masks, rotation and color. Save PNG renders the current frame from the active timeline. Motion title templates include scale and lower-third reveals.

Use **+** on the timeline tab strip to add an independent timeline. Double-click a compound clip to edit its contents. The **Compound clips** manager lists placements across the project and can rename or open them. MP4 and PNG export use the active timeline. Project files keep all timelines and share imported media and canvas settings.

Use **Ctrl+C**, **Ctrl+V**, **Ctrl+D** and **Ctrl+A** for timeline copy, paste, duplicate and select all. **Ctrl+G** creates a compound. The keyboard icon opens editable bindings. Use trackpad pinch or **Ctrl+wheel** over the timeline to zoom, and two-finger scrolling to pan. The **+** at the seam between adjacent clips opens the transition picker.

The **Color** workspace supports serial grades on individual visual clips and compounds. It includes lift, gamma and gain wheels and RGB values, exposure, contrast, temperature, tint, saturation, hue, linked and per-channel curves, a preview bypass and four source scopes. Scopes sample source media available to the viewer.

## Project, source and timeline tools

- Use **Ctrl+K** to find a command or preset. **Ctrl+F** searches the active timeline for clips, captions, effects and markers. **Ctrl+J** jumps to a timecode.
- Double-click media to open the Source viewer. Mark **In** and **Out**, then drag the range to the timeline or use **Edit at playhead** for a targeted insert or overwrite. **Shift+F** matches a selected timeline clip to its source frame. **Alt-drag** compatible media onto a clip to replace its source while keeping timeline timing and attributes.
- **Ctrl+B** splits selected clips and **Ctrl+Shift+B** splits all unlocked tracks. Use the clip context menu to detach audio or copy and paste attributes. Export can render selected clips. The command palette can copy a chapter list from markers.
- Open **Caption files** from the project menu to import or export SRT or WebVTT. Imports start at the active playhead and become editable caption clips.
- On Windows, use **Import media folder** for a folder and its subfolders. When sources go missing, select **Relink missing media from folder**. **Collect project with media** creates a movable folder with the project and media copies.

## Editing

Cutlane supports pointer-based asset drops on Windows. Drag between rows or onto the new-track area to make a layer. The highest visual track renders in front. Drop a Cross Dissolve or Wipe Right on the cut between two adjacent video or image clips. Drag an effect to create a timed layer that affects the tracks below it, or select a visual clip and click the effect to attach it to that clip. Drag a text preset onto a title track, type in the inspector and move the text directly in the viewer. The Ratio button beneath the viewer opens aspect presets, a resolution row and custom dimensions.

Select a clip for its properties. Press **Alt+K** or click a diamond to toggle keyframes. Use **Alt+Left / Alt+Right** to jump between them, **Q / W** to trim to the playhead, and **F** to fit the timeline. Double-click a track name to edit it. Use **Ctrl+click** to select multiple audio and visual clips, then right-click and choose **Create compound clip**. You can move, trim, split or break apart the compound on the timeline.

Select an image or video clip, then choose **Clip properties → Mask**. Pick a shape, drag anywhere inside it to move it, drag the diagonal handle to resize it, and use feather, expansion, opacity, inversion and mask combinations to refine the reveal. Press **Alt+Shift+K** to toggle a mask keyframe. Choose **Custom** to click out a polygon in the viewer. Close the shape and drag its corners to refine it. Masks and keyframes carry through to MP4 export.

Use **M** for a named timeline marker, **[ / ]** to jump between markers, or **I / O** to mark a range. Use the loop button to repeat it in preview. Select **Marked In / Out** in Export to render that section.

The [204-item feature matrix](docs/editor-feature-matrix.md) tracks what is available, partial, or open.

- **Import** a local video, image or audio file. Add it to the timeline with the plus button or drag it from the media bin to a matching track.
- Drag to move a clip, use its edges to trim, or press **Ctrl+B** to split at the playhead. **Snap**, **Ripple**, track lock, mute, visibility, and undo/redo are available.
- Add an editable title or caption, adjust framing, speed, color, opacity and volume, and add motion keys. Apply looks, stack effects and apply fades from the library.
- Create a 540p proxy for difficult footage. The viewer's Auto and Proxy modes use a proxy when one is available. Export uses original media.
- Save a **.cutlane** project to reopen it later. Source media stays in its current location. Recover the latest background draft from the project menu.
- **Export** builds a local MP4 and reports progress in Jobs. H.264 is preferred, with MPEG-4 Part 2 as the fallback if the installed tools cannot encode H.264.

## Background removal and presets

Select an image or video clip and open **Cutout**. **Remove background** downloads ONNX Runtime and the U²-Net compact model on first use, then creates a local transparent copy. Video progress appears in **Jobs**. The original source stays in the project and can be restored from the same panel. Cutout copies use at most 1920 pixels on the long edge and 30 FPS for video. Chroma key runs without the cutout download and supports a chosen color, tolerance, and edge softness.

The Text, Transitions, Animations, Effects, and Filters panels show preset previews. Click **Download** on a preset once to cache its recipe, then click or drag the preset to use it. Projects save the applied settings. The catalog is versioned under `preset-packs/`.

The compact cutout model is [U²-Net](https://github.com/xuebinqin/U-2-Net) by Qin et al. (Apache-2.0), using the [ONNX weights published by rembg](https://github.com/danielgatis/rembg/releases/tag/v0.0.0). The optional inference DLL is [Microsoft ONNX Runtime](https://github.com/microsoft/onnxruntime), version 1.22.0 (MIT).

## Build from source

Install the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/) and Node.js 22.12 or later. From the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Prepare-MediaTools.ps1
$env:CUTLANE_FFMPEG_DIR = (Resolve-Path .\media-tools).Path
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Start-Preview.ps1
```

Use GitHub Actions to create both the portable package and the NSIS installer. The workflow pins and verifies the separate Windows FFmpeg binaries and packages their notices.

## Implementation status

The editing viewer currently uses WebView2 video surfaces, with CSS preview approximations for the FFmpeg effects. The Rust host manages Windows file dialogs, project files and native media jobs. FFmpeg processes provide probing, waveform generation, proxies, compositing and export. The C++ D3D11 presenter from the viewport spike remains in `native/` for native playback integration. Automatic cutout runs in a separate CPU worker process.

An interactive Windows test is the qualification step for GPU performance, audio sync, WebView2 compatibility and the low-end PC targets. FFmpeg credits and corresponding source links are in each packaged `media-tools` directory. The filter-gallery photo is by [Felix Rottmann on Unsplash](https://unsplash.com/photos/a-small-village-nestled-in-a-mountain-valley-at-dusk-BaFoAsawNcI).

## Presets and plugins

- [Preset catalog and release workflow](docs/preset-releases.md)
- [Plugin authoring and permissions](docs/plugins.md)
