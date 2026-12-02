# Cutline — 100 Text Animation Styles

*What each text animation plays, how long it runs and what the user can tune · T001–T100 · December 2026*

## How to read this library

This library defines 100 text animation styles for titles, captions, lower thirds and any text layer. Every entry says exactly what plays on screen, so it can be built as a preset and checked in a demo.

- **Entry format:** ID, name, what plays, then the default timing and any extra sliders.
- **Units:** a style acts on the whole block, on lines, on words or on letters. Letter and word styles split text with the shaping engine, so Devanagari, Arabic and other joined scripts animate as complete clusters and never break a ligature.
- **Timing:** defaults assume 30 fps. A stagger is the delay between neighbors, and lengths marked “per letter,” “per word” or “per line” are for each unit.
- **Shared sliders on every style:** Strength, Speed, Stagger, Delay, Order (left to right, right to left, center out, random) and Randomize (seed). Entries list only the extras.
- **Readability rule:** finished text holds still for at least 0.5 s, or for its spoken duration, so no style ends in motion.
- **Speech-synced styles** (section 6) use word timings from auto-captions (F275).
- **Cost:** sections 1–7 are cheap. 3D, glitch, light and texture styles use shader passes and have simpler fallbacks on weak PCs.
- **Easing words:** ease-out starts fast and settles; ease-in starts slow and speeds up; ease-in-out is slow at both ends; ease-out-back overshoots and returns; spring and elastic oscillate and fade; bounce hits and rebounds; linear is constant speed.

## 1 · Basic entrances (T001–T012)

- **T001 · Fade-In** — Opacity rises from 0% to 100%. Default 0.5 s, ease-out.
- **T002 · Slide-Up** — The text rises 30 px into place while fading in. Default 0.5 s, ease-out. Sliders: Distance.
- **T003 · Slide-From-Side** — Slides in from off-screen left or right with light motion blur and decelerates to rest. Default 0.5 s, ease-out. Sliders: Direction.
- **T004 · Pop** — Scales from 0% to 110%, then settles to 100%. Default 0.4 s, ease-out-back. Sliders: Overshoot.
- **T005 · Zoom-In** — Starts at 200% and transparent, then shrinks to 100% as it fades in. Default 0.5 s, ease-out. Sliders: Start scale.
- **T006 · Drop-In** — Falls 80 px from above and bounces slightly on landing. Default 0.6 s, bounce. Sliders: Drop distance.
- **T007 · Blur-In** — Starts 20 px blurred and sharpens while fading in. Default 0.6 s, ease-out. Sliders: Blur.
- **T008 · Wipe-Right** — A hard-edged mask sweeps left to right and reveals the text. Default 0.5 s, ease-in-out. Sliders: Direction, Edge softness.
- **T009 · Rise-Reveal** — Text rises from behind an invisible baseline mask, so it appears to emerge from a line. Default 0.6 s, ease-out. Sliders: Mask edge.
- **T010 · Spread-In** — Letter spacing starts 60% too wide and tightens to normal while the text fades in. Default 0.8 s, ease-out. Sliders: Start spacing.
- **T011 · Flip-Up** — The text block rotates on its horizontal axis from −90° to 0°, hinged at the bottom. Default 0.5 s, ease-out. Sliders: Hinge edge.
- **T012 · Stamp** — Slams down from 250% to 100% with a shake and a brief shadow flash on impact. Default 0.3 s, ease-in then hit. Sliders: Impact strength.

## 2 · Basic exits (T013–T018)

- **T013 · Fade-Out** — Opacity falls from 100% to 0%. Default 0.4 s, ease-in.
- **T014 · Sink-Out** — Sinks 30 px while fading. Default 0.4 s, ease-in. Sliders: Direction.
- **T015 · Pop-Out** — Swells to 108%, then shrinks to nothing. Default 0.35 s, ease-in-back.
- **T016 · Zoom-Away** — Scales to 200% while fading, as if passing the camera. Default 0.5 s, ease-in.
- **T017 · Blur-Out** — Blurs to 20 px as it fades. Default 0.5 s, ease-in.
- **T018 · Wipe-Out** — A mask sweeps across and erases the text left to right. Default 0.4 s, ease-in-out. Sliders: Direction.

## 3 · Letter-by-letter styles (T019–T030)

