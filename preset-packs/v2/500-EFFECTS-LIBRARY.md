# 500 Effects — Master Effect Library

**Source-treatment key:** `Preserve` = source pixels stay intact and the effect is composited over them · `Remap` = source pixels are mathematically transformed in place · `Replace` = source pixels are substituted by a generated result · `Reproject` = source is mapped onto a 3D surface or canvas · `Derive` = source is used as a matte/data source, not shown directly.

## A. Color & Tone — 30

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E001 | Bleach Bypass | Blends a desaturated, high-contrast copy over the plate. | Remap — source color is desaturated and contrast-crushed in place; nothing is added. | War, gritty drama, flashbacks. |
| E002 | Teal & Orange | Pushes shadows toward teal and skin/highlights toward orange. | Remap — source hue and saturation are shifted per luminance range. | Blockbusters, trailers, portraits. |
| E003 | Day for Night | Darkens, cools, and lifts blacks to fake moonlight. | Remap — source exposure and color are rewritten; highlights are suppressed. | Night scenes shot in daylight. |
| E004 | Golden Hour | Warms highlights and adds an amber bias with soft contrast. | Remap — source temperature and highlight rolloff are changed in place. | Romance, lifestyle, sunset. |
| E005 | Cold Steel | Cools the image and pulls saturation toward gray. | Remap — source values receive a blue bias and desaturation. | Thriller, tech, winter. |
| E006 | Cross-Process | Alters per-channel curves for cyan shadows and yellow highlights. | Remap — RGB curves are changed independently on the source. | Music videos, fashion. |
| E007 | Sepia | Maps luminance to a warm brown palette. | Replace — source chroma is discarded; source luma drives a sepia ramp. | Archive, memory, vintage. |
| E008 | Monochrome | Converts to gray with an optional channel mix. | Replace — color is removed; weighted source channels create the gray output. | Noir, documentary, title cards. |
| E009 | Duotone | Maps shadows and highlights to two chosen colors. | Replace — source luma is remapped to a two-color gradient. | Posters, branding, stylized cuts. |
| E010 | Tritone | Maps shadow, mid, and highlight ranges to three colors. | Replace — source luma drives a three-stop color ramp. | Editorial, music, graphic looks. |
| E011 | Split Tone | Adds separate tints to shadows and highlights. | Remap — tint is blended into existing source color by luminance. | Cinematic contrast, skin warmth. |
| E012 | Hue Rotate | Rotates every hue around the color wheel. | Remap — source hue values are offset while luma is preserved. | Surreal, psychedelic, quick variants. |
| E013 | Selective Hue | Shifts one hue range with soft falloff. | Remap — only targeted source hues change; other colors are untouched. | Product color swaps, sky shifts. |
| E014 | Saturation Crush | Pulls chroma toward zero while keeping contrast. | Remap — source chroma channels are scaled down. | Bleak drama, flashback, stylized. |
| E015 | Vibrance Pop | Boosts weak colors more than already-saturated ones. | Remap — source chroma is scaled non-linearly with skin protection. | Social, travel, product. |
| E016 | Faded Matte | Lifts blacks and lowers whites for a flat film look. | Remap — source curves are compressed at both ends. | Indie film, nostalgia, mood. |
| E017 | Crushed Blacks | Clips shadow detail into solid black. | Remap — low source luma values are forced to zero. | High-contrast graphics, noir. |
| E018 | Lifted Blacks | Raises the black floor for a milky finish. | Remap — source shadow values are offset upward. | Vintage, dream, low-contrast. |
| E019 | High-Contrast Noir | Applies an extreme S-curve with blown highlights. | Remap — source tones are heavily redistributed; detail is intentionally lost. | Noir, graphic titles, drama. |
| E020 | Pastel Wash | Lowers contrast and blends a pale tint. | Remap/overlay — source is softened, then a pastel layer is blended on top. | Beauty, wedding, gentle moods. |
| E021 | Infrared False Color | Maps luminance into a false infrared palette. | Replace — source luma maps to magenta, red, and white bands. | Experimental, album art, sci-fi. |
| E022 | Neon Grade | Boosts chroma and biases highlights toward magenta/cyan. | Remap — source chroma is amplified and highlights are tinted. | Nightlife, cyber, music. |
| E023 | Warm Skin Protect | Warms the frame while holding skin hues steady. | Remap — global warmth is applied through a skin-tone exclusion mask. | Interviews, portraits, weddings. |
| E024 | LUT Blend | Applies a LUT at adjustable strength. | Remap — the LUT transforms source color; the original is mixed back by strength. | Consistent looks, camera matching. |
| E025 | Color Balance | Shifts shadows, mids, and highlights independently. | Remap — per-range RGB offsets are added to source values. | Subtle correction, mood shifts. |
| E026 | Gradient Map | Maps luminance to a custom color gradient. | Replace — source color is replaced by the gradient sample at each luma. | Stylized posters, title sequences. |
| E027 | Posterize Color | Reduces color levels per channel. | Remap — source channel values are quantized into flat bands. | Pop art, retro graphics. |
| E028 | Solarize | Inverts values above a chosen threshold. | Remap — source highlights above the threshold are inverted. | Experimental, dream, transitions. |
| E029 | Chroma Bleed | Smears color channels horizontally. | Remap — source chroma is displaced while luma stays relatively sharp. | VHS, dream, stylized motion. |
| E030 | False Color | Maps exposure to a diagnostic palette. | Replace — source is displayed as exposure bands rather than natural color. | Exposure checks, on-set monitoring. |

## B. Light & Glow — 30

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E031 | Bloom | Thresholds highlights, blurs them, and screens the result back. | Preserve — source stays intact; a blurred highlight pass is added over it. | Dreamy highlights, neon, product. |
| E032 | Soft Glow | Adds a low-intensity diffused glow across the frame. | Preserve — source is untouched; a soft blurred copy is screened on top. | Beauty, weddings, gentle mood. |
| E033 | Halation | Creates a red-orange ring around bright edges. | Preserve — source is kept; a tinted, blurred highlight layer is added. | Film emulation, night exteriors. |
| E034 | Anamorphic Streak | Stretches highlights into a horizontal blue streak. | Preserve — original plate is untouched; streak is screened over it. | Sci-fi, trailers, night city. |
| E035 | Lens Flare | Adds procedural iris ghosts and a flare core. | Preserve — flare elements are composited over the untouched source. | Sun shots, sci-fi, music. |
| E036 | Light Leak | Adds an organic animated leak from frame edge. | Preserve — source is untouched; leak is added with Screen/Add. | Nostalgia, transitions, music. |
| E037 | Gate Flare | Adds a vertical bounce of light from the gate. | Preserve — source remains; a vertical flare strip is composited. | Film look, projector scenes. |
| E038 | Sun Rays | Casts radial light rays from a chosen point. | Preserve — rays are added over the source; original is not warped. | Sunrise, hope, outdoor. |
| E039 | God Rays | Adds volumetric shafts from bright regions. | Preserve — source stays; shafts are rendered as a separate light layer. | Forests, windows, drama. |
| E040 | Glint | Places small star sparkles on specular highlights. | Preserve — sparkles are composited over the source pixels. | Jewelry, cars, product. |
| E041 | Star Filter | Turns point highlights into multi-point stars. | Preserve — source is untouched; star shapes are added at bright points. | Night, jewelry, glamour. |
| E042 | Cross Star | Adds a four-point cross flare to highlights. | Preserve — cross flare is overlaid; original pixels remain. | Automotive, product, night. |
| E043 | Orton | Screens a blurred, brighter copy over the original. | Preserve — original remains the base; blurred copy is blended on top. | Soft nature, dream, wedding. |
| E044 | Diffusion | Softens highlights with a fog-like halation. | Preserve — source detail remains; a diffused light layer is added. | Beauty, flashback, soft drama. |
| E045 | Haze | Lifts blacks and adds atmospheric fog. | Preserve/remap — source is veiled by a fog layer; contrast is reduced. | Depth, flashback, landscape. |
| E046 | Fog Beam | Renders a visible cone of light through fog. | Preserve — beam is composited over the untouched plate. | Concerts, windows, noir. |
| E047 | Neon Tube | Draws a glowing tube outline around a shape or edge. | Preserve — glow is added over the source; the plate is unchanged. | Titles, cyber, signage. |
| E048 | Edge Glow | Adds glow only along detected edges. | Preserve — source is untouched; edge glow is screened on top. | Tech, transitions, graphics. |
| E049 | Rim Light | Adds a virtual edge light from a chosen direction. | Preserve — source stays; a directional rim is composited. | Portraits, drama, product. |
| E050 | Volumetric Shaft | Renders a 3D light shaft with depth falloff. | Preserve — source is the backdrop; shaft is a separate volumetric layer. | Interiors, forests, sci-fi. |
| E051 | Dapple | Overlays moving dappled light patterns. | Preserve — pattern is multiplied/screened over the source. | Nature, romance, dream. |
| E052 | Caustics | Projects animated water-light patterns. | Preserve — caustic layer is added over the plate. | Pools, underwater, luxury. |
| E053 | Glitter Glow | Adds sparkling specular points with a soft glow. | Preserve — glitter is composited above the source. | Beauty, party, product. |
| E054 | Pulse Glow | Modulates glow intensity rhythmically. | Preserve — source is untouched; glow amount is animated over time. | Music, titles, heartbeat. |
| E055 | HDR Bloom | Combines multiple bloom scales for a wide dynamic glow. | Preserve — a multi-scale highlight pass is added over the source. | HDR, sci-fi, night. |
| E056 | Highlight Rolloff | Softly compresses highlights instead of clipping. | Remap — source highlight values are tone-mapped downward. | Recovery, filmic finish. |
| E057 | Backlight Bloom | Adds glow behind a subject or edge. | Preserve — source stays; a masked bloom is placed behind the subject. | Interviews, sunrise, romance. |
| E058 | Prism Streak | Splits highlights into a rainbow streak. | Preserve — spectral streak is added over the original. | Music, fantasy, transitions. |
| E059 | Rainbow Flare | Adds a multicolor flare with spectral ghosts. | Preserve — flare elements are composited; source is untouched. | Festival, dream, sci-fi. |
| E060 | Glow Trail | Leaves a fading glow trail behind moving highlights. | Preserve — source is untouched; trails are accumulated from prior frames. | Motion graphics, dance, titles. |

