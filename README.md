# Cutlane

This is the first implementation slice of the Windows video editor. The Tauri shell positions a native child HWND inside the viewer. A C++ worker renders an animated test pattern to a D3D11 swap chain. Rust and TypeScript exchange viewport bounds, playback controls and diagnostics only.

The first test uses a generated pattern to isolate window hosting from media decode. Full editor layout, FFmpeg decoding, audio, timeline, workspaces and export are later slices. The production GUI follows the approved mockup with original project branding.

## Download a Windows x64 test build

Open the latest successful [Build Windows preview run](https://github.com/motionedits246-max/Cutlane/actions/workflows/build-windows.yml). Download **Cutlane-Windows-x64-Setup** for the NSIS installer or **Cutlane-Windows-x64-EXE** for the standalone executable, then extract the downloaded artifact ZIP. The standalone executable requires the WebView2 runtime to be installed.

To force the WARP renderer in the standalone build, run this from its extracted directory:

```powershell
$env:EDITOR_FORCE_WARP = '1'
.\cutlane.exe
Remove-Item Env:EDITOR_FORCE_WARP
```

## Build from source on Windows

Install 64-bit Node.js 22.12 or later, current stable Rust with the x86_64 MSVC toolchain, Visual Studio Build Tools with Desktop development with C++ and a current Windows SDK, plus the Microsoft Edge WebView2 runtime. [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/)

From the repository root in Windows PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Start-Preview.ps1
```

Then close the app and start the forced software renderer:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Start-Preview.ps1 -Software
```

The first run downloads build dependencies. The app itself renders the test pattern locally.

## Verification status

The TypeScript/Vite production build passed. The Rust/Tauri app passed a Windows x64 GNU-target cross-check, and the C++ presenter compiled and linked for Windows x64. Browser checks used a simulated native bridge for play/pause, hide/show, resize and 125% coordinate mapping. The MSVC build and hardware/WebView2 runtime checks require a Windows session.

## Record these Windows checks

| Check | Expected behavior |
| --- | --- |
| Renderer selection | Diagnostics show D3D11 hardware on the integrated GPU or D3D11 WARP when forced. |
| Presentation | The sweep animates and the present count rises. The reported call time measures CPU time in Present, including any wait. Use PresentMon later for frame pacing and display latency. |
| Window bounds | The native surface stays within the viewer tile while resizing and maximizing. It leaves the controls visible. |
| Mixed DPI | Move the window between 100%, 125% or 150% monitors. Check for gaps or overlap at each edge. |
| Focus | Click the sweep and press Space. It pauses. Use the mouse to return to a WebView button and check that the UI control still works. |
| Hide and restore | Hide and show the surface, then minimize and restore the app. The panel shows its placeholder when hidden. |
| Failure detail | Record any displayed HRESULT together with Windows version, GPU and driver. |

If the surface is blank while the present counter rises, or covers the web controls, capture a screenshot along with the diagnostics. That indicates the HWND/WebView2 composition path needs another look on that machine. The planned second hosting path uses separately bounded WebView surfaces.

Next implementation slice after this Windows check has passed: decode and play a local MP4 through FFmpeg in C++, then compare hardware and software paths against the native-present baseline. Keep video frames in native memory and measure decode, conversion and present separately.
