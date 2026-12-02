# Cutline — 100 Effect Styles

*What each effect looks like while it plays, what it costs the PC and what the user can tune · E001–E100 · December 2026*

## How to read this library

This library defines 100 effect styles: looks and visual treatments that change how the picture appears while it plays. Moves live in the animation library and text motion in the text library. Every entry says what you see, whether it is static, animated or audio-reactive, and what it costs the PC.

- **Entry format:** ID, name, what plays, behavior, cost, then extra sliders.
- **Shared sliders on every effect:** Intensity, Mix (blend with the original), Animate speed (where animated), Randomize (seed), Blend mode and Mask (whole frame, a drawn region or the tracked subject, F286).
- **Behavior words:** static looks the same every frame; animated moves on its own; audio-reactive follows beat markers or loudness (F132).
- **Cost tags:** L is one cheap pass; M is a few passes; H is heavy (many passes, particles or AI depth). Weak PCs get a half-resolution preview and a warning on H effects, and heavy ones can be baked into the render cache (F212, F217).
- **AI inputs:** effects marked “needs depth,” “needs subject mask” or “needs tracking” use an optional model; without it they fall back to a simpler version or stay disabled.
- **Recommended stack order:** color and tone first, then distortion, blur, retro and film, light, overlays and particles, with frame effects last.
- **Same in preview and export:** random elements use a fixed seed, so every frame matches.

## 1 · Glitch and digital effects (E001–E012)

- **E001 · RGB Split** — Red, green and blue channels shift apart horizontally by up to 8 px and pulse back into alignment on each beat. Audio-reactive. Cost L. Sliders: Offset, Angle.
- **E002 · Chromatic Aberration** — Color fringing grows toward the edges of the frame like a cheap lens. Static. Cost L. Sliders: Edge strength.
- **E003 · Pixel Sort** — Bright pixels streak into vertical bands sorted by brightness, drifting slowly. Animated. Cost M. Sliders: Threshold, Direction.
- **E004 · Datamosh Bloom** — During motion, previous frames smear along the motion vectors as if the video data were corrupted; it resets at every cut. Animated. Cost M. Sliders: Smear length.
- **E005 · Scanline Tear** — Two to four horizontal bands shift sideways by up to 30 px and flicker every 3–6 frames. Animated. Cost L. Sliders: Band count, Shift.
- **E006 · Noise Burst** — Blocks of colored noise flash for 1–2 frames, one to three times per second. Animated. Cost L. Sliders: Rate, Block size.
- **E007 · Block Corruption** — 16 × 16 macroblock patches freeze, stretch or turn the wrong color for 3–5 frames at random spots. Animated. Cost M. Sliders: Patch size, Rate.
- **E008 · Stutter Echo** — On each beat, the previous two frames replay in a stutter before the video continues. Audio-reactive. Cost M. Sliders: Echo frames.
- **E009 · 3D Depth Tear** — Using a depth map, foreground and background split apart and jitter in depth with RGB fringing, in bursts of 6–10 frames. Animated. Cost H (needs depth). Sliders: Depth offset, Burst rate.
- **E010 · TV Static** — Snow noise overlay with an occasional vertical-sync roll. Animated. Cost L. Sliders: Opacity, Roll rate.
- **E011 · Hue Flicker** — Hue jumps ±90° in random 2-frame bursts. Animated. Cost L. Sliders: Range, Rate.
- **E012 · Glitch Mirror** — Random rectangles flip or mirror for 2–4 frames, then revert. Animated. Cost L. Sliders: Count, Size.

## 2 · Retro and film effects (E013–E024)

- **E013 · VHS** — Soft picture, color bleed, a rolling tracking band, tape noise and an optional date stamp. Animated. Cost M. Sliders: Wear, Tracking.
- **E014 · 90s Camcorder** — Slight overexposure, handheld wobble, a blinking REC dot and a running timestamp in a 4:3 frame. Animated. Cost M. Sliders: Timestamp, Wobble.
- **E015 · Super 8** — Warm, grainy image with gate weave, rare frame jitter and light leaks at the edges. Animated. Cost M. Sliders: Grain, Leaks.
- **E016 · 16mm Film** — Organic grain, slight halation around highlights, a gentle vignette and subtle weave. Animated. Cost M. Sliders: Grain size, Halation.
- **E017 · Silent Film** — Black and white with flicker, dust and scratches and a jerky 12 fps feel. Animated. Cost M. Sliders: Flicker, Frame rate.
- **E018 · Reel-Change Burn** — Orange-yellow burn flashes sweep in from the frame edges every 4–8 s, like a worn reel. Animated. Cost M. Sliders: Interval.
- **E019 · CRT Monitor** — Scanlines, phosphor glow, slight barrel curvature and a faint flicker. Animated. Cost M. Sliders: Scanline size, Curvature.
- **E020 · Early Digicam** — A 2000s compact-camera look: over-sharpened, blown highlights, flash-lit faces, a 4:3 crop and a date stamp. Static. Cost L. Sliders: Sharpness, Date stamp.
- **E021 · Polaroid Develop** — A white border with a slight tilt; the image develops from washed-out to full color over 2 s. Animated once. Cost L. Sliders: Develop time, Tilt.
- **E022 · Aged Photo** — Sepia tone, vignette, paper texture and creases. Static. Cost M. Sliders: Age.
- **E023 · 70s Fade** — Warm film fade with lifted blacks, soft bloom and light grain. Static. Cost L. Sliders: Fade.
- **E024 · Y2K Gloss** — Pastel pink-blue tint, glossy bloom and twinkling star sparkles on highlights. Animated. Cost M. Sliders: Sparkle amount.