## C. Blur & Focus — 25

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E061 | Gaussian Blur | Averages pixels with a Gaussian kernel. | Remap — source pixels are replaced by weighted neighborhood averages. | Soft focus, backgrounds. |
| E062 | Box Blur | Averages pixels in a square kernel. | Remap — source is flattened into uniform blocks of color. | Utility, fast previews. |
| E063 | Motion Blur | Smears pixels along a direction vector. | Remap — source is sampled along a line, producing directional streaks. | Fast motion, speed ramps. |
| E064 | Radial Blur | Blurs around a center point. | Remap — source is smeared along radial lines from the center. | Action, dream, zoom. |
| E065 | Zoom Blur | Blurs outward from a focal point. | Remap — source is sampled along zoom rays, creating a rush. | Impact, transitions, speed. |
| E066 | Spin Blur | Rotates samples around a center. | Remap — source is smeared in a circular direction. | Spins, dizziness, music. |
| E067 | Directional Blur | Blurs along a fixed angle. | Remap — source pixels are averaged along one axis. | Whip pans, speed, style. |
| E068 | Tilt-Shift | Sharpens a band and blurs above/below it. | Remap — only selected source regions are blurred; the band stays sharp. | Miniatures, food, portraits. |
| E069 | Lens Blur | Simulates optical defocus with aperture shape. | Remap — source is convolved with a lens-like kernel. | Cinematic defocus, bokeh. |
| E070 | Bokeh Blur | Produces visible polygonal out-of-focus highlights. | Remap — highlights are expanded into shaped bokeh discs. | Night, portraits, luxury. |
| E071 | Chromatic Blur | Blurs color channels by different amounts. | Remap — source RGB channels are displaced and blurred independently. | Dream, retro, sci-fi. |
| E072 | Smear | Stretches edge pixels into long streaks. | Remap — source edges are extended along a direction. | Motion graphics, glitch. |
| E073 | Streak Blur | Adds long thin streaks from highlights. | Remap — source highlights are sampled along a streak path. | Anamorphic, speed, dream. |
| E074 | Double Vision | Overlays a shifted copy of the frame. | Preserve/remap — source remains plus an offset duplicate at low opacity. | Intoxication, dream, split. |
| E075 | Ghosting | Leaves fading copies of previous frames. | Preserve — current source is blended with delayed frame copies. | Motion trails, memory. |
| E076 | Defocus | Blurs the whole frame like a lens out of focus. | Remap — source is convolved with a soft lens kernel. | Reveals, dream, titles. |
| E077 | Rack Focus | Animates focus from one depth/region to another. | Remap — source blur amount is keyframed over time. | Drama, reveals, interviews. |
| E078 | Depth Blur | Blurs by a depth map. | Remap — source is blurred according to depth; foreground can stay sharp. | Fake shallow depth, portraits. |
| E079 | Edge Blur | Blurs only detected edges. | Remap — edge regions of the source are softened; flats remain. | Stylized graphics, cleanup. |
| E080 | Mask Blur | Blurs inside or outside a mask. | Remap — only the masked source region is blurred. | Privacy, focus, composites. |
| E081 | Variable Blur | Changes blur amount across the frame. | Remap — source blur radius is driven by a gradient or map. | Tilt-shift, dream, transitions. |
| E082 | Pixel Blur | Pixelates the frame into large blocks. | Replace — source detail is replaced by block averages. | Privacy, retro, glitch. |
| E083 | Mosaic Blur | Creates a tiled mosaic from the source. | Replace — source is rebuilt from colored tiles. | Stylized, privacy, graphics. |
| E084 | Median Blur | Replaces pixels with neighborhood medians. | Remap — source noise and small detail are removed. | Cleanup, texture, print. |
| E085 | Surface Blur | Smooths flat areas while keeping edges. | Remap — source is denoised but contours are preserved. | Skin, cleanup, graphics. |

## D. Distortion & Warp — 30

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E086 | Twirl | Rotates pixels around a center with a falloff radius. | Remap — source is twisted in place; pixels near the center move least. | Dream, portals, transitions. |
| E087 | Bulge | Magnifies the center outward like a lens. | Remap — source pixels are scaled away from the center. | Comedy, impact, product. |
| E088 | Pinch | Pulls pixels inward toward a point. | Remap — source is compressed toward the center. | Suction, focus, glitch. |
| E089 | Sphere | Wraps the frame around a lit sphere. | Reproject — source becomes a texture on a 3D sphere and is re-lit. | Globes, sci-fi, titles. |
| E090 | Fisheye | Applies strong barrel distortion with edge stretch. | Remap — source geometry is bent outward at the edges. | Action cams, skate, music. |
| E091 | Barrel | Bends straight lines outward at the frame edges. | Remap — source coordinates are expanded radially. | Lens simulation, retro. |
| E092 | Pincushion | Bends straight lines inward toward the center. | Remap — source coordinates are compressed radially. | Lens correction, stylized. |
| E093 | Ripple | Displaces pixels in concentric rings. | Remap — source is pushed along radial waves from a center. | Water, dream, transitions. |
| E094 | Wave | Applies a sine displacement along one axis. | Remap — source rows or columns are offset in a repeating wave. | Flags, heat, titles. |
| E095 | Flag | Waves the image with amplitude increasing from an anchor edge. | Remap — source is bent like cloth fixed on one side. | Flags, banners, dream. |
| E096 | Turbulence | Displaces pixels with fractal noise. | Remap — source is pushed by evolving noise fields. | Smoke, heat, abstract. |
| E097 | Displace | Offsets pixels using a separate map image. | Remap — source coordinates are driven by the map's luminance. | Textures, transitions, titles. |
| E098 | Liquify | Pushes, pulls, and swirls pixels with a brush. | Remap — only the brushed source region is warped. | Retouch, comedy, surreal. |
| E099 | Mesh Warp | Deforms the frame through a draggable grid. | Remap — source is interpolated across user-moved control points. | Cleanup, compositing, reframe. |
| E100 | Corner Pin | Maps the frame to four arbitrary corners. | Reproject — source is perspective-warped onto the pin. | Screens, signage, surfaces. |
| E101 | Perspective | Applies a four-corner perspective transform. | Remap — source is projected onto a new quadrilateral. | Reframe, mockups, compositing. |
| E102 | Shear | Skews the frame along an axis. | Remap — source rows are shifted progressively. | Speed, style, graphics. |
| E103 | Squash | Compresses the frame vertically. | Remap — source height is scaled down and re-sampled. | Comedy, impact, bounce. |
| E104 | Stretch | Expands the frame along an axis. | Remap — source is scaled up and re-sampled with edge extension. | Elastic, comedy, transitions. |
| E105 | Kaleidoscope | Mirrors angular slices around a center. | Remap — source slices are duplicated and rotated into symmetry. | Music, psychedelic, titles. |
| E106 | Mirror | Reflects one half of the frame onto the other. | Remap — half the source is duplicated and flipped across an axis. | Abstract, dream, music. |
| E107 | Polar | Converts Cartesian coordinates to polar. | Remap — source is unwrapped into a radial ring. | Portals, abstract, sci-fi. |
| E108 | Rectangular | Converts polar coordinates back to a rectangle. | Remap — radial source is flattened into a horizontal strip. | Abstract, transitions, maps. |
| E109 | Spherize | Bulges the frame as if wrapped on a sphere. | Remap — source is projected with spherical falloff without 3D lighting. | Comedy, lenses, impact. |
| E110 | Glass Ripple | Refracts the image through rippled glass. | Remap — source is displaced and split into subtle RGB offsets. | Dream, underwater, titles. |
| E111 | Heat Haze | Adds shimmering noise refraction. | Remap — source is displaced by animated low-amplitude noise. | Desert, fire, asphalt. |
| E112 | Underwater | Applies slow wave displacement with blue absorption. | Remap — source is warped and color-shifted toward blue-green. | Pools, dream, aquatic. |
| E113 | Black Hole | Pulls pixels into a dark center with a spiral. | Remap — source is stretched and swirled into the singularity. | Sci-fi, transitions, impact. |
| E114 | Vortex | Spirals the frame around a center. | Remap — source is rotated with radius-dependent strength. | Portals, music, abstract. |
| E115 | Elastic | Stretches and rebounds the frame like rubber. | Remap — source is deformed by a spring curve over time. | Comedy, bounce, UI motion. |

