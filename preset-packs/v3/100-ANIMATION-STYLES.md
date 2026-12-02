# Cutline — 100 Animation Styles

*What each animation plays, how long it runs and what the user can tune · A001–A100 · December 2026*

## How to read this library

This library defines 100 ready-made animation styles for clips, images, shapes, stickers and overlays. Text has its own library. Every entry says exactly what plays on screen, so it can be built as a preset and checked in a demo.

- **Entry format:** ID, name, what plays, then the default length and easing, then any extra sliders.
- **Timing:** defaults assume 30 fps. Lengths are in seconds, scale with the project frame rate and can snap to beat markers.
- **Shared sliders on every style:** Strength, Speed, Delay, Ease override and Randomize (seed). Entries list only the extras.
- **Easing words:** ease-out starts fast and settles; ease-in starts slow and speeds up; ease-in-out is slow at both ends; ease-out-back overshoots and returns; spring and elastic oscillate and fade; bounce hits and rebounds; stepped jumps between frames; linear is constant speed.
- **Cost:** transform-only styles are cheap. 3D, glitch, blur and transition styles use shader passes, so each has a simplified fallback on weak PCs (flat 2D version, no blur or fewer slices).
- **Same in preview and export:** random elements use a fixed seed, so every frame matches.

## 1 · Entrance animations (A001–A012)

- **A001 · Pop-In** — Scales from 0% to 110% in 5 frames, then settles to 100%. Default 0.4 s, ease-out-back. Sliders: Overshoot.
- **A002 · Slide-In** — Slides in from off-screen (left, right, top or bottom) and decelerates to rest with light motion blur. Default 0.5 s, ease-out. Sliders: Direction, Distance.
- **A003 · Fade-Up** — Fades from 0% to 100% while rising 40 px into place. Default 0.6 s, ease-out. Sliders: Rise distance.
- **A004 · Zoom-Settle** — Starts at 150% scale and transparent, then shrinks to 100% while fading in, like a camera pulling focus. Default 0.5 s, ease-out. Sliders: Start scale.
- **A005 · Spin-In** — Rotates one full turn while growing from 0% to 100%. Default 0.7 s, ease-out. Sliders: Turns, Direction.
- **A006 · Bounce-Drop** — Drops from above the frame, squashes slightly on landing and bounces three times with shrinking height. Default 0.9 s, bounce. Sliders: Drop height, Bounciness.
- **A007 · Elastic Stretch-In** — Appears stretched to 160% wide and 70% tall, then snaps to normal with an elastic wobble. Default 0.6 s, elastic. Sliders: Stretch.
- **A008 · Swing-In** — Hangs from its top edge and swings from 60° to 0° like a pendulum with damped oscillation. Default 0.8 s, spring. Sliders: Anchor edge.
- **A009 · Blur-Resolve** — Starts 24 px blurred and slightly enlarged, then sharpens into focus. Default 0.6 s, ease-out. Sliders: Blur amount.
- **A010 · Whip-In** — Flies in at high speed with heavy directional motion blur and lands with a 3 px overshoot. Default 0.25 s, ease-out-back. Sliders: Direction, Blur.
- **A011 · Unfold-Up** — Grows from a flat line to full height, anchored to the bottom edge, like a pop-up card opening. Default 0.5 s, ease-out-back. Sliders: Anchor edge.
- **A012 · Strobe-In** — Blinks on, off, on over three frames, then holds steady. Default 0.2 s, stepped. Sliders: Blink count.

## 2 · Exit animations (A013–A020)