- **T019 · Typewriter** — Characters appear one at a time, 2 frames per character, with a blinking cursor that stays after the last letter. Sliders: Speed, Cursor style.
- **T020 · Letter Cascade** — Letters fall from above in sequence (2-frame stagger); each lands in 0.3 s with ease-out. Sliders: Height.
- **T021 · Letter Pop** — Each letter pops from 0% to 115% to 100% in turn, with one frame of overlap between neighbors. Sliders: Overshoot.
- **T022 · Wave** — Letters bob up and down in a sine wave that travels across the text. Default 1.5 s loop. Sliders: Height, Wavelength.
- **T023 · Scramble Decode** — Each letter cycles through random characters for 6 frames, then locks onto the right one, left to right. Sliders: Cycle length, Character set.
- **T024 · Letter Spin** — Each letter spins 360° around its vertical axis into place, 2-frame stagger. Default 0.4 s per letter, ease-out. Sliders: Axis.
- **T025 · Random Fade** — Letters fade in at random positions within 0.8 s. Sliders: Seed.
- **T026 · Letter Slide-Mask** — Each letter slides up from behind a line mask, 1.5-frame stagger. Default 0.3 s per letter, ease-out. Sliders: Direction.
- **T027 · Bounce Letters** — Each letter drops and bounces once, 2-frame stagger. Default 0.5 s per letter, bounce. Sliders: Bounciness.
- **T028 · Elastic Spread** — Letters start bunched at the center and spread to their final positions with elastic overshoot. Default 0.8 s, elastic. Sliders: Start spread.
- **T029 · Focus-Pull Letters** — Letters resolve from blur one after another, left to right. Default 0.6 s per letter. Sliders: Blur.
- **T030 · Rotate-Settle** — Each letter starts rotated by a random angle up to ±45° and snaps to 0° with a spring, with random stagger. Default 0.5 s per letter. Sliders: Max angle.

## 4 · Word-by-word styles (T031–T040)

- **T031 · Word Pop** — Words pop in one at a time, 4 frames apart or in time with speech. Default 0.3 s per word, ease-out-back. Sliders: Speech sync.
- **T032 · Word Slide-Up** — Each word rises from behind a mask, 3-frame stagger. Default 0.4 s per word, ease-out.
- **T033 · Word Fall** — Words drop from above and land with a slight squash, one after another. Default 0.5 s per word, bounce. Sliders: Height.
- **T034 · Word Fade Chain** — Words fade from 20% to 100% in reading order, so the sentence lights up as it is read. Default 0.25 s per word.
- **T035 · Highlighter Sweep** — A colored highlighter box sweeps behind each word in turn. Default 0.3 s per word, ease-in-out. Sliders: Color, Box padding.
- **T036 · Word Flip** — Each word flips into view around its horizontal axis, staggered. Default 0.4 s per word, ease-out.
- **T037 · Word Slam** — Each word slams in from 200% to 100% with a small shake, timed to beats. Default 0.25 s per word, ease-in then hit. Sliders: Shake.
- **T038 · Word Blur-Reveal** — Words sharpen from blur in sequence. Default 0.4 s per word. Sliders: Blur.
- **T039 · Word Roll** — A word rolls vertically through alternatives like a slot machine and locks on the final one. Default 1 s, ease-out. Sliders: Alternatives list.
- **T040 · Stack Build** — Words appear one by one in a stack, and the block re-centers after each new line. Default 0.3 s per word. Sliders: Line spacing.

## 5 · Line-by-line styles (T041–T046)

- **T041 · Line Slide-Mask** — Lines rise from behind masks in sequence, 4-frame stagger. Default 0.5 s per line, ease-out.
- **T042 · Line Fade-Rise** — Each line fades in while rising 20 px, one after another. Default 0.5 s per line.
- **T043 · Line Hinge-In** — Each line rotates in from −90° on its horizontal axis. Default 0.5 s per line, ease-out.
- **T044 · Line Typewriter** — Each line types at 1 frame per character, then the next line starts. Sliders: Speed.
- **T045 · Line Squeeze** — Each line grows from zero to full height and pushes the lines around it apart. Default 0.4 s per line, ease-out-back.
- **T046 · Line Zoom-Cascade** — Each line scales from 150% to 100% in sequence. Default 0.4 s per line, ease-out.

## 6 · Speech-synced caption styles (T047–T060)