## E. Glitch & Digital — 40

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E116 | RGB Split | Offsets red, green, and blue channels independently. | Remap — source channels are displaced; the plate is reconstructed with color fringes. | EDM, tech, glitch. |
| E117 | Channel Shift | Moves one color channel by a fixed amount. | Remap — a single source channel is shifted and recombined. | Subtle glitch, titles. |
| E118 | Scanline Jitter | Randomly offsets horizontal lines. | Remap — source scanlines are displaced left/right. | VHS, cyber, transitions. |
| E119 | Block Glitch | Replaces random blocks with shifted copies. | Remap — selected source rectangles are moved or repeated. | Digital failure, music. |
| E120 | Datamosh | Smears motion vectors between frames. | Remap — source frames are blended along motion, breaking image structure. | Music videos, transitions. |
| E121 | Pixel Sort | Sorts pixels by brightness within thresholds. | Remap — source pixels are reordered into streaks. | Abstract, album art, glitch. |
| E122 | Slice Glitch | Cuts the frame into slices and offsets them. | Remap — source strips are shifted horizontally or vertically. | Tech, transitions, titles. |
| E123 | Frame Stutter | Repeats or holds frames irregularly. | Time — source timing is frozen and restarted in steps. | Impact, dance, glitch. |
| E124 | VHS Tracking | Wraps and tears the frame like a misaligned tape. | Remap — source lines are displaced with noise and color bleed. | Retro, horror, music. |
| E125 | Tape Dropout | Drops random horizontal bands to noise. | Replace — selected source bands are swapped for static. | Analog failure, retro. |
| E126 | Digital Noise | Adds blocky, colored noise. | Preserve — noise is composited over the source. | Tech, low-fi, texture. |
| E127 | Bit Crush | Reduces bit depth and adds quantization steps. | Remap — source values are rounded to coarse levels. | Retro game, industrial. |
| E128 | Quantize | Limits colors to a small palette. | Remap — source colors are snapped to a fixed set. | Posters, retro, stylized. |
| E129 | Macroblock | Exaggerates compression blocks. | Remap — source is rebuilt from large DCT-like blocks. | Broken stream, horror. |
| E130 | Compression Artifact | Adds ringing and block edges. | Remap — source is degraded with compression-like artifacts. | Found footage, tech. |
| E131 | Corrupt Stream | Randomly corrupts rows, blocks, and colors. | Replace — selected source regions become garbage data. | Cyber, horror, transitions. |
| E132 | Static | Overlays animated white noise. | Preserve — noise is added over the source at variable opacity. | TV static, horror, glitch. |
| E133 | Signal Loss | Drops sync and replaces bands with black/noise. | Replace — parts of the source are removed and replaced by signal failure. | TV, apocalypse, glitch. |
| E134 | Sync Loss | Rolls and tears the frame horizontally. | Remap — source lines lose alignment and wrap across the frame. | VHS, broadcast, glitch. |
| E135 | Horizontal Tear | Tears a band and shifts it sideways. | Remap — a source region is displaced horizontally. | Glitch, transitions, UI. |
| E136 | Vertical Roll | Rolls the frame vertically like a broken monitor. | Remap — source is wrapped and scrolled vertically. | CRT, horror, retro. |
| E137 | Ghost Frame | Blends a delayed frame over the current one. | Preserve — delayed source frames are composited over the current frame. | Memory, glitch, motion. |
| E138 | Echo Frame | Repeats frames at decaying opacity. | Preserve — multiple delayed source copies are stacked. | Trail, glitch, music. |
| E139 | Strobe Frame | Flashes between current and held frames. | Time — source frames alternate rapidly with a held frame. | Impact, EDM, horror. |
| E140 | Color Bars | Inserts broadcast color bars. | Replace — source is replaced by a test pattern. | Broadcast, glitch, titles. |
| E141 | Test Pattern | Replaces the frame with a calibration grid. | Replace — source is hidden behind a test card. | Tech, broadcast, transitions. |
| E142 | Interlace | Separates and offsets odd/even fields. | Remap — source fields are displaced and recombined. | CRT, retro, glitch. |
| E143 | Line Offset | Shifts selected scanlines by a fixed amount. | Remap — source rows are displaced horizontally. | Glitch, titles, UI. |
| E144 | Grid Warp | Warps the frame on a block grid. | Remap — source is displaced per grid cell. | Cyber, transitions, abstract. |
| E145 | Hex Glitch | Rebuilds the frame from hexagon cells with random offsets. | Remap — source is sampled into hexagonal blocks. | Sci-fi, tech, titles. |
| E146 | Waveform Glitch | Displaces pixels along a waveform. | Remap — source coordinates follow an audio-like wave. | Music, tech, abstract. |
| E147 | Chroma Delay | Delays color channels relative to luma. | Remap — source chroma lags behind the luma edge. | VHS, dream, glitch. |
| E148 | Luma Delay | Delays luma relative to color. | Remap — source brightness trails its color, creating ghost edges. | Analog, glitch, music. |
| E149 | Pixel Drag | Drags pixels along a stroke direction. | Remap — source pixels are smeared from a brush path. | Abstract, transitions, titles. |
| E150 | Pixel Scatter | Scatters pixels into random positions. | Remap — source pixels are displaced within a radius. | Disintegration, glitch. |
| E151 | Glitch Strobe | Alternates clean and corrupted frames. | Time/remap — source alternates with a glitched version. | Impact, EDM, horror. |
| E152 | Data Bend | Bends rows like a corrupted data stream. | Remap — source lines are curved and offset. | Cyber, abstract, transitions. |
| E153 | Circuit Bend | Adds circuit-like broken traces over the frame. | Preserve — generated traces are overlaid on the source. | Tech, cyber, titles. |
| E154 | Screen Tear | Splits and offsets large screen regions. | Remap — source rectangles slide apart with sharp seams. | Glitch, transitions, UI. |
| E155 | Frame Drop | Drops frames to create judder. | Time — source frames are skipped at irregular intervals. | Impact, glitch, dance. |

## F. Retro & Analog — 35

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E156 | VHS | Adds tape softness, color bleed, noise, and tracking lines. | Remap — source is softened and color-shifted; noise is layered on top. | 80s, horror, music. |
| E157 | Betamax | Adds warm tape color, edge ringing, and dropout. | Remap — source color and sharpness are degraded like Betamax. | Retro, archive, horror. |
| E158 | CRT | Simulates a curved glass tube with scanlines and phosphor glow. | Remap — source is curved, scanned, and bloomed. | Gaming, retro, UI. |
| E159 | CRT Curvature | Bends the frame to a convex tube shape. | Remap — source corners are pulled inward and edges stretched. | Retro TV, titles. |
| E160 | CRT Scanlines | Overlays dark horizontal lines. | Preserve — scanline pattern is multiplied over the source. | Retro, gaming, UI. |
| E161 | CRT Phosphor | Adds RGB phosphor stripes and glow. | Preserve — phosphor pattern is added over the source. | Macro TV, sci-fi. |
| E162 | CRT Bloom | Bloats bright areas like a tube. | Preserve — a soft glow is screened over the source. | Retro, neon, titles. |
| E163 | VHS Noise | Adds tape grain and color speckle. | Preserve — animated noise is composited over the source. | Retro, found footage. |
| E164 | VHS Wobble | Wobbles the frame edge and line timing. | Remap — source lines shift horizontally in a slow wave. | Retro, horror, music. |
| E165 | VHS Color Bleed | Smears color to the right of edges. | Remap — source chroma is delayed and blurred horizontally. | 80s, broadcast, music. |
| E166 | VHS Dropout | Drops bright horizontal bands into noise. | Replace — selected source bands become white/noise streaks. | Tape damage, retro. |
| E167 | Tracking Error | Adds a rolling band of distorted signal. | Remap — a moving source band is torn and offset. | VHS, horror, glitch. |
| E168 | 8mm | Adds soft grain, warm fade, and small gate weave. | Remap — source is softened, warmed, and slightly displaced. | Home movies, nostalgia. |
| E169 | 16mm | Adds moderate grain, halation, and film weave. | Remap — source gets film-like contrast, grain, and gate movement. | Indie, documentary. |
| E170 | Super 8 | Adds heavy grain, warm color, and projector flicker. | Remap — source is degraded with grain and exposure flicker. | Weddings, nostalgia, music. |
| E171 | Film Burn | Burns the frame from an edge with orange light. | Replace — a growing burn region consumes source pixels. | Transitions, memory, music. |
| E172 | Film Scratch | Adds vertical scratches that drift. | Preserve — scratch lines are drawn over the source. | Archive, horror, retro. |
| E173 | Film Dust | Adds dust specks and hair. | Preserve — debris is composited over the source. | Archive, film look. |
| E174 | Film Jump | Jumps the frame vertically by a few pixels. | Remap — source is displaced at random intervals. | Projector, archive. |
| E175 | Gate Weave | Moves the frame slightly like a loose gate. | Remap — source position drifts frame to frame. | Film emulation, archive. |
| E176 | Projector Flicker | Modulates exposure like a projector shutter. | Remap — source brightness pulses over time. | Film, horror, archive. |
| E177 | Slide Projector | Adds a warm bulb, dust, and slide-frame edges. | Preserve/remap — source is framed and warmed with dust overlay. | Presentations, nostalgia. |
| E178 | Polaroid | Adds instant-film color, softness, and a white border. | Remap — source is color-shifted and framed inside a border. | Memories, social, romance. |
| E179 | Instant Film | Adds instant-film contrast, grain, and chemical blotches. | Remap — source is degraded with blotchy color and grain. | Retro, fashion, music. |
| E180 | Lomo | Adds saturated color, heavy vignette, and soft corners. | Remap — source color is boosted and corners are darkened. | Travel, street, music. |
| E181 | Aged Sepia | Adds a yellowed, faded sepia with stains. | Replace/remap — source color is mapped to aged brown and stained. | Archive, memory, titles. |
| E182 | Old Photo | Adds paper texture, creases, and fading. | Preserve/remap — source is faded and overlaid with paper damage. | Documentary, memory. |
| E183 | Newsprint | Converts the frame to halftone print with paper grain. | Replace — source is rebuilt as ink dots on paper. | Editorial, titles, politics. |
| E184 | Print Halftone | Applies a coarse CMYK-style dot pattern. | Replace — source color is sampled into dot screens. | Comics, print, posters. |
| E185 | Comic Dots | Adds Ben-Day dots and bold color bands. | Replace — source is posterized and dotted. | Comics, pop art, titles. |
| E186 | VHS OSD | Adds a camcorder-style date/record overlay. | Preserve — OSD text and graphics are drawn over the source. | Found footage, retro. |
| E187 | Camcorder OSD | Adds battery, REC, and timestamp UI. | Preserve — UI is composited over the source. | Home video, horror. |
| E188 | Timecode Burn | Burns a running timecode into the frame. | Preserve — timecode text is drawn over the source. | Review, archive, BTS. |
| E189 | Analog Snow | Adds full-frame TV snow with a faint image. | Replace/overlay — source is mostly hidden behind animated noise. | Horror, signal loss, retro. |
| E190 | CRT Roll | Rolls the image vertically with a blanking bar. | Remap — source scrolls and wraps with a dark bar. | Retro TV, glitch, titles. |