- **A013 · Drift-Out** — Fades from 100% to 0% while drifting up 30 px. Default 0.5 s, ease-in. Sliders: Drift distance.
- **A014 · Pop-Out** — Swells to 108% for a moment, then shrinks to nothing. Default 0.35 s, ease-in-back. Sliders: Swell.
- **A015 · Slide-Out** — Accelerates off the chosen edge with light motion blur. Default 0.4 s, ease-in. Sliders: Direction.
- **A016 · Zoom-Away** — Scales to 180% while fading, as if passing through the camera. Default 0.5 s, ease-in. Sliders: End scale.
- **A017 · Spin-Out** — Rotates 270° while shrinking to zero. Default 0.6 s, ease-in. Sliders: Direction.
- **A018 · Drop-Out** — Falls off the bottom of the frame under gravity with a slight tilt. Default 0.6 s, accelerating. Sliders: Gravity, Tilt.
- **A019 · Collapse-to-Point** — Squeezes into a dot at its center with a small elastic squeeze, then vanishes. Default 0.4 s, ease-in. Sliders: Anchor point.
- **A020 · Blur-Dissolve** — Blurs to 30 px while fading to 0%. Default 0.6 s, ease-in. Sliders: Blur amount.

## 3 · Loop animations (A021–A030)

- **A021 · Float** — Gentle vertical bob of ±12 px on a sine curve. Default 3 s loop. Sliders: Height.
- **A022 · Pulse** — Smooth scale swell from 100% to 106% and back. Default 1.2 s loop, ease-in-out. Sliders: Pulse size.
- **A023 · Wiggle** — Organic jitter in position (±4 px) and rotation (±3°) driven by smooth noise, about eight changes per second. Runs continuously. Sliders: Wiggle rate.
- **A024 · Sway** — Pendulum swing of ±6° from the top edge. Default 2.5 s loop, ease-in-out. Sliders: Angle.
- **A025 · Spin-Loop** — Constant clockwise rotation, one turn every 4 s. Linear. Sliders: Turn time, Direction.
- **A026 · Breathe** — Slow scale swell of 3% with a matching brightness lift on the inhale. Default 4 s loop, ease-in-out. Sliders: Brightness lift.
- **A027 · Orbit** — Travels a 30 px circle around its home position while staying upright. Default 3 s loop, linear. Sliders: Radius.
- **A028 · Heartbeat** — A double thump (scale 100%, 108%, 102%, 106%, 100%) followed by a rest. Default 1 s loop. Sliders: Beat strength.
- **A029 · Alert Shake** — Trembles ±5 px horizontally at 20 Hz for 0.5 s, then rests for 1.5 s. Default 2 s loop. Sliders: Rest time.
- **A030 · Rock** — Center-anchored tilt between −8° and +8° with a 4% scale rise at each extreme. Default 1.6 s loop, ease-in-out. Sliders: Angle.

## 4 · Emphasis and hits (A031–A038)

- **A031 · Punch-Zoom** — Jumps to 115% in 3 frames, then eases back to 100%. Default 0.3 s, ease-out. Sliders: Punch size. Snaps to beats.
- **A032 · Shake-Hit** — Camera-style shake of ±20 px and ±2° that decays to zero. Default 0.4 s, exponential decay. Sliders: Amplitude.
- **A033 · Flash-Hit** — White flash at 80% opacity for 2 frames, fading out over 6 frames, with a 105% scale kick. Default 0.27 s. Sliders: Flash color.
- **A034 · Squash-and-Stretch** — Squashes (120% wide, 80% tall), stretches (90% wide, 115% tall), then settles. Default 0.45 s, spring. Sliders: Squash amount.
- **A035 · Jelly Wobble** — Width and height oscillate out of phase and decay like jelly. Default 0.8 s, spring. Sliders: Wobble.
- **A036 · Blink-Flash** — Three quick opacity blinks at 3-frame intervals, ending visible. Default 0.3 s, stepped. Sliders: Blink count.
- **A037 · Tada** — Wiggles ±12° while growing to 110%, then settles. Default 0.7 s, spring. Sliders: Wiggle angle.
- **A038 · Rubber Band** — Stretches to 140% wide, then snaps back with two oscillations. Default 0.6 s, elastic. Sliders: Stretch.

## 5 · Camera moves (A039–A046)