## 3 · Lens and light effects (E025–E036)

- **E025 · Lens Flare Sweep** — A flare with colored ghost reflections crosses the frame over 1.5 s. Animated once. Cost M. Sliders: Path, Color.
- **E026 · Anamorphic Streak** — Horizontal blue streaks extend from bright highlights. Static. Cost M. Sliders: Length, Tint.
- **E027 · Bloom** — Highlights glow outward. Static. Cost M. Sliders: Threshold, Radius.
- **E028 · Dream Glow** — A blurred copy is screen-blended over the whole image for an ethereal feel. Static. Cost M. Sliders: Blur, Mix.
- **E029 · God Rays** — Volumetric beams radiate from a light source with a gentle shimmer. Animated. Cost H. Sliders: Source position, Length.
- **E030 · Light Leaks** — Warm color leaks drift in from the edges and fade out on a 4 s loop. Animated. Cost M. Sliders: Color, Speed.
- **E031 · Prism Refraction** — Rainbow prism copies appear at the edges and drift slowly. Animated. Cost M. Sliders: Offset.
- **E032 · Bokeh Lights** — Out-of-focus light discs drift across the frame. Animated. Cost M. Sliders: Size, Density.
- **E033 · Sun Glare** — Bright glare with a hazy veil and slight pulsing. Animated. Cost M. Sliders: Position, Haze.
- **E034 · Shine Sweep** — A diagonal white sheen crosses the picture once or every 3 s. Animated. Cost L. Sliders: Angle, Interval.
- **E035 · Beat Strobe** — White flashes on each beat; defaults are capped for photosensitivity. Audio-reactive. Cost L. Sliders: Flash color, Rate cap.
- **E036 · Moving Spotlight** — Dark surroundings with a round spotlight that follows a path or a tracked subject. Animated. Cost M. Sliders: Size, Softness.

## 4 · Distortion and warp effects (E037–E046)

- **E037 · Fisheye** — Barrel distortion that bulges the center toward the viewer. Static. Cost L. Sliders: Amount.
- **E038 · Water Ripple** — Concentric waves spread from a point and decay over 2 s. Animated once. Cost M. Sliders: Origin, Wave count.
- **E039 · Wave Warp** — A sine-wave distortion rolls vertically through the picture. Animated. Cost L. Sliders: Wavelength, Speed.
- **E040 · Bulge-Pinch** — A lens-like bulge or pinch at a chosen point that can be animated in and out. Animated. Cost L. Sliders: Radius, Direction.
- **E041 · Swirl** — A vortex twists the picture around its center. Animated. Cost L. Sliders: Angle.
- **E042 · Liquid Flow** — Noise-driven warping makes the image flow like water. Animated. Cost M. Sliders: Scale, Speed.
- **E043 · Heat Haze** — A subtle rising shimmer refracts the image. Animated. Cost M. Sliders: Strength.
- **E044 · Kaleidoscope** — Mirrored wedge segments (6–12) rotate slowly. Animated. Cost M. Sliders: Segments.
- **E045 · Mirror Split** — The picture mirrors along a center line, horizontal or vertical. Static. Cost L. Sliders: Axis, Offset.
- **E046 · Tile Mirror** — The picture tiles 2 × 2 or 3 × 3 with alternating flips. Static. Cost L. Sliders: Grid size.

## 5 · Blur and focus effects (E047–E054)