## G. Film & Grain — 25

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E191 | Fine Grain | Adds a subtle, high-frequency luminance grain. | Preserve — grain is composited over the untouched source. | Clean film finish, drama. |
| E192 | 35mm Grain | Adds medium, organic grain with soft clumping. | Preserve — grain layer is blended over the source. | Narrative, commercials. |
| E193 | 16mm Grain | Adds coarser grain with visible texture. | Preserve — heavier grain is screened over the source. | Indie, documentary. |
| E194 | Super 8 Grain | Adds thick, colored grain with bloom. | Preserve — grain and glow are layered over the source. | Home movies, music. |
| E195 | Heavy Grain | Adds dense grain that visibly textures the frame. | Preserve — source stays; grain dominates the surface. | Grunge, horror, stylized. |
| E196 | Color Grain | Adds independent RGB grain. | Preserve — colored noise is composited over the source. | Film, analog, texture. |
| E197 | Mono Grain | Adds neutral luminance-only grain. | Preserve — gray noise is blended over the source. | Classic film, noir. |
| E198 | Clumpy Grain | Groups grain into soft clumps. | Preserve — clumped noise layer sits above the source. | Vintage, organic. |
| E199 | Soft Grain | Adds low-contrast, blurred grain. | Preserve — soft noise is overlaid on the source. | Beauty, dream, subtle. |
| E200 | Sharp Grain | Adds crisp, high-contrast grain. | Preserve — sharp noise is blended over the source. | Gritty, print, texture. |
| E201 | Animated Grain | Moves grain every frame like real film. | Preserve — animated noise is composited over the source. | Film emulation, drama. |
| E202 | Static Grain | Holds a fixed grain pattern. | Preserve — a still noise layer is blended over the source. | Graphic looks, print. |
| E203 | Print Dust & Hair | Adds paper dust, fibers, and hair. | Preserve — debris is drawn over the source. | Archive, print, horror. |
| E204 | Scratches | Adds fine scratches that drift vertically. | Preserve — scratch lines are overlaid on the source. | Archive, film, memory. |
| E205 | Vertical Scratch | Adds a single deep vertical scratch. | Preserve — one bright/dark line is drawn over the source. | Horror, archive, distress. |
| E206 | Emulsion Damage | Adds chemical blotches and missing emulsion. | Replace — damaged source regions are removed or discolored. | Archive, decay, experimental. |
| E207 | Film Halation | Adds a red-orange glow around bright film edges. | Preserve — a tinted glow layer is added over the source. | Night, neon, film. |
| E208 | Micro Weave | Moves the frame by sub-pixel amounts. | Remap — source position drifts by less than a pixel per frame. | Subtle film realism. |
| E209 | Flicker | Modulates exposure frame to frame. | Remap — source brightness is varied over time. | Projector, horror, archive. |
| E210 | Fade | Reduces density toward a chosen color. | Remap — source is blended toward the fade color. | Memory, endings, transitions. |
| E211 | Color Fade | Fades color toward a tinted monochrome. | Remap — source chroma is reduced and tinted. | Nostalgia, dream, archive. |
| E212 | Dye Fade | Simulates faded film dyes with uneven color loss. | Remap — source channels fade at different rates. | Vintage, archive. |
| E213 | Vinegar Syndrome | Adds warped, brittle film damage. | Remap — source edges warp and color shifts toward magenta. | Archive, decay, horror. |
| E214 | Film Breath | Gently pulses exposure and focus. | Remap — source brightness and sharpness breathe over time. | Organic film feel. |
| E215 | Film Gate Fog | Adds a soft fog at the frame edges. | Preserve — edge fog is composited over the source. | Projector, dream, archive. |

## H. Particles & Sparks — 35

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E216 | Sparks | Emits small additive sparks from a point or edge. | Preserve — source is untouched; sparks are composited above it. | Welding, magic, impact. |
| E217 | Embers | Emits slow, glowing embers that drift upward. | Preserve — embers are added over the source with glow. | Fire, war, night. |
| E218 | Fireflies | Places blinking points of light in the scene. | Preserve — fireflies are composited with depth and blur. | Nature, romance, night. |
| E219 | Dust Motes | Adds floating dust particles caught in light. | Preserve — particles are layered over or behind the source. | Interiors, sunbeams, drama. |
| E220 | Snowfall | Adds falling snow with parallax depth. | Preserve — snow layers are composited over the source. | Winter, romance, holiday. |
| E221 | Rainfall | Adds rain streaks with splash and mist. | Preserve — rain is layered over the source; splashes can sit on surfaces. | Drama, noir, storm. |
| E222 | Ash | Adds drifting ash and burnt flakes. | Preserve — ash is composited over the source. | Fire, apocalypse, war. |
| E223 | Confetti | Bursts colored paper pieces with gravity. | Preserve — confetti is added over the source. | Celebration, music, ads. |
| E224 | Glitter | Adds sparkling metallic flecks. | Preserve — glitter is composited over the source with specular flashes. | Beauty, party, titles. |
| E225 | Bokeh Particles | Adds soft out-of-focus light discs. | Preserve — bokeh is layered over or behind the source. | Romance, night, dream. |
| E226 | Stardust | Adds fine luminous dust with twinkle. | Preserve — star particles are composited over the source. | Fantasy, titles, magic. |
| E227 | Plasma Orbs | Emits glowing energy spheres that drift. | Preserve — orbs are added over the source with additive glow. | Sci-fi, magic, sports. |
| E228 | Lightning | Draws branching bolts across the frame. | Preserve — bolts are composited over the source; the plate remains. | Storm, power, impact. |
| E229 | Electric Arc | Emits arcing electricity between points. | Preserve — arcs are added over the source with glow. | Sci-fi, welding, magic. |
| E230 | Spark Trail | Leaves a trail of sparks behind a moving point. | Preserve — trail is emitted from a tracked point over the source. | Motion graphics, titles. |
| E231 | Firework | Launches and bursts a firework. | Preserve — firework is composited over the source. | Celebration, titles, music. |
| E232 | Comet | Flies a glowing comet with a tail. | Preserve — comet is added over the source. | Fantasy, sci-fi, transitions. |
| E233 | Meteor | Drops a burning meteor with smoke. | Preserve — meteor, fire, and smoke are layered over the source. | Impact, disaster, sci-fi. |
| E234 | Smoke Puffs | Emits soft volumetric smoke puffs. | Preserve — smoke is composited over or behind the source. | Atmosphere, magic, impact. |
| E235 | Ink Drops | Drops ink that blooms into the frame. | Preserve — ink is added over the source with alpha. | Titles, transitions, art. |
| E236 | Bubbles | Rises transparent bubbles with refraction. | Preserve — bubbles are composited over the source with distortion. | Underwater, beauty, dream. |
| E237 | Pollen | Adds drifting pollen with warm glow. | Preserve — pollen is layered over the source. | Nature, romance, spring. |
| E238 | Sand | Blows sand grains across the frame. | Preserve — sand is composited over the source with motion blur. | Desert, storm, adventure. |
| E239 | Leaves | Blows falling leaves with depth. | Preserve — leaves are layered over the source. | Autumn, nature, romance. |
| E240 | Petals | Drifts flower petals across the frame. | Preserve — petals are composited over the source. | Romance, spring, beauty. |
| E241 | Feathers | Floats feathers with soft motion. | Preserve — feathers are layered over the source. | Dream, romance, titles. |
| E242 | Insects | Adds small flying insects with erratic motion. | Preserve — insects are composited over the source. | Nature, horror, comedy. |
| E243 | Snowflakes | Adds detailed crystal snowflakes. | Preserve — flakes are layered over the source with depth blur. | Winter, titles, romance. |
| E244 | Hail | Drops fast, heavy ice pellets. | Preserve — hail is composited over the source with motion blur. | Storm, impact, drama. |
| E245 | Splash | Emits liquid splashes from an impact point. | Preserve — splash is added over the source with refraction. | Product, impact, titles. |
| E246 | Debris | Throws small solid fragments outward. | Preserve/occlude — debris is composited over the source and can cover it. | Impact, action, disaster. |
| E247 | Shards | Bursts sharp glass or metal pieces. | Preserve/occlude — shards are layered over the source with highlights. | Impact, horror, titles. |
| E248 | Crystal | Grows faceted crystal particles with refraction. | Preserve — crystals are composited over the source with sparkle. | Fantasy, sci-fi, beauty. |
| E249 | Magic Dust | Emits swirling luminous dust. | Preserve — dust is added over the source with additive glow. | Fantasy, titles, transitions. |
| E250 | Energy Motes | Adds floating energy particles with trails. | Preserve — motes are composited over the source. | Sci-fi, music, titles. |