- **A039 · Slow Push-In** — Scales from 100% to 112% across the clip’s length for a documentary feel. Runs the whole clip, ease-in-out. Sliders: End scale.
- **A040 · Pull-Back Reveal** — Starts at 130% and eases out to 100%, revealing the scene. Default 1.5 s, ease-out. Sliders: Start scale.
- **A041 · Ken Burns Pan** — Slow zoom from 100% to 118% with a 5% sideways drift; on photos it can aim at faces automatically. Runs the whole clip, ease-in-out. Sliders: Pan direction.
- **A042 · Whip Pan** — Fast horizontal pan with heavy motion blur across 6 frames, then a 3-frame settle. Default 0.3 s, ease-in-out. Sliders: Direction, Blur.
- **A043 · Snap Zoom** — Hard zoom from 100% to 140% in 4 frames with radial blur, then holds. Default 0.13 s, ease-out. Sliders: Zoom amount.
- **A044 · Dolly Zoom** — Scale rises from 100% to 130% while the edges warp outward to fake the background stretching; uses a depth map when one exists. Default 1.2 s, ease-in-out. Sliders: Intensity.
- **A045 · Handheld Drift** — Continuous subtle noise in position (±6 px) and rotation (±0.6°) that mimics a handheld camera. Runs continuously. Sliders: Roughness.
- **A046 · Crash Zoom Out** — Snaps from 140% back to 100% in 5 frames with a small shake. Default 0.17 s, ease-out. Sliders: Start scale.

## 6 · 3D moves (A047–A058)

Cost: medium. Fallback on weak PCs: a flat 2D version of the same move.

- **A047 · Card Flip-In** — Turns from edge-on (90°) to face-on (0°) around the vertical axis with perspective. Default 0.5 s, ease-out. Sliders: Axis, Perspective.
- **A048 · Card Flip-Out** — Turns from face-on to edge-on and disappears. Default 0.5 s, ease-in. Sliders: Axis.
- **A049 · Tumble-In** — Starts small and rotated 180° on X and Y, then tumbles forward to flat while scaling to 100%. Default 0.8 s, ease-out. Sliders: Spin amount.
- **A050 · Carousel Spin** — Copies of the element sit on a ring that rotates 360° around the vertical axis; the front copy stays sharp. Default 4 s loop, linear. Sliders: Copies, Radius.
- **A051 · Perspective Tilt** — Enters tilted 35° on Y and 10° on X, then settles flat with a little parallax. Default 0.6 s, ease-out. Sliders: Tilt angle.
- **A052 · Swing Door** — Hinged on the left edge, opens from 90° to 0°. Default 0.6 s, ease-out. Sliders: Hinge side.
- **A053 · Fly-Through** — Comes from far away (small and blurred) toward the camera and passes on the left while growing. Default 0.9 s, ease-in. Sliders: Pass side.
- **A054 · Depth Parallax** — Layers sit at different depths and shift by different amounts as a virtual camera sways ±3°. Default 3 s loop, ease-in-out. Sliders: Depth spread.
- **A055 · Cube Spin** — The element maps onto the faces of a cube that rotates 90° at a time, pausing 0.5 s on each face. Default 3 s loop. Sliders: Pause.
- **A056 · Page Peel-Out** — A corner curls back with shaded curl and the element peels away to reveal what is beneath. Default 0.8 s, ease-in. Sliders: Corner.
- **A057 · Hologram Tilt** — Sways ±12° on Y while a specular sheen sweeps across. Default 3 s loop, ease-in-out. Sliders: Sheen strength.
- **A058 · Gyro Spin** — Tumbles continuously on all three axes (X 40°/s, Y 60°/s, Z 20°/s) with depth shading. Runs continuously. Sliders: Speed per axis.

## 7 · Glitch and digital motion (A059–A068)

Cost: medium. Fallback on weak PCs: simple jitter and fade instead of slicing.