- **E047 · Beat Blur** — Gaussian blur pulses from 0 to 12 px on each beat and eases back. Audio-reactive. Cost M. Sliders: Max blur.
- **E048 · Radial Zoom Blur** — Streaks radiate from a center point, as if zooming. Static or animated. Cost M. Sliders: Center, Length.
- **E049 · Motion Trail Blur** — Directional blur follows movement in the frame. Animated. Cost M. Sliders: Shutter angle.
- **E050 · Tilt-Shift** — Top and bottom bands blur and saturation rises for a miniature look. Static. Cost M. Sliders: Band size.
- **E051 · Portrait Depth Blur** — Depth separates the subject from the background and blurs the background. Static. Cost H (needs depth). Sliders: Blur size, Focus depth.
- **E052 · Echo Trails** — Six fading ghost copies trail behind moving subjects. Animated. Cost M. Sliders: Copies, Decay.
- **E053 · Soft Diffusion** — Gentle diffusion like a glass filter lifts blacks and softens highlights. Static. Cost M. Sliders: Diffusion.
- **E054 · Rack Focus** — Focus pulls from background to foreground over 1 s using depth. Animated once. Cost H (needs depth). Sliders: Start depth, End depth.

## 6 · Stylize and art effects (E055–E066)

- **E055 · Cartoon** — Flat color regions with bold outlines. Static. Cost M. Sliders: Outline weight, Color levels.
- **E056 · Comic Halftone** — Dot patterns and ink outlines like a printed comic. Static. Cost M. Sliders: Dot size.
- **E057 · Pencil Sketch** — A graphite line drawing on paper texture. Static. Cost M. Sliders: Line weight.
- **E058 · Oil Paint** — Brush strokes smooth fine detail into painted shapes. Static. Cost H. Sliders: Brush size.
- **E059 · Watercolor** — Soft color washes with bleeding edges and paper grain. Static. Cost H. Sliders: Wetness.
- **E060 · Pixel Art** — Pixelates to a 64 × 36 grid with a 16-color palette. Static. Cost L. Sliders: Grid size, Palette.
- **E061 · ASCII** — Replaces the picture with a grid of characters mapped to brightness. Static. Cost M. Sliders: Character size, Color.
- **E062 · Mosaic** — Tiles of averaged color. Static. Cost L. Sliders: Tile size.
- **E063 · Neon Outline** — Edge detection draws glowing colored lines on black. Static. Cost M. Sliders: Line color.
- **E064 · Posterize Pop** — Four tone levels with a bold palette swap. Static. Cost L. Sliders: Levels, Palette.
- **E065 · Risograph** — A two-ink print look with slight misregistration and grain. Static. Cost M. Sliders: Ink colors, Misregistration.
- **E066 · Cutout Collage** — The subject gets a thick white paper-cut outline and drop shadow, and its edges wobble at 8–12 fps like stop-motion over a paper-grain background. Animated. Cost H (needs subject mask). Sliders: Outline width, Wobble rate.

## 7 · Color and tone effects (E067–E076)

- **E067 · Duotone** — Maps shadows and highlights to two chosen colors. Static. Cost L. Sliders: Shadow color, Highlight color.
- **E068 · Color Pop** — Keeps one hue range in color and turns the rest black and white. Static. Cost L. Sliders: Hue, Range.
- **E069 · Invert Flash** — A negative image for 2 frames on each hit. Audio-reactive. Cost L. Sliders: Hit source.
- **E070 · Infrared** — False color with white foliage and a purple sky. Static. Cost L. Sliders: Channel mix.
- **E071 · Thermal Vision** — A heat-map palette (blue to red to white) by brightness. Static. Cost L. Sliders: Palette.
- **E072 · Sunset Gradient Map** — Brightness mapped onto an orange-to-purple gradient. Static. Cost L. Sliders: Gradient.
- **E073 · Noir** — Black and white with crushed blacks, strong contrast and grain. Static. Cost L. Sliders: Contrast, Grain.
- **E074 · Day-for-Night** — Darkens, tints blue and lowers saturation to fake a night scene. Static. Cost L. Sliders: Moonlight tint.
- **E075 · Cyberpunk Split-Tone** — Magenta in the highlights and cyan in the shadows with a soft glow. Static. Cost M. Sliders: Balance.
- **E076 · Beat-Drop Hue Shift** — Hue rotates 40° on each audio peak and eases back. Audio-reactive. Cost L. Sliders: Shift amount.

## 8 · Overlays and particles (E077–E090)