## I. 3D & Spatial — 30

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E251 | 3D Extrude | Extrudes a shape or matte into depth. | Derive — source alpha/luma becomes the extrusion profile; the flat plate is not shown unless mapped. | Logos, titles, graphics. |
| E252 | 3D Text | Builds dimensional text with bevels and lights. | Derive — text layer drives the 3D geometry; source footage is only the backdrop. | Titles, promos, lower thirds. |
| E253 | 3D Rotate | Rotates the frame in 3D space. | Reproject — source is mapped to a plane and re-rendered with perspective. | Cards, transitions, titles. |
| E254 | 3D Flip | Flips the frame around a 3D axis. | Reproject — source turns to reveal its back face or another layer. | Reveals, cards, transitions. |
| E255 | 3D Card | Places the frame on a card with depth and shadow. | Reproject — source is mapped to a card and lit in 3D. | UI, promos, explainers. |
| E256 | 3D Cube | Maps frames onto cube faces. | Reproject — six source regions or clips become cube faces. | Transitions, idents, galleries. |
| E257 | 3D Cylinder | Wraps the frame around a cylinder. | Reproject — source is curved around a 3D tube. | Product, sci-fi, titles. |
| E258 | 3D Sphere | Wraps the frame onto a sphere. | Reproject — source is texture-mapped to a sphere. | Globes, portals, sci-fi. |
| E259 | 3D Torus | Wraps the frame around a torus. | Reproject — source is mapped onto a ring surface. | Abstract, tech, idents. |
| E260 | 3D Plane | Places the frame on a plane inside a 3D scene. | Reproject — source becomes a textured plane with camera and lights. | Mockups, screens, scenes. |
| E261 | 3D Parallax | Splits the frame into depth layers that shift. | Reproject — source is separated by depth and moved in Z. | Photo motion, documentary. |
| E262 | 3D Dolly | Moves a virtual camera toward or away from the frame. | Reproject — source plane scales with perspective as the camera moves. | Push-ins, reveals, titles. |
| E263 | 3D Orbit | Orbits a camera around the frame plane. | Reproject — source is seen from changing angles with perspective. | Product, galleries, tech. |
| E264 | 3D Tilt | Tilts the camera up/down around the frame. | Reproject — source plane rotates in 3D. | Reveals, titles, UI. |
| E265 | 3D Swing | Swings the frame side to side in space. | Reproject — source plane rotates around a vertical axis. | Cards, transitions, promos. |
| E266 | 3D Depth Map | Builds a relief surface from luminance. | Derive — source luma becomes a height map; the frame is displaced in Z. | Abstract, titles, transitions. |
| E267 | 3D Displacement | Pushes a 3D plane using a texture map. | Reproject — source is subdivided and displaced by a map. | Terrain, fabric, sci-fi. |
| E268 | 3D Point Cloud | Samples the frame into 3D points. | Reproject — source pixels become particles with depth. | Sci-fi, transitions, titles. |
| E269 | 3D Wireframe | Converts edges into a 3D wireframe mesh. | Derive — source edges become lines on a 3D surface. | Tech, UI, sci-fi. |
| E270 | 3D Grid | Maps the frame onto a perspective grid. | Reproject — source is laid on a grid plane with vanishing points. | Retro, tech, transitions. |
| E271 | 3D Tunnel | Maps the frame onto tunnel walls. | Reproject — source is wrapped around a corridor and flown through. | Titles, sci-fi, transitions. |
| E272 | 3D Room | Places the frame on walls of a virtual room. | Reproject — source is mapped to multiple room surfaces. | Galleries, explainers. |
| E273 | 3D Camera Shake | Adds 3D positional and rotational camera noise. | Reproject — source is viewed through a shaking virtual camera. | Impact, handheld, action. |
| E274 | 3D Perspective Shift | Changes the vanishing point of the frame. | Reproject — source is re-projected to a new camera angle. | Reframe, mockups. |
| E275 | 3D Layer Offset | Separates foreground/background into Z layers. | Reproject — source is cut by depth and offset in 3D. | Parallax, reveals, titles. |
| E276 | 3D Shadow | Casts a shadow from the source alpha. | Derive — source alpha becomes an occluder; a shadow is rendered behind it. | Titles, cards, compositing. |
| E277 | 3D Bevel | Adds beveled depth to edges of a matte. | Derive — source alpha drives a beveled 3D edge. | Logos, titles, UI. |
| E278 | 3D Emboss | Raises the frame into a bas-relief surface. | Derive — source luma becomes a height field with directional light. | Titles, textures, experimental. |
| E279 | 3D Extrusion Trail | Extrudes the frame along a motion path. | Reproject — repeated source slices form a 3D trail. | Music, transitions, titles. |
| E280 | 3D Volumetric Slice | Stacks the frame into many depth slices. | Reproject — source is duplicated into layered planes with depth fog. | Abstract, sci-fi, titles. |

## J. 3D Elements & Canvas — 30

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E281 | Canvas Wrap | Wraps the frame around a soft cylindrical canvas. | Reproject — source becomes a lit texture on a curved canvas surface. | Titles, gallery, promo. |
| E282 | Canvas Fold | Folds the frame along a crease with shadow. | Reproject — source is bent on a fold line and re-lit. | Reveals, paper, transitions. |
| E283 | Canvas Unfold | Opens a folded canvas to reveal the frame. | Reproject — source is revealed as a crease opens. | Reveals, invitations. |
| E284 | Canvas Ripple | Sends soft cloth ripples through the frame. | Reproject — source surface is displaced in Z with moving waves. | Dream, fabric, titles. |
| E285 | Canvas Wave | Waves the frame like a hanging banner. | Reproject — source is bent in a sine wave from an anchor edge. | Flags, banners, sports. |
| E286 | Canvas Curl | Curls a corner or edge of the frame. | Reproject — source is rolled at the edge with a shadow. | Page turns, reveals. |
| E287 | Canvas Tear | Tears the canvas and reveals what is behind. | Replace/reproject — source is split along a ragged tear; background shows through. | Transitions, horror, reveals. |
| E288 | Canvas Weave | Adds visible woven threads and surface depth. | Preserve/reproject — a weave texture is lit over the source. | Craft, organic, titles. |
| E289 | Canvas Stretch | Stretches the canvas between pinned points. | Reproject — source is pulled across a deformable surface. | Elastic, comedy, motion. |
| E290 | Canvas Flag | Attaches the frame to a waving flag. | Reproject — source is mapped to cloth with wind waves. | Sports, patriotism, titles. |
| E291 | Canvas Roll | Rolls the frame like a scroll. | Reproject — source is wound around a cylinder. | Reveals, history, titles. |
| E292 | Canvas Scroll | Unrolls the frame horizontally or vertically. | Reproject — source is revealed from a rolled edge. | Reveals, Chinese scroll, story. |
| E293 | Canvas Pin | Pins the frame at corners and lets it sag. | Reproject — source hangs between pinned points with gravity. | Photos, boards, mood. |
| E294 | Canvas Cloth | Drapes the frame over a soft cloth surface. | Reproject — source follows cloth folds and lighting. | Fashion, dream, titles. |
| E295 | Canvas Paper | Places the frame on a textured paper sheet. | Reproject — source is mapped to paper with fiber and curl. | Print, editorial, memory. |
| E296 | Canvas Origami | Folds the frame into origami planes. | Reproject — source is segmented and folded into 3D shapes. | Transitions, idents, art. |
| E297 | Canvas Box | Wraps the frame around a box. | Reproject — source faces are mapped to box sides. | Packaging, reveals, promos. |
| E298 | Canvas Pyramid | Maps the frame onto a pyramid. | Reproject — source is projected onto angled faces. | Idents, sci-fi, titles. |
| E299 | Canvas Ribbon | Flows the frame along a ribbon in 3D. | Reproject — source is mapped to a twisting strip. | Titles, sports, music. |
| E300 | Canvas Banner | Hangs the frame as a waving banner. | Reproject — source is mapped to a long cloth with wind. | Events, sports, promos. |
| E301 | Canvas Stage | Places the frame on a stage with light and depth. | Reproject — source becomes a backdrop or screen on a 3D stage. | Presentations, shows. |
| E302 | Canvas Frame | Places the frame inside a physical picture frame. | Reproject — source is inset into a 3D frame with bevel and shadow. | Galleries, memory, titles. |
| E303 | Canvas Easel | Places the frame on an easel in 3D. | Reproject — source is mounted on an easel with perspective. | Art, education, promos. |
| E304 | Canvas Backdrop | Projects the frame onto a curved backdrop. | Reproject — source is wrapped behind a subject or set. | Interviews, virtual sets. |
| E305 | Canvas Floor | Projects the frame onto a reflective floor. | Reproject — source is mapped to the ground with perspective and reflection. | Titles, sports, tech. |
| E306 | Canvas Wall | Projects the frame onto a wall in perspective. | Reproject — source is mapped to a wall surface with lighting. | Environments, galleries. |
| E307 | Canvas Ceiling | Projects the frame onto a ceiling plane. | Reproject — source is mapped above the scene with perspective. | Dream, architecture, titles. |
| E308 | Canvas Pedestal | Displays the frame on a rotating pedestal. | Reproject — source is mounted on a 3D plinth and turned. | Product, awards, promos. |
| E309 | Canvas Diorama | Builds a layered miniature scene from the frame. | Reproject — source is cut into depth layers inside a diorama box. | Documentary, story, titles. |
| E310 | Canvas Gallery | Hangs multiple copies of the frame in a 3D gallery. | Reproject — source is repeated on walls with perspective and lighting. | Showreels, art, idents. |