- **A059 · Glitch-In** — Appears through 6 frames of horizontal slice displacement and RGB split, then locks cleanly. Default 0.3 s, stepped. Sliders: Slice count.
- **A060 · Glitch-Out** — 6 frames of slice tearing and color split, ending in a static burst and a cut to nothing. Default 0.3 s, stepped. Sliders: Noise.
- **A061 · Datamosh Smear** — Pixels smear in the direction of motion for 10 frames, as if frames were corrupted, then snap back. Default 0.33 s. Sliders: Smear length.
- **A062 · 3D Glitch Shatter** — The element splits into 12 horizontal slices that jump randomly in depth (±200 px) and sideways with RGB fringing for 8 frames, then reassembles. Default 0.5 s. Sliders: Slices, Depth.
- **A063 · Jitter Stutter** — Position jumps ±10 px on alternate frames with a 2-frame freeze. Default 0.4 s, loopable. Sliders: Jitter size.
- **A064 · Scan-Line Roll** — A band of distortion rolls from top to bottom, displacing pixels by 8 px. Default 0.6 s, linear. Sliders: Band height.
- **A065 · Pixel Dissolve** — Breaks into 16 px blocks that flicker off at random; reversed for entrances. Default 0.6 s. Sliders: Block size.
- **A066 · Signal Loss** — Brightness dips, a horizontal tear and noise appear, the picture rolls vertically twice, then blacks out. Default 0.8 s. Sliders: Roll count.
- **A067 · Channel Slide** — Red, green and blue copies slide apart in three directions, then converge. Default 0.4 s, ease-in-out. Sliders: Distance.
- **A068 · Freeze-Skip** — Playback freezes for 3 frames and skips 2, repeated three times. Default 0.5 s. Sliders: Freeze length.

## 8 · Reveals and wipes (A069–A076)

- **A069 · Line Wipe** — A straight edge sweeps across and reveals the element. Default 0.5 s, ease-in-out. Sliders: Angle, Edge softness.
- **A070 · Circle Iris** — A circular mask opens from the center (or any point) until the element is fully visible. Default 0.6 s, ease-out. Sliders: Origin.
- **A071 · Clock Wipe** — A radial sweep reveals the element clockwise from 12 o’clock. Default 0.8 s, linear. Sliders: Start angle.
- **A072 · Blinds** — Eight horizontal strips open one after another with a 2-frame stagger. Default 0.6 s. Sliders: Strip count, Direction.
- **A073 · Brush-Stroke Reveal** — A painted stroke with rough edges sweeps across and uncovers the element. Default 0.7 s, ease-out. Sliders: Brush size.
- **A074 · Ink Bleed** — An organic ink blot grows from a point with noisy edges until it covers the frame. Default 1 s, ease-out. Sliders: Origin, Roughness.
- **A075 · Shape Burst** — A star, heart, hexagon or custom shape expands from the center to reveal the element. Default 0.6 s, ease-out. Sliders: Shape.
- **A076 · Split Open** — Two halves slide apart (horizontally or vertically) to reveal the element behind. Default 0.5 s, ease-in-out. Sliders: Direction.

## 9 · Transitions between clips (A077–A100)