- **T047 · Karaoke Highlight** — Words start white; the spoken word turns the accent color at its exact start time and stays colored. Sliders: Accent color.
- **T048 · Active-Word Pop** — The spoken word scales to 120% in the accent color, then returns to normal. Default 0.15 s per word, ease-out-back. Sliders: Scale.
- **T049 · Single-Word Slam** — One large centered word at a time, each popping in and staying for as long as it is spoken. Sliders: Word size.
- **T050 · Two-Word Burst** — Words appear in pairs with a pop, replacing the previous pair instantly. Sliders: Words per group.
- **T051 · Box Highlight** — A rounded color box sits behind the spoken word and slides to the next word on each change. Sliders: Box color, Corner radius.
- **T052 · Underline Draw** — A line draws under the spoken word from left to right in 0.15 s. Sliders: Thickness.
- **T053 · Hop-Along** — The spoken word hops up 12 px and lands, one hop per word. Sliders: Hop height.
- **T054 · Emoji Punctuation** — A matching emoji pops beside key words and shrinks away after 0.6 s. Sliders: Emoji set.
- **T055 · Keyword Colors** — Ordinary words are white; detected keywords cycle through yellow, green and red. Sliders: Palette.
- **T056 · Neon Active Word** — The spoken word gets a glowing neon outline that fades after the word ends. Sliders: Glow color.
- **T057 · Emphasis Shake** — On emphasized words the text shakes ±4 px for 3 frames, then settles. Sliders: Shake size.
- **T058 · Line Swell** — The current line grows from 100% to 105% while it is spoken, then fades out as the next line enters.
- **T059 · Chat Bubbles** — Each sentence appears as a messaging bubble that slides up and pushes older bubbles away. Sliders: Bubble style.
- **T060 · Dim-and-Roll Subtitles** — Two-line subtitles: the current line is bright, and the previous line dims to 40% and slides up. Sliders: Dim level.

## 7 · Kinetic typography (T061–T068)

- **T061 · Beat Scale** — Words scale to 130% on every beat and ease back down, in rhythm with the audio. Default 0.3 s per beat, ease-out. Sliders: Beat source.
- **T062 · Collision** — Two words slide in from opposite sides, collide in the center and stop with a shake and a spark burst. Default 0.6 s. Sliders: Spark amount.
- **T063 · Weight Swell** — With a variable font, the weight rises from 300 to 900 and back, so letters get bolder and then lighter on emphasis. Default 0.4 s, ease-in-out. Sliders: Min and max weight. Static fonts fall back to a scale pulse.
- **T064 · Marquee Ticker** — Text scrolls horizontally in a continuous loop at about 120 px per second, like a news ticker. Linear. Sliders: Speed, Gap.
- **T065 · Orbit Words** — Words travel along a circular path around a center point while staying upright. Default 4 s loop, linear. Sliders: Radius.
- **T066 · Stretch-and-Snap** — Text stretches horizontally as if pulled, then snaps back with elastic overshoot. Default 0.6 s, elastic. Sliders: Stretch.
- **T067 · Width Squeeze** — With a variable font, letters condense from 100% to 60% width and spring back, which fits long phrases into tight spaces. Default 0.5 s, spring. Sliders: Min width. Static fonts fall back to horizontal scale.
- **T068 · Poster Slam** — Each word enters from a different direction and locks into a poster layout, 3-frame stagger. Default 0.35 s per word, ease-out-back. Sliders: Layout.

## 8 · 3D text (T069–T078)

Cost: medium. Fallback on weak PCs: a flat 2D version of the same move.

- **T069 · Extrude Rise** — Flat letters grow 40 px of depth with lit side faces while rising from a floor line. Default 0.8 s, ease-out. Sliders: Depth, Light angle.
- **T070 · Cylinder Carousel** — Words sit on a cylinder that rotates 360° with perspective; the front word stays sharp. Default 4 s loop, linear. Sliders: Radius.
- **T071 · Fly-Through** — The camera flies through the letters from behind to the front. Default 1.5 s, ease-in-out. Sliders: Camera path.
- **T072 · Tilt-and-Settle** — Text enters tilted 40° with depth and settles flat. Default 0.6 s, ease-out. Sliders: Tilt.
- **T073 · Letter Tumble** — Each letter tumbles around X and Y into place, 2-frame stagger. Default 0.5 s per letter, ease-out. Sliders: Spin.
- **T074 · Cube Phrase** — Phrases sit on the faces of a cube that rotates 90° to bring in the next phrase. Default 0.7 s per turn. Sliders: Pause.
- **T075 · Depth Layers** — Six copies of the text are spaced in depth and shift against each other as the camera sways. Default 3 s loop. Sliders: Depth spread.
- **T076 · Chrome Shine** — Extruded metallic letters with a specular highlight sweeping across once. Default 1.2 s. Sliders: Metal color.
- **T077 · Float Drift** — Letters float in 3D space and slowly rotate (±15°), then settle into a readable line. Default 1.5 s, ease-out. Sliders: Drift range.
- **T078 · Inflate** — Letters inflate like balloons with puffy 3D shading and wobble at full size. Default 0.7 s, spring. Sliders: Puffiness.

## 9 · Glitch and digital text (T079–T086)

Cost: medium. Fallback on weak PCs: simple jitter and fade.