## K. Texture & Surface — 25

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E311 | Concrete | Overlays rough concrete with relief and dust. | Preserve — texture is blended over the source; optional bump shading. | Urban, grunge, titles. |
| E312 | Plaster | Adds cracked plaster and soft surface grain. | Preserve — plaster layer is multiplied over the source. | Interiors, decay, texture. |
| E313 | Brick | Overlays a brick pattern with mortar shadows. | Preserve — bricks are blended over the source with perspective. | Walls, urban, transitions. |
| E314 | Wood | Adds wood grain and warm surface texture. | Preserve — grain is overlaid and blended into the source. | Natural, rustic, titles. |
| E315 | Metal | Adds a cold metallic surface with reflections. | Preserve/remap — source is tinted and given specular highlights. | Tech, industrial, titles. |
| E316 | Brushed Metal | Adds directional brushed lines and anisotropic shine. | Preserve — brushed pattern is blended with directional highlights. | Product, tech, UI. |
| E317 | Rust | Adds corrosion, pitting, and orange decay. | Preserve — rust texture is multiplied over the source. | Grunge, apocalypse, texture. |
| E318 | Marble | Overlays veined marble with polished shine. | Preserve — marble texture is blended over the source. | Luxury, titles, art. |
| E319 | Granite | Adds speckled stone grain. | Preserve — granite texture is multiplied over the source. | Architecture, texture. |
| E320 | Sand | Adds granular sand with wind ripples. | Preserve/displace — sand texture is blended and can displace edges. | Desert, beach, transitions. |
| E321 | Water | Adds moving water surface and refraction. | Preserve/remap — water layer refracts and distorts the source. | Pools, rain, dream. |
| E322 | Glass | Adds transparent glass with refraction and highlights. | Preserve — glass layer refracts the source beneath it. | UI, product, sci-fi. |
| E323 | Frosted Glass | Blurs and scatters the source behind frost. | Preserve/remap — source is blurred through a frosted surface. | Privacy, beauty, UI. |
| E324 | Ice | Adds icy cracks, frost, and cold refraction. | Preserve — ice texture and highlights are overlaid. | Winter, sci-fi, titles. |
| E325 | Fabric | Adds woven cloth texture and soft shading. | Preserve — fabric pattern is blended over the source. | Fashion, soft, titles. |
| E326 | Denim | Adds twill weave and indigo texture. | Preserve — denim pattern is multiplied over the source. | Fashion, retro, texture. |
| E327 | Leather | Adds grain, pores, and soft sheen. | Preserve — leather texture is blended with highlights. | Luxury, product, titles. |
| E328 | Paper | Adds fiber, tooth, and slight curl. | Preserve — paper texture is multiplied over the source. | Print, editorial, memory. |
| E329 | Cardboard | Adds corrugated fiber and brown tone. | Preserve — cardboard texture is blended over the source. | Packaging, DIY, titles. |
| E330 | Foil | Adds crinkled metallic foil with sharp reflections. | Preserve — foil texture is screened over the source. | Party, product, titles. |
| E331 | Holographic | Adds iridescent rainbow foil. | Preserve — holographic layer is blended with hue shifts. | Fashion, sci-fi, titles. |
| E332 | Carbon Fiber | Adds woven carbon pattern with gloss. | Preserve — carbon texture is multiplied over the source. | Automotive, tech, sports. |
| E333 | Mesh | Adds a wire mesh grid in perspective. | Preserve — mesh lines are composited over the source. | Sci-fi, UI, barriers. |
| E334 | Grid | Adds a technical grid with depth falloff. | Preserve — grid is overlaid on the source. | Tech, titles, maps. |
| E335 | Noise | Adds fine procedural surface noise. | Preserve — noise is blended over the source. | Texture, film, transitions. |

## L. Stylize & Abstract — 30

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E336 | Oil Paint | Rebuilds the frame with thick directional brush strokes. | Replace — source colors are resampled into painterly strokes. | Art, music, titles. |
| E337 | Watercolor | Bleeds colors into soft washes with paper texture. | Replace — source is rebuilt as watercolor washes on paper. | Wedding, memory, titles. |
| E338 | Pencil Sketch | Converts edges and shading into pencil lines. | Replace — source is reduced to graphite strokes on paper. | Storyboards, education. |
| E339 | Charcoal | Converts the frame into rough charcoal shading. | Replace — source is rebuilt with smudged dark strokes. | Drama, art, titles. |
| E340 | Pastel | Softens color into chalky pastel strokes. | Replace — source is resampled into pastel marks. | Beauty, dream, titles. |
| E341 | Ink Wash | Paints the frame in diluted ink gradients. | Replace — source is rebuilt as ink washes with paper. | Art, history, titles. |
| E342 | Comic | Posterizes color and adds bold ink outlines. | Replace — source is flattened into comic panels and lines. | Comics, promos, music. |
| E343 | Comic Halftone | Applies comic dots and ink edges. | Replace — source is screened into halftone dots with outlines. | Print, pop art, titles. |
| E344 | Stipple | Rebuilds the frame from thousands of dots. | Replace — source tone is represented by dot density. | Editorial, art, titles. |
| E345 | Pointillism | Rebuilds the frame from colored dots. | Replace — source color is sampled into pointillist dots. | Art, music, titles. |
| E346 | Mosaic | Rebuilds the frame from colored tiles. | Replace — source is quantized into tile shapes. | Ancient, art, transitions. |
| E347 | Stained Glass | Segments the frame into leaded glass cells. | Replace — source color fills glass cells with dark leading. | Church, fantasy, titles. |
| E348 | Stencil | Reduces the frame to flat stencil layers. | Replace — source is posterized into cut-out shapes. | Posters, politics, titles. |
| E349 | Linocut | Rebuilds the frame as carved linoleum print. | Replace — source becomes high-contrast carved lines. | Print, editorial, music. |
| E350 | Woodcut | Rebuilds the frame as a rough woodblock print. | Replace — source becomes carved woodgrain shapes. | History, art, titles. |
| E351 | Etching | Converts the frame into fine engraved lines. | Replace — source tone is represented by line density. | Classical, archive, titles. |
| E352 | Pixel Art | Quantizes the frame to a low-resolution pixel grid. | Replace — source is sampled into large square pixels with a limited palette. | Games, retro, social. |
| E353 | Low Poly | Triangulates the frame into flat-shaded polygons. | Replace — source color is sampled onto a low-poly mesh. | Tech, music, titles. |
| E354 | Voxel | Rebuilds the frame as stacked 3D cubes. | Reproject — source color is sampled into voxel columns. | Games, sci-fi, titles. |
| E355 | ASCII | Rebuilds the frame from text characters. | Replace — source luminance selects ASCII glyphs. | Tech, retro, titles. |
| E356 | Neon Wireframe | Converts edges into glowing wireframe lines. | Derive — source edges become neon lines on black. | Cyber, music, titles. |
| E357 | Neon Sketch | Draws the frame with glowing colored strokes. | Derive — source edges and color drive neon strokes. | Music, titles, transitions. |
| E358 | Duotone Poster | Posterizes the frame into two inks on paper. | Replace — source is reduced to two flat inks with grain. | Posters, editorial, music. |
| E359 | Psychedelic | Warps hue and geometry into a swirling palette. | Remap — source hue cycles and coordinates warp. | Music, art, transitions. |
| E360 | Fractal | Multiplies the frame into recursive fractal copies. | Remap/composite — source is repeated and scaled into a fractal. | Abstract, sci-fi, titles. |
| E361 | Fractal Kaleidoscope | Mirrors the frame into recursive kaleidoscopic symmetry. | Remap — source slices are mirrored and repeated. | Music, abstract, titles. |
| E362 | Mirror Tunnel | Repeats the frame into an infinite mirror tunnel. | Reproject/composite — source is scaled and echoed into depth. | Sci-fi, titles, transitions. |
| E363 | Feedback Loop | Feeds the output back into itself with offset and zoom. | Remap — prior output frames are blended into the current source. | Abstract, music, glitch. |
| E364 | Slit Scan | Builds the frame from a moving line sample over time. | Time — source is reconstructed from one scanline per frame. | Abstract, music, transitions. |
| E365 | Scan Art | Rebuilds the frame from stacked scanline copies. | Remap — source lines are offset and repeated. | Retro, tech, titles. |