- **A077 · Smooth Cross-Fade** — The outgoing clip fades out as the incoming clip fades in. Default 0.5 s, linear. Sliders: Curve.
- **A078 · Dip to Black** — Outgoing fades to black over 0.3 s, then incoming fades up from black over 0.3 s. Default 0.6 s. Sliders: Hold time.
- **A079 · Dip to White Flash** — Outgoing blows out to white in 4 frames; incoming eases down from white over 8 frames. Default 0.4 s. Sliders: Flash color.
- **A080 · Slide Push** — The incoming clip pushes the outgoing one out sideways. Default 0.5 s, ease-in-out. Sliders: Direction.
- **A081 · Whip-Pan Transition** — Both clips streak sideways at high speed with heavy motion blur and swap mid-blur. Default 0.3 s, ease-in-out. Sliders: Direction, Blur.
- **A082 · Zoom-Through** — Outgoing zooms in to 300% with radial blur while incoming zooms from 30% to 100%. Default 0.5 s, ease-in-out. Sliders: Zoom amount.
- **A083 · Spin Transition** — Outgoing rotates 90° and scales while blurring; incoming rotates in from −90°. Default 0.6 s, ease-in-out. Sliders: Angle.
- **A084 · Glitch Transition** — Eight frames of RGB split, slice shifts and noise bursts while the clips swap. Default 0.27 s. Sliders: Intensity.
- **A085 · Light-Leak Transition** — A warm orange-pink light leak sweeps across, peaks at white at the midpoint, and the clips swap under it. Default 0.7 s. Sliders: Color, Direction.
- **A086 · Film-Burn Transition** — A yellow-orange burn with flickering edges washes over the frame and the clips swap at its peak. Default 0.8 s. Sliders: Burn style.
- **A087 · Shape Wipe** — The incoming clip appears through an expanding circle, star or heart. Default 0.6 s, ease-out. Sliders: Shape.
- **A088 · Luma Fade** — Incoming appears first in the dark areas of the outgoing image, then in the lights. Default 0.8 s, linear. Sliders: Invert.
- **A089 · Cube Rotate (3D)** — Both clips sit on adjacent faces of a cube that turns 90° with perspective. Default 0.8 s, ease-in-out. Sliders: Direction.
- **A090 · Page Turn (3D)** — Outgoing curls like a page and peels away to reveal incoming. Default 0.9 s, ease-in-out. Sliders: Corner.
- **A091 · Double Doors (3D)** — Outgoing splits in the middle and swings open like doors. Default 0.8 s, ease-in-out. Sliders: Door count.
- **A092 · Flip-Over (3D)** — Outgoing flips on its vertical axis and incoming is on the reverse side. Default 0.7 s, ease-in-out. Sliders: Axis.
- **A093 · Liquid Warp** — Fluid ripples spread across the frame and morph outgoing into incoming. Default 0.9 s, ease-in-out. Sliders: Ripple size.
- **A094 · Pixelate Swap** — Outgoing pixelates up to 64 px blocks, the clips swap, and incoming un-pixelates. Default 0.6 s. Sliders: Block size.
- **A095 · Shake-Cut** — A violent camera shake with blur builds and the cut happens at its peak. Default 0.25 s. Sliders: Amplitude.
- **A096 · Paint Splash** — A splash shape expands, covers outgoing and reveals incoming. Default 0.8 s, ease-out. Sliders: Color, Splash style.
- **A097 · Zoom-Blur Punch** — Outgoing punches to 160% with radial blur, cuts, and incoming settles from 120%. Default 0.35 s. Sliders: Punch size.
- **A098 · Slice Slide** — The frame is cut into 6 vertical slices that slide up and down alternately to reveal incoming. Default 0.7 s, ease-in-out. Sliders: Slice count.
- **A099 · Kaleidoscope Fold** — Outgoing folds into a mirrored kaleidoscope that expands into incoming. Default 0.8 s, ease-in-out. Sliders: Segments.
- **A100 · Shatter (3D)** — Outgoing breaks into triangular shards that fly toward the camera and fall away, revealing incoming. Default 1 s. Sliders: Shard count.

## Build notes

- **Preset shape:** one preset per style with an ID, target types (clip, image, shape, sticker), duration, easing, keyframes and the sliders listed.
- **Layering:** a Loop or Camera style can run together with an In or Out style; Hit styles stack on top.
- **Beat sync:** Hit, Camera and Transition styles can snap their peak to the nearest beat marker (F132).
- **Flash safety:** A033, A036, A079, A084 and A095 flash or flicker quickly. Run them through the photosensitivity check (F395) and offer a softer variant.
- **Reduce-motion mode:** one switch replaces big moves (spins, shakes, zooms, whips) with simple fades.
- **Regression frames:** keep a reference frame sequence per style so engine changes cannot silently change how a style looks.

## Trend notes and sources

Short-form editing in 2026 leans on handheld UGC wobble, slow documentary push-ins and audio-driven motion, which shaped the Camera, Hit and Loop categories.

- https://www.opus.pro/blog/editing-aesthetics-dominating-short-form-2026
- https://autoae.online/blog/motion-graphics-trends-2026