- **T079 · RGB Split** — Red and blue copies offset left and right by 6 px and flicker for 0.3 s. Sliders: Offset.
- **T080 · Slice Glitch** — Text is sliced into horizontal bands that jitter sideways for 8 frames and snap back. Default 0.27 s. Sliders: Band count.
- **T081 · 3D Glitch** — Text slices jump in depth and sideways with RGB fringing, then lock together. Default 0.4 s. Sliders: Slices, Depth.
- **T082 · Binary Resolve** — The text builds out of falling 0s and 1s, resolving column by column from left to right. Default 1 s. Sliders: Density.
- **T083 · Terminal Print** — Text prints line by line like a console, with a block cursor and faint scanlines. Sliders: Speed, Cursor.
- **T084 · Corrupt Flicker** — Letters randomly swap to symbols for 2 frames and back, a few at a time. Loops. Sliders: Corruption rate.
- **T085 · Hologram Flicker** — Text turns cyan with scanlines, flickers and jitters horizontally before locking. Default 0.8 s. Sliders: Tint.
- **T086 · Matrix Rain Resolve** — Green character columns rain down and leave the real text behind. Default 1.2 s. Sliders: Column density.

## 10 · Light and neon text (T087–T092)

- **T087 · Neon Flicker-On** — The outline glows on with three irregular flickers, then holds steady. Default 1 s. Sliders: Glow color.
- **T088 · Glow Pulse** — Neon glow breathes between 60% and 100% intensity. Default 1.5 s loop. Sliders: Glow size.
- **T089 · Light Sweep** — A bright specular sheen crosses the letters once. Default 0.8 s, ease-in-out. Sliders: Angle.
- **T090 · Flare Reveal** — A lens-flare streak crosses the frame and reveals the text behind it. Default 0.9 s. Sliders: Flare color.
- **T091 · Laser Trace** — A laser dot traces each letter outline, leaving a glowing stroke that settles into solid text. Default 1.5 s. Sliders: Laser color.
- **T092 · Spotlight Reveal** — A moving round spotlight uncovers the text in darkness, then widens to light the whole line. Default 1.2 s. Sliders: Spot size.

## 11 · Texture and physical text (T093–T100)

- **T093 · Liquid Morph** — Letters wobble and melt like liquid before settling into shape. Default 0.9 s. Sliders: Viscosity.
- **T094 · Smoke Form** — Text condenses out of drifting smoke; reversed, it disperses into smoke. Default 1.2 s. Sliders: Smoke density.
- **T095 · Fire Burn** — Letters ignite at the bottom and burn away upward, shedding embers. Default 1.4 s. Sliders: Flame size.
- **T096 · Ink Write-On** — Handwriting strokes draw letter by letter with brush-ink pressure. Default 1.5 s. Sliders: Brush width.
- **T097 · Chalk Write** — Chalk strokes draw on with small dust puffs. Default 1.5 s. Sliders: Chalk roughness.
- **T098 · Sticker Peel** — Text on a sticker peels off its backing and lands with a drop shadow. Default 0.9 s. Sliders: Sticker color.
- **T099 · Shatter Text** — Letters break into shards that fall away. Default 1 s. Sliders: Shard size.
- **T100 · Paper-Cut Stack** — Layers of paper-cut letters pop in one by one with parallax shadows. Default 0.8 s. Sliders: Layer count.

## Build notes

- **Preset shape:** one preset per style with an ID, unit (block, line, word or letter), order, per-unit timing, stagger, easing, keyframes and the sliders listed.
- **Complex scripts:** split by grapheme cluster, not by character, and test with Devanagari, Arabic, Thai and emoji sequences. For right-to-left text, “left to right” order flips automatically.
- **Variable fonts:** T063 and T067 need weight and width axes. On static fonts they fall back to a scale pulse and a horizontal squeeze.
- **Flash safety:** T084, T085 and T087 flicker. Run them through the photosensitivity check (F395).
- **Hold time:** the engine enforces the 0.5 s hold by shortening the animation or extending the clip.
- **Safe zones:** after any scale or spacing change, text must stay inside platform safe zones (F125).
- **Reduce-motion mode:** one switch swaps motion for plain fades.

## Trend notes and sources

Kinetic typography is the most cited motion trend of 2026 because most short-form video is watched muted. Variable-font weight and width animation is rising, and glitch and neon styles keep performing on short-form platforms.

- https://autoae.online/blog/motion-graphics-trends-2026
- https://www.capcut.com/create/variable-font-animation-short-form-video
- https://filmora.wondershare.com/video-editing-tips/kinetic-typography.html
- https://pixflow.net/blog/?p=88365