## M. Paint & Ink — 20

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E366 | Ink Bleed | Ink spreads into the frame with soft, wet edges. | Preserve — ink is composited over the source; source shows through gaps. | Titles, transitions, art. |
| E367 | Ink Splash | Throws ink splashes across the frame. | Preserve — splash marks are layered over the source. | Music, sports, titles. |
| E368 | Ink Reveal | Reveals the frame through a spreading ink mask. | Derive — source is revealed only inside the ink mask. | Transitions, reveals. |
| E369 | Ink Drip | Ink drips down the frame from a wet edge. | Preserve — drips are drawn over the source. | Horror, art, titles. |
| E370 | Ink Swipe | Wipes a wet ink stroke across the frame. | Derive — the stroke reveals or hides the source. | Transitions, titles. |
| E371 | Brush Stroke | Paints the frame with visible bristle strokes. | Replace — source is rebuilt from brush samples. | Art, documentaries. |
| E372 | Wet Paint | Adds glossy, wet paint strokes with highlights. | Preserve — paint layer sits over the source with specular shine. | Art, music, titles. |
| E373 | Dry Brush | Adds broken, scratchy paint strokes. | Preserve/replace — source is textured with dry brush marks. | Grunge, art, titles. |
| E374 | Splatter | Throws paint splatter over the frame. | Preserve — splatter is composited over the source. | Music, sports, transitions. |
| E375 | Paint Drip | Paints the frame and lets it drip. | Preserve — drips run over the source from painted areas. | Art, horror, titles. |
| E376 | Watercolor Bloom | Colors bloom outward like wet watercolor. | Replace — source color is softened into watercolor blooms. | Wedding, memory, titles. |
| E377 | Gouache | Rebuilds the frame with opaque matte paint. | Replace — source is resampled into flat gouache strokes. | Illustration, editorial. |
| E378 | Acrylic | Rebuilds the frame with bold acrylic strokes. | Replace — source is repainted with saturated acrylic marks. | Art, music, promos. |
| E379 | Oil Impasto | Adds thick, raised oil paint with light direction. | Replace — source becomes textured impasto with relief shading. | Art, luxury, titles. |
| E380 | Marker | Draws the frame with marker strokes and overlaps. | Replace — source is rebuilt from marker strokes. | Education, comics, titles. |
| E381 | Highlighter | Adds translucent highlighter sweeps over the frame. | Preserve — highlighter color is multiplied over the source. | Education, social, titles. |
| E382 | Spray Paint | Adds soft spray-paint clouds and edges. | Preserve — spray marks are layered over the source. | Street, music, titles. |
| E383 | Graffiti | Paints graffiti tags and drips over the frame. | Preserve — graffiti is composited over the source. | Street, music, sports. |
| E384 | Calligraphy | Draws sweeping calligraphic strokes. | Preserve/derive — strokes are drawn over the source or used as a reveal. | Titles, culture, weddings. |
| E385 | Sumi-e | Paints the frame with minimal black ink strokes. | Replace — source is reduced to sumi-e brush marks on paper. | Art, meditative, titles. |

## N. Nature & Weather — 25

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E386 | Rain Weather | Adds rain, wet surfaces, mist, and darker exposure. | Preserve/remap — rain layers sit over the source; color and contrast are cooled. | Drama, noir, storm. |
| E387 | Snow Weather | Adds snow, cold color, and soft contrast. | Preserve/remap — snow is composited; source is cooled and softened. | Winter, romance, holiday. |
| E388 | Fog Bank | Rolls thick fog through the scene with depth. | Preserve — fog layers are composited over and behind the source. | Horror, mystery, landscape. |
| E389 | Mist Layer | Adds thin mist that lifts blacks. | Preserve — mist is layered over the source; contrast is reduced. | Morning, dream, landscape. |
| E390 | Haze Veil | Adds a warm or cool atmospheric veil. | Preserve/remap — a haze layer is screened over the source. | Depth, flashback, desert. |
| E391 | Sandstorm | Blows sand across the frame with low visibility. | Preserve/remap — sand layers and color shift obscure the source. | Desert, action, apocalypse. |
| E392 | Dust Storm | Adds dense dust with debris and brownout. | Preserve/remap — dust clouds cover the source; contrast drops. | Action, war, disaster. |
| E393 | Wind | Adds directional wind streaks and motion. | Preserve — wind lines and particles are overlaid on the source. | Speed, storm, titles. |
| E394 | Falling Leaves | Drops leaves with parallax and flutter. | Preserve — leaves are composited over the source. | Autumn, romance, nature. |
| E395 | Blowing Petals | Blows petals across the frame. | Preserve — petals are layered over the source with depth blur. | Romance, spring, beauty. |
| E396 | Fire | Adds flames, heat shimmer, and embers. | Preserve/occlude — fire layers cover parts of the source; heat warps it. | Action, survival, titles. |
| E397 | Smoke | Adds volumetric smoke with depth and drift. | Preserve/occlude — smoke layers sit over and behind the source. | Drama, horror, impact. |
| E398 | Floating Ash | Adds slow ash fall with burnt edges. | Preserve — ash is composited over the source. | War, fire, apocalypse. |
| E399 | Storm Lightning | Adds bolts, flashes, and dark storm color. | Preserve/remap — bolts and flash frames are added; source is darkened. | Storm, horror, impact. |
| E400 | Rainbow | Adds a soft spectral arc and mist. | Preserve — rainbow and mist are screened over the source. | Hope, nature, music. |
| E401 | Sunbeams | Adds warm shafts of sunlight. | Preserve — beams are screened over the source. | Morning, forest, romance. |
| E402 | Clouds | Adds moving cloud layers with depth. | Preserve — clouds are composited over or behind the source. | Sky replacement, dream. |
| E403 | Storm | Combines dark clouds, rain, wind, and flashes. | Preserve/remap — weather layers cover the source; color is cooled. | Drama, disaster, music. |
| E404 | Tornado | Adds a rotating funnel and debris. | Preserve/occlude — funnel and debris are composited over the source. | Disaster, action, titles. |
| E405 | Waves | Adds rolling water waves at the frame edge. | Preserve/occlude — waves are layered over the source with foam. | Beach, flood, titles. |
| E406 | Water Bubbles | Adds rising bubbles with refraction. | Preserve — bubbles refract and distort the source beneath them. | Underwater, beauty, dream. |
| E407 | Underwater Caustics | Adds moving light patterns and blue absorption. | Preserve/remap — caustics are added; source is tinted and softened. | Pools, underwater, dream. |
| E408 | Frost | Grows frost crystals from frame edges. | Preserve — frost patterns are composited over the source. | Winter, horror, titles. |
| E409 | Condensation | Adds fogged glass droplets over the frame. | Preserve/remap — droplets refract and blur the source beneath. | intimacy, winter, horror. |
| E410 | Aurora | Adds flowing aurora bands in the sky. | Preserve — aurora is screened over the source. | Night, fantasy, music. |

## O. Energy & Sci-Fi — 25

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E411 | Electricity | Crawls electric arcs over the frame. | Preserve — arcs are composited over the source with additive glow. | Power, sci-fi, impact. |
| E412 | Plasma | Adds swirling ionized plasma fields. | Preserve — plasma is screened over the source. | Sci-fi, energy, titles. |
| E413 | Energy Field | Adds a rippling field of light around a subject. | Preserve — field is composited over the source with distortion. | Magic, sci-fi, shields. |
| E414 | Force Field | Adds a translucent hexagonal barrier. | Preserve — barrier is layered over the source with refraction. | Sci-fi, defense, UI. |
| E415 | Laser | Draws collimated laser beams with glow. | Preserve — beams are added over the source. | Sci-fi, action, titles. |
| E416 | Tractor Beam | Adds a conical energy beam that pulls objects. | Preserve — beam is composited over the source with particles. | Sci-fi, abduction, titles. |
| E417 | Warp | Stretches the frame into a star-streak tunnel. | Remap — source is radially stretched and blurred into warp lines. | Space, speed, transitions. |
| E418 | Wormhole | Bends the frame into a swirling tunnel. | Remap — source is twisted into a vortex with depth. | Sci-fi, portals, transitions. |
| E419 | Teleport | Dissolves the frame into energy particles. | Replace/remap — source breaks into particles and reassembles. | Sci-fi, magic, transitions. |
| E420 | Hologram | Rebuilds the frame as a flickering hologram. | Replace — source is tinted, scanned, and projected with transparency. | Sci-fi, UI, titles. |
| E421 | Scan Line | Sweeps a bright scan line across the frame. | Preserve — scan line is added over the source. | Sci-fi, UI, transitions. |
| E422 | Energy Shield | Adds a glowing shield surface with impact ripples. | Preserve — shield is composited over the source. | Sci-fi, action, games. |
| E423 | Pulse | Sends a radial energy pulse through the frame. | Preserve — pulse ring is added over the source. | Impact, music, titles. |
| E424 | Shockwave | Warps the frame outward from an impact. | Remap — source is displaced by an expanding ring. | Explosions, impact, action. |
| E425 | EMP | Flashes and corrupts electronics-like patterns. | Remap — source is brightened, glitched, and desaturated. | Sci-fi, cyber, impact. |
| E426 | Radiation | Adds glowing fallout particles and green tint. | Preserve/remap — particles are added; source is tinted green. | Apocalypse, sci-fi, horror. |
| E427 | Nuclear Glow | Adds intense orange-white glow and blast light. | Preserve — blast glow is screened over the source. | Explosion, impact, titles. |
| E428 | Antimatter | Inverts and warps the frame with dark energy. | Remap — source colors invert and coordinates distort. | Sci-fi, abstract, transitions. |
| E429 | Quantum | Splits the frame into flickering probability copies. | Preserve/remap — source fragments appear and offset. | Sci-fi, glitch, titles. |
| E430 | Cyber Grid | Adds a glowing perspective grid with data pulses. | Preserve — grid is composited over the source in perspective. | Cyber, tech, titles. |
| E431 | Neon Circuit | Adds glowing circuit traces and nodes. | Preserve — circuit layer is screened over the source. | Tech, cyber, UI. |
| E432 | Data Stream | Rains glowing data glyphs through the frame. | Preserve — data glyphs are composited over the source. | Cyber, tech, titles. |
| E433 | Energy Whip | Draws a glowing whip-like energy trail. | Preserve — trail is added over the source from a moving point. | Action, fantasy, titles. |
| E434 | Arc Reactor | Adds a bright circular energy core with rings. | Preserve — core and rings are screened over the source. | Sci-fi, power, titles. |
| E435 | Singularity | Collapses the frame into a bright/dark point. | Remap — source is pulled and spiraled into a center. | Sci-fi, transitions, impact. |