- **E077 · Dust and Scratches** — Film dust specks and hairs flicker across the picture. Animated. Cost L. Sliders: Amount.
- **E078 · Snowfall** — Flakes of varying size and depth fall with a wind sway. Animated. Cost M. Sliders: Density, Wind.
- **E079 · Rain on Lens** — Droplets and streaks slide down a glass surface and distort the picture. Animated. Cost H. Sliders: Drop size.
- **E080 · Confetti Burst** — Pieces explode from the bottom or center and fall with spin over about 2 s. Animated once. Cost M. Sliders: Colors, Count.
- **E081 · Sparkle Twinkle** — Star glints pop on highlights. Animated. Cost M. Sliders: Size, Density.
- **E082 · Fireflies** — Soft glowing dots drift with slow pulses. Animated. Cost M. Sliders: Count.
- **E083 · Smoke Drift** — Wisps of smoke float across the frame. Animated. Cost H. Sliders: Density, Direction.
- **E084 · Rising Embers** — Orange sparks rise and fade out. Animated. Cost M. Sliders: Count.
- **E085 · Floating Hearts** — Hearts rise with a gentle wobble and fade. Animated. Cost L. Sliders: Count, Colors.
- **E086 · Bubbles** — Translucent bubbles float up with highlights and slight refraction. Animated. Cost M. Sliders: Size range.
- **E087 · Lightning Flash** — Jagged bolts with a screen flash, followed after a short delay by a small camera shake. Animated. Cost M. Sliders: Frequency.
- **E088 · Falling Leaves** — Autumn leaves tumble down with rotation and sway. Animated. Cost M. Sliders: Leaf type.
- **E089 · Starfield Warp** — Stars stream outward from the center as if at hyperspeed. Animated. Cost M. Sliders: Speed.
- **E090 · Fireworks** — Rockets climb and burst into colored radial trails with falling sparks. Animated. Cost H. Sliders: Burst size.

## 9 · Cinematic and frame effects (E091–E095)

- **E091 · Cinematic Bars** — 2.39:1 letterbox bars slide in over 0.5 s. Animated once. Cost L. Sliders: Ratio.
- **E092 · Vignette Pulse** — Dark corners tighten on every beat and relax. Audio-reactive. Cost L. Sliders: Strength.
- **E093 · Viewfinder HUD** — A blinking REC dot, battery icon, focus brackets and a running timecode. Animated. Cost L. Sliders: Elements.
- **E094 · Film-Strip Frame** — Sprocket holes and edge numbers run down the sides, scrolling slowly. Animated. Cost L. Sliders: Speed.
- **E095 · Anime Speed Lines** — Radial speed lines streak from the center outward, flickering at 12 fps. Animated. Cost L. Sliders: Line count.

## 10 · Sci-fi and HUD effects (E096–E100)

- **E096 · Hologram** — Cyan tint, scanlines, flicker and slight horizontal jitter with an edge glow. Animated. Cost M. Sliders: Tint, Flicker.
- **E097 · Radar Sweep** — A rotating green beam with a fading trail and blips over the picture. Animated. Cost L. Sliders: Sweep speed.
- **E098 · Code Rain Overlay** — Green glyph columns fall over the image at adjustable density. Animated. Cost M. Sliders: Density, Color.
- **E099 · Shockwave Ring** — Expanding rings from a point with refractive distortion, lasting about 1 s. Animated once. Cost M. Sliders: Origin, Ring count.
- **E100 · Tracking Reticle** — Brackets and a crosshair lock onto a tracked subject with a label and data readouts. Animated. Cost M (needs tracking). Sliders: Label, Style.

## Build notes

- **Effect graph:** each effect is a shader graph with inputs for the source frame, an optional depth map or subject mask, audio features (beat, loudness) and a seed, and it outputs an image plus optional alpha.
- **Stacking:** follow the recommended order and show the effect cost meter (F217) as effects are added.
- **Masking and tracking:** every effect accepts a region or subject mask. Tracked effects (E036, E100) follow a tracker (F186).
- **Audio-reactive effects:** E001, E008, E035, E047, E069, E076 and E092 read beat markers (F132). Without audio they fall back to a steady tempo setting.
- **Flash safety:** E005, E006, E011, E012, E035, E069 and E087 can flash. Cap defaults at 3 flashes per second and run the photosensitivity check (F395).
- **Optional AI models:** E009, E051, E054 and E066 need depth or subject models (G). Offer a download and a non-AI fallback.
- **Parametric versus LUT looks:** color and tone effects are adjustable; fixed film looks belong in the Look library (F103).
- **Regression frames:** keep reference frames per effect so engine changes cannot silently change a look.

## Trend notes and sources

Analog nostalgia (grain, VHS, warm film), handmade cutout and collage looks, and audio-driven visuals are among the styles rising in 2026, while glitch and neon remain strong on short-form platforms.

- https://autoae.online/blog/motion-graphics-trends-2026
- https://www.opus.pro/blog/editing-aesthetics-dominating-short-form-2026
- https://pixflow.net/blog/?p=88365