## P. Audio-Reactive — 15

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E436 | Bass Pulse | Scales or glows the frame on low-frequency hits. | Preserve — source is untouched; a bass-driven transform/glow is applied over it. | Music, drops, titles. |
| E437 | Kick Flash | Flashes exposure on each kick drum. | Remap — source brightness is pulsed by the kick envelope. | EDM, ads, beat edits. |
| E438 | Snare Strobe | Stutters the frame on snare transients. | Time/preserve — source frames are repeated or flashed on snares. | Music, impact, transitions. |
| E439 | Hi-Hat Sparkle | Emits sparkles on high-frequency transients. | Preserve — sparkles are added over the source. | Music, beauty, titles. |
| E440 | Vocal Ripple | Warps the frame from vocal amplitude. | Remap — source is displaced by a smoothed vocal envelope. | Music, dream, lyric videos. |
| E441 | Spectrum Bars | Draws frequency bars over the frame. | Preserve — bars are composited over the source. | Music, podcasts, social. |
| E442 | Waveform | Draws a live audio waveform across the frame. | Preserve — waveform is added over the source. | Podcasts, music, titles. |
| E443 | Beat Zoom | Pushes the frame in on beat. | Remap — source scale is keyed to the beat envelope. | Music, sports, social. |
| E444 | Beat Shake | Shakes the frame on transients. | Remap — source position is offset by beat impulses. | Music, action, impact. |
| E445 | Beat Glow | Pulses glow on musical hits. | Preserve — glow layer is modulated by the beat. | Music, titles, night. |
| E446 | Frequency Ring | Draws a radial spectrum ring. | Preserve — ring is composited over the source. | Music, podcasts, UI. |
| E447 | Audio Kaleidoscope | Drives kaleidoscope symmetry from the spectrum. | Remap — source is mirrored with audio-driven angles. | Music, abstract, titles. |
| E448 | Beat Slice | Cuts the frame into slices on beat. | Remap — source strips are offset by beat triggers. | Music, glitch, transitions. |
| E449 | Sub-Bass Warp | Warps the frame with sub-bass energy. | Remap — source edges bend on low-frequency peaks. | Bass music, impact, titles. |
| E450 | Transient Flash | Adds a white flash on sharp transients. | Preserve — flash is screened over the source. | Music, impact, transitions. |

## Q. Data, UI & HUD — 15

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E451 | HUD Overlay | Adds a full heads-up display with brackets and readouts. | Preserve — HUD graphics are composited over the source. | Sci-fi, sports, games. |
| E452 | Targeting Reticle | Locks a reticle onto a tracked point. | Preserve — reticle is drawn over the source and follows motion. | Action, sci-fi, sports. |
| E453 | Scan Grid | Sweeps a technical grid across the frame. | Preserve — grid is overlaid; a scan line moves across it. | Tech, sci-fi, UI. |
| E454 | Data Rain | Rains glyphs and numbers down the frame. | Preserve — glyphs are composited over the source. | Cyber, tech, titles. |
| E455 | Telemetry | Adds numeric readouts and graphs. | Preserve — telemetry graphics are overlaid on the source. | Sports, tech, docs. |
| E456 | Waveform Monitor | Adds a technical waveform/scope overlay. | Preserve — scope graphics are composited over the source. | Music, tech, BTS. |
| E457 | Radar Sweep | Draws a rotating radar sweep with blips. | Preserve — radar is overlaid on the source. | Sci-fi, military, games. |
| E458 | Glitch UI | Adds corrupted interface panels and artifacts. | Preserve — UI glitch graphics are layered over the source. | Cyber, horror, titles. |
| E459 | Terminal | Adds a command-line terminal overlay. | Preserve — terminal text is composited over the source. | Tech, hacker, education. |
| E460 | Code Scroll | Scrolls source code down the frame. | Preserve — code text is overlaid on the source. | Tech, education, titles. |
| E461 | Biometric | Adds biometric scans, pulses, and readouts. | Preserve — graphics are overlaid on the source. | Sci-fi, health, sports. |
| E462 | Map Overlay | Adds a tactical map with moving markers. | Preserve — map is composited over the source. | Docs, sports, military. |
| E463 | Timecode | Adds a running timecode and frame counter. | Preserve — timecode is drawn over the source. | Review, archive, BTS. |
| E464 | Crosshair | Adds a precision crosshair with coordinates. | Preserve — crosshair is overlaid on the source. | Sports, action, sci-fi. |
| E465 | Status Bars | Adds battery, signal, and status readouts. | Preserve — status graphics are composited over the source. | Camcorder, sci-fi, UI. |

## R. Camera & Lens — 20

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E466 | Handheld Shake | Adds organic low-amplitude camera drift. | Remap — source is offset and rotated by smooth noise. | Documentary, action, realism. |
| E467 | Camera Shake | Adds sharp impact-driven camera jolts. | Remap — source position and rotation spike on triggers. | Explosions, impacts, action. |
| E468 | Dutch Angle | Rotates the frame to a canted angle. | Remap — source is rotated and cropped to fill. | Tension, action, music. |
| E469 | Dolly Zoom | Moves the camera while counter-zooming. | Remap — source perspective and scale change in opposite directions. | Vertigo, realization, thriller. |
| E470 | Focus Pull | Animates focus between near and far. | Remap — source blur is keyframed by depth or region. | Drama, reveals, interviews. |
| E471 | Optical Flare | Adds a realistic lens flare with iris ghosts. | Preserve — flare is composited over the source. | Sun, night, sci-fi. |
| E472 | Anamorphic Flare | Adds a horizontal blue streak and oval bokeh. | Preserve — streak and bokeh are screened over the source. | Cinematic, night, trailers. |
| E473 | Lens Bokeh | Expands highlights into lens-shaped bokeh. | Remap — source highlights are blurred into aperture shapes. | Night, portrait, luxury. |
| E474 | Vignette | Darkens the frame toward the corners. | Remap — source edge luminance is reduced. | Focus, retro, drama. |
| E475 | Chromatic Aberration | Splits color channels toward the edges. | Remap — source RGB channels are offset radially. | Lens realism, glitch, sci-fi. |
| E476 | Lens Distortion | Applies barrel or pincushion lens curvature. | Remap — source geometry is bent to simulate a lens. | Action cams, retro, VR. |
| E477 | Fisheye Lens | Applies extreme wide-angle curvature. | Remap — source is bent outward with edge stretch. | Skate, action, music. |
| E478 | Macro | Adds extreme close-up blur and shallow depth. | Remap — source is scaled and blurred outside a small focal area. | Product, nature, detail. |
| E479 | Telescope | Adds long-lens compression and atmospheric shimmer. | Remap — source is cropped, compressed, and softened. | Sports, wildlife, surveillance. |
| E480 | Night Vision | Adds green phosphor, noise, and bloom. | Replace/remap — source is tinted green, noisy, and bloomed. | Horror, military, found footage. |
| E481 | Thermal | Maps heat-like luminance to a thermal palette. | Replace — source luma maps to a false thermal gradient. | Sci-fi, action, documentary. |
| E482 | X-Ray | Inverts density and adds a blue medical glow. | Replace/remap — source is inverted and tinted blue-white. | Medical, sci-fi, titles. |
| E483 | Infrared Camera | Maps near-infrared-like tones to a false palette. | Replace — source luma maps to red/magenta/white. | Experimental, nature, music. |
| E484 | UV | Adds ultraviolet glow and darklight contrast. | Remap — source is darkened and UV-reactive colors are boosted. | Party, sci-fi, music. |
| E485 | Prism | Splits the frame into spectral offsets. | Remap — source channels are displaced and recombined with rainbow fringes. | Dream, music, titles. |

## S. Compositing & Utility — 15

| ID | Effect | Mechanics — what happens | Effect on the original asset | Best use |
|---|---|---|---|---|
| E486 | Matte Cleaner | Removes holes and edge noise from a matte. | Derive — source matte is cleaned; the original plate is not shown. | Keying, roto, composites. |
| E487 | Edge Extend | Extends edges into transparent regions. | Derive/remap — source edge pixels are smeared outward. | Keying, cleanup, reframe. |
| E488 | Spill Suppress | Removes green/blue spill from edges. | Remap — contaminated source edge colors are neutralized. | Green screen, composites. |
| E489 | Despill | Neutralizes a chosen spill color across the frame. | Remap — source pixels near the spill hue are desaturated. | Keying, product, portraits. |
| E490 | Alpha Invert | Inverts the alpha channel. | Derive — source transparency is flipped; RGB is untouched. | Mattes, masks, compositing. |
| E491 | Alpha Feather | Softens alpha edges. | Derive — source alpha is blurred; RGB is untouched. | Masks, keying, titles. |
| E492 | Premultiply | Multiplies RGB by alpha. | Derive/remap — source color is premultiplied for compositing. | VFX handoff, graphics. |
| E493 | Unpremultiply | Divides RGB by alpha. | Derive/remap — source color is unpremultiplied for editing. | VFX handoff, keying. |
| E494 | Set Matte | Uses another layer's alpha/luma as a matte. | Derive — source is masked by an external matte. | Compositing, reveals. |
| E495 | Merge | Composites two inputs with a chosen operation. | Preserve/composite — source A and B are combined; neither is rewritten. | Compositing, cleanup. |
| E496 | Key Cleaner | Fills matte holes and smooths edges. | Derive — source matte is repaired; RGB is untouched. | Keying, roto, production. |
| E497 | Light Wrap | Bleeds background light onto foreground edges. | Preserve — wrapped light is added over the source edge. | Compositing, realism. |
| E498 | Edge Blur | Blurs only the alpha edge. | Derive/remap — source edge pixels are softened. | Keys, titles, composites. |
| E499 | Matte Choke | Erodes or dilates a matte. | Derive — source matte is shrunk or grown. | Keying, cleanup. |
| E500 | Matte Fringe | Adds a colored fringe around a matte edge. | Derive — source matte edge is tinted and expanded. | Stylized keys, titles. |
